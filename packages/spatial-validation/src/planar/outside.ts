import type { Point, Polygon } from "@repo/geometry/shapes";
import { SPATIAL_TOLERANCE_MM as TOLERANCE_MM } from "../limits.ts";
import { differences } from "./escape.ts";
import { clipped, overlapsBeyond } from "./overlap.ts";
import { type Piece, pieceOf } from "./piece.ts";

/**
 * O que de uma projeção fica fora de uma área feita de peças convexas, e o que entra nela (SPEC-006, FR-070 a FR-072,
 * R-06). A altura não conta.
 */

const NO_HEIGHT = { baseMm: 0, topMm: 0 };

/** Só o erro binário: um pedaço sem área não é um ponto fora. */
const AREA_MM2 = 1e-6;

/** Cantos em passos de 15°: o erro é de até 0,009 mm, dentro do NFR-003. */
const DISK: Polygon = Array.from({ length: 24 }, (_, k) => ({
  x: TOLERANCE_MM * Math.cos((k * Math.PI) / 12),
  y: TOLERANCE_MM * Math.sin((k * Math.PI) / 12),
}));

/** A peça aumentada em τ para todos os lados. */
export function grown(polygon: Polygon): Piece {
  // O disco é simétrico: somar e subtrair dão o mesmo contorno.
  return pieceOf(differences(polygon, DISK), NO_HEIGHT);
}

/**
 * Um ponto da projeção fora de todas as peças, ou `null`. Tira uma peça por vez e para no primeiro pedaço que passou
 * por todas. As peças da área já vêm aumentadas em τ, por `grown`.
 */
export function outsidePoint(
  subject: Polygon,
  area: readonly Piece[],
): Point | null {
  const pending: { polygon: Polygon; next: number }[] = [
    { polygon: subject, next: 0 },
  ];
  for (let item = pending.pop(); item; item = pending.pop()) {
    const { polygon, next } = item;
    const fragment = pieceOf(polygon, NO_HEIGHT);
    let index = next;
    let cover = area[index];
    while (cover && !overlapsBeyond(fragment, cover, 0)) cover = area[++index];
    if (!cover) return centre(polygon);
    let rest = polygon;
    for (const { nx, ny, max } of cover.sides) {
      // Os cantos arredondados têm muitos lados, e quase nenhum corta o pedaço.
      if (rest.every(({ x, y }) => x * nx + y * ny <= max)) continue;
      const beyond = clipped(rest, -nx, -ny, -max);
      if (areaOf(beyond) > AREA_MM2)
        pending.push({ polygon: beyond, next: index + 1 });
      rest = clipped(rest, nx, ny, max);
    }
  }
  return null;
}

/**
 * A peça entra em alguma das outras em mais que τ. Quem é recuado é ela, e não as outras, para as emendas entre elas
 * não mudarem a resposta.
 */
export function entersBeyond(
  { polygon, sides }: Piece,
  others: readonly Piece[],
): boolean {
  const shrunk = sides.reduce(
    (rest, { nx, ny, max }) => clipped(rest, nx, ny, max - TOLERANCE_MM),
    polygon,
  );
  if (areaOf(shrunk) <= AREA_MM2) return false;
  const inner = pieceOf(shrunk, NO_HEIGHT);
  return others.some((other) => overlapsBeyond(inner, other, 0));
}

function areaOf(polygon: Polygon): number {
  const [origin] = polygon;
  if (!origin) return 0;
  let twice = 0;
  // A partir do primeiro ponto, para não perder precisão longe da origem.
  for (const [i, a] of polygon.entries()) {
    const b = polygon[i + 1] ?? origin;
    twice +=
      (a.x - origin.x) * (b.y - origin.y) - (a.y - origin.y) * (b.x - origin.x);
  }
  return twice / 2;
}

const centre = (polygon: Polygon): Point => ({
  x: polygon.reduce((sum, { x }) => sum + x, 0) / polygon.length,
  y: polygon.reduce((sum, { y }) => sum + y, 0) / polygon.length,
});
