import type { House } from "@repo/editor/house";

/**
 * A fila de gravação (SPEC-004, data-model.md `SaveStatus`, FR-130 a FR-135, FR-138). Não conhece o IndexedDB nem a
 * tela: grava pelo `HouseStorage` que recebe, uma gravação por vez, e só o estado mais novo espera. Um conflito para
 * tudo. Um registro danificado desliga a gravação, que não é religada por nenhuma alteração (EC-73).
 */

export type SaveStatus =
  | "unchanged"
  | "unsaved"
  | "saving"
  | "saved"
  | "failed"
  | "other-tab"
  | "disabled";

/** `any` é "Manter esta": grava por cima, por escolha explícita. `null` é "ainda não há registro". */
export type ExpectedRevision = number | null | "any";

export type StorageWrite =
  | { readonly ok: true; readonly revision: number }
  /** `damaged`: o registro guardado não se lê. Não é outra aba, e a gravação se desliga (FR-133, H08). */
  | { readonly ok: false; readonly reason: "conflict" | "failed" | "damaged" };

export interface HouseStorage {
  /** Só resolve com sucesso quando a gravação terminou de fato (FR-138). Pode rejeitar: a fila trata como falha. */
  write: (text: string, expected: ExpectedRevision) => Promise<StorageWrite>;
}

/**
 * Recomeçar com uma casa em dia (`unchanged`, `saved`, com a revisão do que foi aberto) ou com uma que ainda precisa ser
 * gravada: `failed` e `other-tab` guardam a casa e mantêm a última revisão conhecida, para "Tentar de novo" e "Manter esta".
 */
export type RestartState =
  | {
      readonly status: "unchanged" | "saved";
      readonly revision: number | null;
    }
  | { readonly status: "failed" | "other-tab"; readonly house: House };

export interface SaveQueue {
  status: () => SaveStatus;
  /** A falha é por tamanho: a casa não vira texto, e nada chega a ser escrito (SPEC-007, A-10). */
  tooLarge: () => boolean;
  /** A última revisão gravada ou aberta, para recomeçar sem perder o ponto em que está. */
  revision: () => number | null;
  /** Uma alteração confirmada. Várias no mesmo instante viram uma gravação. */
  change: (house: House) => void;
  /** "Tentar de novo", só depois de uma falha. */
  retry: () => void;
  /** "Manter esta", só depois de um conflito. */
  keepThis: () => void;
  /** Gravação desligada: nada a religa a não ser `restart`. */
  disable: () => void;
  /** Abrir outra casa ou apagar: descarta o que esperava, e uma gravação em andamento deixa de valer. */
  restart: (state: RestartState) => void;
  /** Resolve quando nenhuma gravação está em andamento nem à espera (FR-142: a troca confere a revisão já conhecida). */
  whenIdle: () => Promise<void>;
  subscribe: (listener: () => void) => () => void;
}

export function createSaveQueue({
  storage,
  textOf,
  status: initialStatus,
  revision: initialRevision,
}: {
  storage: HouseStorage;
  /** `null` quando a casa não pode ser gravada (por exemplo, passou do limite de tamanho). */
  textOf: (house: House) => string | null;
  status: "unchanged" | "saved" | "disabled";
  revision: number | null;
}): SaveQueue {
  let status: SaveStatus = initialStatus;
  let revision = initialRevision;
  /** O estado mais novo ainda não gravado. */
  let latest: House | null = null;
  let isWriting = false;
  let isTooLarge = false;
  /** Cada `restart` e `disable` troca a geração: o resultado de uma gravação antiga não vale. */
  let generation = 0;
  const listeners = new Set<() => void>();
  /** Lido depois de um `await`, quando outra alteração pode ter chegado: o TypeScript não vê isso em `latest`. */
  const waiting = (): House | null => latest;

  const setStatus = (next: SaveStatus) => {
    if (next === status) return;
    status = next;
    for (const listener of [...listeners]) listener();
  };

  async function write(expected: ExpectedRevision) {
    const house = latest;
    if (house === null) return;
    const text = textOf(house);
    isTooLarge = text === null;
    if (text === null) {
      setStatus("failed");
      return;
    }
    latest = null;
    isWriting = true;
    setStatus("saving");
    const mine = generation;
    let result: StorageWrite;
    try {
      result = await storage.write(text, expected);
    } catch {
      result = { ok: false, reason: "failed" };
    }
    if (mine !== generation) return;
    isWriting = false;

    if (result.ok) {
      revision = result.revision;
      if (waiting() === null) setStatus("saved");
      else await write(revision);
      return;
    }
    if (result.reason === "damaged") {
      // O dado guardado com problema fica intacto, e nada mais é gravado até a pessoa escolher (EC-73).
      latest = null;
      setStatus("disabled");
      return;
    }
    if (result.reason === "conflict") {
      // O que não foi gravado fica guardado para "Manter esta", e nada mais é gravado.
      latest = waiting() ?? house;
      setStatus("other-tab");
      return;
    }
    // Falhou: a gravação que falhou volta a ser a mais nova, a não ser que já haja outra depois dela.
    latest = waiting() ?? house;
    setStatus("failed");
  }

  /** Espera um instante, para alterações no mesmo instante virarem uma gravação só. */
  function schedule() {
    const mine = generation;
    void Promise.resolve().then(() => {
      if (mine !== generation || isWriting || status !== "unsaved") return;
      return write(revision);
    });
  }

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  return {
    status: () => status,
    tooLarge: () => isTooLarge,
    revision: () => revision,
    change(house) {
      if (status === "disabled") return;
      latest = house;
      // Em conflito, nada é gravado até a pessoa escolher. Durante a gravação, o estado mais novo só espera.
      if (status === "other-tab" || isWriting) return;
      setStatus("unsaved");
      schedule();
    },
    retry() {
      if (status !== "failed" || isWriting) return;
      setStatus("unsaved");
      schedule();
    },
    keepThis() {
      if (status !== "other-tab" || isWriting || latest === null) return;
      // Por cima, por escolha explícita. Uma alteração que chegue depois espera a próxima, com a revisão nova.
      void write("any");
    },
    disable() {
      generation += 1;
      latest = null;
      isWriting = false;
      setStatus("disabled");
    },
    restart(next) {
      generation += 1;
      isWriting = false;
      isTooLarge = false;
      if ("house" in next) {
        // A casa que ainda não foi gravada fica à espera da escolha, com a última revisão conhecida.
        latest = next.house;
        setStatus(next.status);
        return;
      }
      latest = null;
      revision = next.revision;
      setStatus(next.status);
    },
    whenIdle() {
      const busy = () =>
        isWriting || status === "saving" || status === "unsaved";
      if (!busy()) return Promise.resolve();
      return new Promise<void>((resolve) => {
        const stop = subscribe(() => {
          if (busy()) return;
          stop();
          resolve();
        });
      });
    },
    subscribe,
  };
}
