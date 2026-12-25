import type { Point, Polygon } from "@repo/geometry/shapes";
import { at, lowest, type Extent, type Piece } from "./piece.ts";

/** Relações entre peças convexas (SPEC-006, FR-016, FR-020, R-04). Nenhuma medida é arredondada (FR-022). */

/** `v`: a altura em comum. Negativa quando há espaço entre os dois. */
export function verticalOverlap(a: Extent, b: Extent): number {
  return Math.min(a.topMm, b.topMm) - Math.max(a.baseMm, b.baseMm);
}

/**
 * `h`: o menor deslocamento horizontal que separa os dois. Já separados, é a distância real entre os contornos, com
 * sinal negativo. É o mesmo valor nas duas ordens.
 */
export function horizontalOverlap(a: Piece, b: Piece): number {
  const depth = Math.min(depthAlong(a, b), depthAlong(b, a));
  return depth >= 0 ? depth : -distanceBetween(a.polygon, b.polygon);
}

/** `h > limitMm`, sem calcular a distância dos que estão separados. Para limites positivos. */
export function overlapsBeyond(a: Piece, b: Piece, limitMm: number): boolean {
  return (
    boxesOverlapBeyond(a, b, limitMm) &&
    sidesOverlapBeyond(a, b, limitMm) &&
    sidesOverlapBeyond(b, a, limitMm)
  );
}

/** Com um limite negativo, diz se as caixas estão a menos que essa distância. */
export function boxesOverlapBeyond(
  { box: a }: Piece,
  { box: b }: Piece,
  limitMm: number,
): boolean {
  return (
    a.maxX - b.minX > limitMm &&
    b.maxX - a.minX > limitMm &&
    a.maxY - b.minY > limitMm &&
    b.maxY - a.minY > limitMm
  );
}

function sidesOverlapBeyond(a: Piece, b: Piece, limitMm: number): boolean {
  for (const { nx, ny, max } of a.sides)
    if (!(max - lowest(b.polygon, nx, ny) > limitMm)) return false;
  return true;
}

/** Quanto `b` entra em `a`, pelo lado de `a` que exige o menor deslocamento. Negativo quando um lado os separa. */
function depthAlong(a: Piece, b: Piece): number {
  let depth = Infinity;
  for (const { nx, ny, max } of a.sides)
    depth = Math.min(depth, max - lowest(b.polygon, nx, ny));
  return depth;
}

/** Entre dois contornos convexos separados, um dos pontos mais próximos é sempre um vértice. */
function distanceBetween(a: Polygon, b: Polygon): number {
  return Math.min(verticesTo(a, b), verticesTo(b, a));
}

function verticesTo(vertices: Polygon, outline: Polygon): number {
  let distance = Infinity;
  for (const point of vertices)
    for (const [i, from] of outline.entries())
      distance = Math.min(distance, toSegment(point, from, at(outline, i + 1)));
  return distance;
}

function toSegment(point: Point, from: Point, to: Point): number {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const [px, py] = [point.x - from.x, point.y - from.y];
  const squared = dx * dx + dy * dy;
  const t =
    squared === 0 ? 0 : Math.max(0, Math.min(1, (px * dx + py * dy) / squared));
  return Math.hypot(px - t * dx, py - t * dy);
}

/** Um ponto do trecho comum: o meio dos vértices dele. Espera duas peças que se sobrepõem. */
export function intersectionPoint(a: Piece, b: Piece): Point {
  let points: Polygon = a.polygon;
  for (const { nx, ny, max } of b.sides) points = clipped(points, nx, ny, max);
  const count = points.length;
  return {
    x: points.reduce((sum, { x }) => sum + x, 0) / count,
    y: points.reduce((sum, { y }) => sum + y, 0) / count,
  };
}

/** O que fica do lado de dentro de `x·nx + y·ny ≤ max`. */
export function clipped(
  polygon: Polygon,
  nx: number,
  ny: number,
  max: number,
): Polygon {
  const kept: Point[] = [];
  for (const [i, from] of polygon.entries()) {
    const to = at(polygon, i + 1);
    const [a, b] = [
      from.x * nx + from.y * ny - max,
      to.x * nx + to.y * ny - max,
    ];
    if (a <= 0) kept.push(from);
    if ((a < 0 && b > 0) || (a > 0 && b < 0)) {
      const t = a / (a - b);
      kept.push({
        x: from.x + (to.x - from.x) * t,
        y: from.y + (to.y - from.y) * t,
      });
    }
  }
  return kept;
}
