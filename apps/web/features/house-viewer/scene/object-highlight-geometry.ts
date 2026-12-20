import { frameOf } from "@repo/furniture/frame";
import type { FurnitureObject } from "@repo/furniture/object";
import { type SceneOrigin, toScene } from "@repo/renderer/coordinates";

/**
 * O destaque de um objeto selecionado (SPEC-005, FR-064, FR-181): as 12 arestas do volume e a seta da frente no chão. Sai
 * de `frameOf`, e não dos triângulos da malha, para ser o mesmo volume que o domínio confere. Segmentos de dois em dois
 * pontos, em metros e nos eixos da cena.
 */

/** A haste da seta, a partir do meio da aresta da frente, e as asas. */
const SHAFT_MM = 300;
const WING_BACK_MM = 100;
const WING_SIDE_MM = 60;

export interface ObjectHighlight {
  /** As 12 arestas: quatro da base, quatro do topo e quatro verticais. */
  readonly edges: Float32Array;
  /** A haste e as duas asas, no chão (`z = 0`). */
  readonly arrow: Float32Array;
}

export function objectHighlightOf(
  object: FurnitureObject,
  origin: SceneOrigin,
): ObjectHighlight {
  const { corners, front, right, baseMm, topMm } = frameOf(object);
  const at = (x: number, y: number, z: number) => toScene({ x, y, z }, origin);
  const ring = (z: number) => corners.map(([x, y]) => at(x, y, z));
  const bottom = ring(baseMm);
  const top = ring(topMm);
  const edges = [
    ...bottom.flatMap((from, i) => [from, bottom[(i + 1) % 4] ?? from]),
    ...top.flatMap((from, i) => [from, top[(i + 1) % 4] ?? from]),
    ...bottom.flatMap((from, i) => [from, top[i] ?? from]),
  ];

  const { xMm, yMm } = object.position;
  const half = object.depthMm / 2;
  const along = (distance: number, aside = 0) =>
    at(
      xMm + front[0] * distance + right[0] * aside,
      yMm + front[1] * distance + right[1] * aside,
      0,
    );
  const start = along(half);
  const tip = along(half + SHAFT_MM);
  const back = half + SHAFT_MM - WING_BACK_MM;
  const arrow = [
    start,
    tip,
    tip,
    along(back, -WING_SIDE_MM),
    tip,
    along(back, WING_SIDE_MM),
  ];
  return {
    edges: Float32Array.from(edges.flat()),
    arrow: Float32Array.from(arrow.flat()),
  };
}
