import type { Point, Polygon } from "@repo/geometry/shapes";
import { at } from "./piece.ts";

/**
 * Divide um contorno simples em peças convexas (SPEC-006, R-03): ele mesmo, se já é convexo, ou triângulos. A soma das
 * áreas tem de conferir com a do contorno. `null` quando não confere: o elemento não pôde ser analisado (FR-181).
 */

/** Diferença de área aceita, em proporção: só o erro binário. */
const AREA_RATIO = 1e-9;

export function convexPieces(polygon: Polygon): readonly Polygon[] | null {
  if (!polygon.every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y)))
    return null;
  const signed = areaOf(polygon);
  if (polygon.length < 3 || signed === 0) return null;
  const outline = signed > 0 ? polygon : polygon.toReversed();
  if (outline.length === 3 || isConvex(outline)) return [outline];
  const pieces = triangles(outline);
  if (pieces === null) return null;
  const area = Math.abs(signed);
  const sum = pieces.reduce((total, piece) => total + areaOf(piece), 0);
  return Math.abs(sum - area) <= area * AREA_RATIO ? pieces : null;
}

function areaOf(polygon: Polygon): number {
  const [origin] = polygon;
  if (!origin) return 0;
  let twice = 0;
  // A partir do primeiro ponto, para não perder precisão longe da origem.
  for (let i = 1; i < polygon.length - 1; i += 1)
    twice += turn(origin, at(polygon, i), at(polygon, i + 1));
  return twice / 2;
}

/** Positivo quando `a → b → c` vira para a esquerda. É o dobro da área do triângulo. */
function turn(a: Point, b: Point, c: Point): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

/** Nenhuma virada à direita, e uma volta só: um laço também vira sempre para o mesmo lado. */
function isConvex(polygon: Polygon): boolean {
  let turned = 0;
  for (const [i, a] of polygon.entries()) {
    const [b, c] = [at(polygon, i + 1), at(polygon, i + 2)];
    if (turn(a, b, c) < 0) return false;
    const [ux, uy, vx, vy] = [b.x - a.x, b.y - a.y, c.x - b.x, c.y - b.y];
    turned += Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  }
  return turned < 3 * Math.PI;
}

/** Corta uma ponta por vez. Com até 1.000 vértices por ambiente, o custo é aceito. */
function triangles(outline: Polygon): Polygon[] | null {
  const rest = [...outline];
  const pieces: Polygon[] = [];
  while (rest.length > 3) {
    const tip = rest.findIndex((_, i) => isTip(rest, i));
    if (tip === -1) return null;
    const [a, b, c] = around(rest, tip);
    // Um ponto no meio de um lado sai sem gerar peça.
    if (turn(a, b, c) > 0) pieces.push([a, b, c]);
    rest.splice(tip, 1);
  }
  if (areaOf(rest) > 0) pieces.push(rest);
  return pieces;
}

function around(polygon: Polygon, i: number): [Point, Point, Point] {
  return [
    at(polygon, i + polygon.length - 1),
    at(polygon, i),
    at(polygon, i + 1),
  ];
}

function isTip(polygon: Polygon, i: number): boolean {
  const [a, b, c] = around(polygon, i);
  const area = turn(a, b, c);
  if (area < 0) return false;
  if (area === 0) return true;
  return polygon.every(
    (p) =>
      isSame(p, a) ||
      isSame(p, b) ||
      isSame(p, c) ||
      turn(a, b, p) < 0 ||
      turn(b, c, p) < 0 ||
      turn(c, a, p) < 0,
  );
}

function isSame(a: Point, b: Point): boolean {
  return a.x === b.x && a.y === b.y;
}
