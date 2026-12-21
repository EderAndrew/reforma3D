/**
 * O caminho único de confirmação de uma alteração (SPEC-004, FR-080, FR-083, FR-085, EC-31): `proposeEdit`, a cena só
 * para o que é geométrico, e só então a casa, o histórico e a descrição trocam juntos. Qualquer falha rejeita tudo e a
 * store fica como estava.
 */
import {
  type Edit,
  type EditEffects,
  type EditResult,
  type Rejection,
  proposeEdit,
} from "@repo/editor/edits";
import type {
  buildHouseScene,
  HouseScene,
  HouseSceneResult,
} from "@repo/renderer/house-scene";

import type { House } from "@repo/editor/house";
import type { EditorStoreApi } from "./editor-store";

export type ApplyResult =
  /** Valor igual: nada mudou e nada entrou no histórico. */
  | { readonly ok: true; readonly unchanged: true }
  | {
      readonly ok: true;
      readonly unchanged: false;
      readonly effects: EditEffects;
    }
  | { readonly ok: false; readonly rejection: Rejection }
  /** A cena nova não saiu: `too-complex` ou falha na geração. */
  | {
      readonly ok: false;
      readonly sceneFailure: "too-complex" | "generation-failed";
    }
  /** A casa mudou enquanto a cena era gerada: o pedido valia para a anterior. */
  | { readonly ok: false; readonly outdated: true };

type SceneBuilder = typeof buildHouseScene;

/** Carrega o gerador da cena só na primeira alteração geométrica, e sem exigir WebGL. */
const loadSceneBuilder = async (): Promise<SceneBuilder> =>
  (await import("@repo/renderer/house-scene")).buildHouseScene;

/** O rótulo do passo: um texto, ou o que o resultado diz, como o nome do objeto que acabou de nascer (FR-164). */
export type StepLabel =
  string | ((proposed: { house: House; effects: EditEffects }) => string);

export async function applyEdit(
  store: EditorStoreApi,
  edit: Edit,
  label: StepLabel,
  loadBuilder: () => Promise<SceneBuilder> = loadSceneBuilder,
  /** O resultado que a prévia já calculou para esta mesma alteração (EC-80). Só vale para a casa atual. */
  proposal: { readonly from: House; readonly result: EditResult } | null = null,
): Promise<ApplyResult> {
  const { house: current, origin } = store.getState();
  const proposed =
    proposal?.from === current ? proposal.result : proposeEdit(current, edit);
  if (!proposed.ok) return proposed;
  if (proposed.unchanged) return proposed;

  let scene: HouseScene | null = null;
  if (proposed.effects.kind === "geometry") {
    let result: HouseSceneResult;
    try {
      const build = await loadBuilder();
      result = build(proposed.house.project, proposed.house.analysis, origin);
    } catch {
      return { ok: false, sceneFailure: "generation-failed" };
    }
    if (!result.ok) return { ok: false, sceneFailure: result.reason };
    scene = result.scene;
  }

  if (store.getState().house !== current) return { ok: false, outdated: true };
  store.getState().commit({
    house: proposed.house,
    label:
      typeof label === "function"
        ? label({ house: proposed.house, effects: proposed.effects })
        : label,
    scene,
  });
  return { ok: true, unchanged: false, effects: proposed.effects };
}
