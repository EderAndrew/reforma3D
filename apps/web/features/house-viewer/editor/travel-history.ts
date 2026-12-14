/**
 * Desfazer e refazer pelo mesmo caminho das alterações (SPEC-004, FR-083, FR-110, FR-111): a análise é refeita pelo
 * histórico, a cena só é gerada se a geometria mudou, e só então tudo troca junto. Qualquer falha deixa a store como
 * estava.
 */
import { type History, redo, undo } from "@repo/editor/history";
import type {
  buildHouseScene,
  HouseScene,
  HouseSceneResult,
} from "@repo/renderer/house-scene";

import type { EditorStoreApi } from "./editor-store";
import { geometryChanged } from "./geometry-change";

export type Direction = "undo" | "redo";

export type TravelResult =
  | { readonly ok: true; readonly label: string }
  /** Não há passo nessa direção. */
  | { readonly ok: false; readonly reason: "no-step" }
  | { readonly ok: false; readonly reason: "scene-failed" }
  /** A casa mudou enquanto a cena era gerada. */
  | { readonly ok: false; readonly reason: "outdated" };

type SceneBuilder = typeof buildHouseScene;

const loadSceneBuilder = async (): Promise<SceneBuilder> =>
  (await import("@repo/renderer/house-scene")).buildHouseScene;

/** O passo que o botão desfaria ou refaria, em palavras (FR-117). `null` sem passos. */
export function nextStepLabel(
  history: History,
  direction: Direction,
): string | null {
  return (
    (direction === "undo" ? history.past.at(-1) : history.future[0])?.label ??
    null
  );
}

export async function travelHistory(
  store: EditorStoreApi,
  direction: Direction,
  loadBuilder: () => Promise<SceneBuilder> = loadSceneBuilder,
): Promise<TravelResult> {
  const { house: current, origin, history } = store.getState();
  const label = nextStepLabel(history, direction);
  const moved = direction === "undo" ? undo(history) : redo(history);
  if (!moved || label === null) return { ok: false, reason: "no-step" };

  let scene: HouseScene | null = null;
  if (geometryChanged(current.project, moved.present.project)) {
    try {
      const build = await loadBuilder();
      const result: HouseSceneResult = build(
        moved.present.project,
        moved.present.analysis,
        origin,
      );
      if (!result.ok) return { ok: false, reason: "scene-failed" };
      scene = result.scene;
    } catch {
      return { ok: false, reason: "scene-failed" };
    }
  }

  if (store.getState().house !== current)
    return { ok: false, reason: "outdated" };
  store.getState().travel({ history: moved, scene });
  return { ok: true, label };
}
