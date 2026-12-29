/**
 * A sequência única de importar um arquivo e de voltar ao exemplo original (SPEC-004, FR-141, FR-142, FR-144, FR-145,
 * research.md R-12): validar por inteiro → gerar a cena → (a pessoa confirma) → gravar → só então trocar a casa e limpar o
 * histórico. Recusar, cancelar e falhar em qualquer passo deixam casa, histórico e gravação como estavam (SC-027). A
 * única exceção é a segunda confirmação de `continueWithoutSaving`, que só existe quando a casa nova é válida e só a
 * gravação falhou (EC-71).
 */
import { openHouse as validateHouse, type House } from "@repo/editor/house";
import { isFileTooLarge, readHouse, writeHouse } from "@repo/editor/house-file";
import type { Issue } from "@repo/geometry/issues";
import { sceneOriginOf } from "@repo/renderer/coordinates";
import type { buildHouseScene } from "@repo/renderer/house-scene";

import type { EditorStoreApi } from "./editor-store";
import { budgetProblemText, objectsProblemText } from "./storage/save-texts";
import type {
  HouseStorage,
  SaveQueue,
  StorageWrite,
} from "./storage/save-queue";

type SceneBuilder = typeof buildHouseScene;

/** Carrega o gerador da cena só quando uma casa vai ser trocada, e sem exigir WebGL (R-06). */
const loadSceneBuilder = async (): Promise<SceneBuilder> =>
  (await import("@repo/renderer/house-scene")).buildHouseScene;

export type ReplaceSource =
  | {
      readonly kind: "file";
      /** Só texto para a tela: não é prova do conteúdo (EC-84). */
      readonly fileName: string;
      readonly text: string;
    }
  /** O exemplo original, como chegou da página. Passa pela mesma validação de qualquer outro projeto. */
  | { readonly kind: "example"; readonly example: unknown };

/**
 * Por que a casa nova não serve. Os quatro valores têm texto próprio em `contracts/ui-editor.md` § Trocar de casa;
 * `problems` traz as mensagens do Geometry Core, quando há.
 */
export type RefusalKind =
  "not-a-house" | "unsupported-version" | "too-large" | "problems";

export interface Refusal {
  readonly kind: RefusalKind;
  readonly issues: readonly Issue[];
  readonly truncated: boolean;
  /** Uma frase pronta, para os objetos e o orçamento do arquivo: o número do item, nunca o nome (SEC-006, SEC-009). */
  readonly detail?: string;
}

export type Candidate =
  | {
      readonly ok: true;
      readonly house: House;
      /** `null` no exemplo original. */
      readonly fileName: string | null;
    }
  | { readonly ok: false; readonly refusal: Refusal };

const refuse = (
  kind: RefusalKind,
  issues: readonly Issue[] = [],
  truncated = false,
  detail?: string,
): Candidate => ({
  ok: false,
  refusal:
    detail === undefined
      ? { kind, issues, truncated }
      : { kind, issues, truncated, detail },
});

/**
 * Validar e gerar a cena, sem tocar na casa aberta, no histórico nem na gravação. Nada daqui lança: qualquer falha
 * vira recusa. Uma casa que a cena recusa (complexa demais) é recusada aqui, e não depois de trocada (FR-085).
 */
export async function prepareReplacement(
  source: ReplaceSource,
  loadBuilder: () => Promise<SceneBuilder> = loadSceneBuilder,
): Promise<Candidate> {
  let house: House;
  if (source.kind === "file") {
    const read = readHouse(source.text);
    if (!read.ok) {
      switch (read.reason) {
        case "too-large":
        case "not-a-house":
        case "unsupported-version":
          return refuse(read.reason);
        case "invalid-project":
          return refuse("problems", read.issues, read.truncated);
        case "damaged":
        case "invalid-appearance":
          return refuse("problems");
        case "invalid-objects":
          return refuse(
            "problems",
            [],
            false,
            objectsProblemText(read.problem),
          );
        case "invalid-budget":
          return refuse("problems", [], false, budgetProblemText(read.problem));
      }
    }
    house = read.house;
  } else {
    const opened = validateHouse(source.example);
    if (!opened.ok) {
      if (opened.reason === "invalid-project")
        return refuse("problems", opened.issues, opened.truncated);
      return opened.reason === "invalid-objects"
        ? refuse("problems", [], false, objectsProblemText(opened.problem))
        : refuse("problems");
    }
    house = opened.house;
  }

  try {
    const build = await loadBuilder();
    const scene = build(
      house.project,
      house.analysis,
      sceneOriginOf(house.analysis.bounds),
    );
    if (!scene.ok) return refuse("problems");
  } catch {
    return refuse("problems");
  }
  return {
    ok: true,
    house,
    fileName: source.kind === "file" ? source.fileName : null,
  };
}

/**
 * O arquivo escolhido pela pessoa. O tamanho é conferido antes de ler o conteúdo (SEC-013), e o conteúdo só é lido no
 * navegador (SEC-014). Um arquivo que o navegador não consegue ler é uma recusa, não uma exceção.
 */
export async function prepareFromFile(
  file: {
    readonly name: string;
    readonly size: number;
    text: () => Promise<string>;
  },
  loadBuilder?: () => Promise<SceneBuilder>,
): Promise<Candidate> {
  if (isFileTooLarge(file.size)) return refuse("too-large");
  let text: string;
  try {
    text = await file.text();
  } catch {
    return refuse("problems");
  }
  return prepareReplacement(
    { kind: "file", fileName: file.name, text },
    loadBuilder,
  );
}

export type ReplaceResult =
  | { readonly ok: true }
  /** Só a gravação falhou: nada foi trocado. É o único caso em que a segunda confirmação é oferecida (FR-145). */
  | { readonly ok: false; readonly reason: "write-failed" }
  /** Outra aba gravou antes: nada foi trocado, a fila mostra o aviso dela, e seguir sem salvar não é oferecido. */
  | { readonly ok: false; readonly reason: "other-tab" }
  /** O dado guardado não se lê: nada foi trocado, e a gravação ficou desligada até a pessoa escolher (FR-133, H08). */
  | { readonly ok: false; readonly reason: "damaged" };

export interface ReplaceDeps {
  readonly store: EditorStoreApi;
  readonly queue: SaveQueue;
  readonly storage: HouseStorage;
}

/**
 * Depois da confirmação: grava a casa nova, conferindo que nenhuma outra aba gravou, e só então a abre, com o histórico
 * limpo. Espera antes qualquer gravação em andamento, para a revisão conferida ser a que a própria fila deixou. Com a
 * gravação desligada, o dado com problema é substituído por escolha (EC-73).
 */
export async function replaceHouse(
  house: House,
  { store, queue, storage }: ReplaceDeps,
): Promise<ReplaceResult> {
  await queue.whenIdle();
  const written = writeHouse(house);
  if (!written.ok) return { ok: false, reason: "write-failed" };

  const expected = queue.status() === "disabled" ? "any" : queue.revision();
  let result: StorageWrite;
  try {
    result = await storage.write(written.text, expected);
  } catch {
    result = { ok: false, reason: "failed" };
  }

  if (result.ok) {
    store.getState().openHouse(house);
    queue.restart({ status: "saved", revision: result.revision });
    return { ok: true };
  }
  if (result.reason === "damaged") {
    queue.disable();
    return { ok: false, reason: "damaged" };
  }
  if (result.reason === "conflict") {
    // A casa atual continua sendo a que "Manter esta" grava por cima.
    queue.restart({ status: "other-tab", house: store.getState().house });
    return { ok: false, reason: "other-tab" };
  }
  return { ok: false, reason: "write-failed" };
}

/**
 * A segunda confirmação (FR-145, EC-71): abre a casa nova sem gravá-la. O registro anterior não é tocado e continua
 * valendo até uma gravação posterior dar certo, e a fila fica em "Não foi possível salvar", com a casa nova à espera de
 * "Tentar de novo". Com a gravação desligada ela continua desligada, e o dado com problema fica intacto (EC-73).
 */
export function continueWithoutSaving(
  house: House,
  { store, queue }: Pick<ReplaceDeps, "store" | "queue">,
): void {
  const disabled = queue.status() === "disabled";
  store.getState().openHouse(house);
  if (disabled) queue.disable();
  else queue.restart({ status: "failed", house });
}
