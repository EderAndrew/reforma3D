/**
 * O traço do resultado aberto da conferência (SPEC-006, R-15, FR-150 a FR-153): as arestas de todos os elementos dele em
 * uma geometria só, para o custo não crescer com a quantidade. Só lê a cena: nenhuma forma é refeita (FR-152).
 */
import type { FurnitureObject } from "@repo/furniture/object";
import type { HouseScene } from "@repo/renderer/house-scene";
import type { ElementRef } from "@repo/spatial-validation/analyze";

import { highlightOf } from "./highlight-geometry";
import { objectHighlightOf } from "./object-highlight-geometry";

/** O traço de uma parede ou de um vão, e a parede que o pode ocultar. */
function houseHighlightOf(scene: HouseScene, { entity, id }: ElementRef) {
  return highlightOf(
    scene,
    entity === "wall"
      ? { kind: "wall", wallId: id }
      : { kind: "opening", openingId: id },
  );
}

/** As paredes cuja ocultação muda o traço. */
export function hostWallsOf(
  scene: HouseScene,
  elements: readonly ElementRef[],
): ReadonlySet<string> {
  return new Set(
    elements.flatMap((element) => {
      if (element.entity === "object") return [];
      const wallId = houseHighlightOf(scene, element)?.wallId;
      return wallId ? [wallId] : [];
    }),
  );
}

export function findingHighlightOf({
  scene,
  objects,
  elements,
  hidden,
  movingId,
}: {
  scene: HouseScene;
  objects: readonly FurnitureObject[];
  elements: readonly ElementRef[];
  /** Paredes ocultas: o traço delas, e dos vãos delas, vai para a marca no piso. */
  hidden: ReadonlySet<string>;
  /** O móvel arrastado não leva o traço na posição antiga (FR-122). */
  movingId: string | null;
}): Float32Array {
  const chunks = elements.map((element) => {
    if (element.entity === "object") {
      const object = objects.find(({ id }) => id === element.id);
      return object && object.id !== movingId
        ? objectHighlightOf(object, scene.origin).edges
        : null;
    }
    const found = houseHighlightOf(scene, element);
    if (!found) return null;
    return found.wallId !== null && hidden.has(found.wallId)
      ? found.footprint
      : found.edges;
  });
  const all = new Float32Array(
    chunks.reduce((sum, chunk) => sum + (chunk?.length ?? 0), 0),
  );
  let at = 0;
  for (const chunk of chunks) {
    if (!chunk) continue;
    all.set(chunk, at);
    at += chunk.length;
  }
  return all;
}
