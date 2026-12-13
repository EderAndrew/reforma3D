import { COMPUTATION_EPSILON_MM } from "@repo/geometry/limits";
import type { Point } from "@repo/geometry/shapes";
import { type SceneOrigin, toScene } from "../coordinates.ts";
import type { Triangle } from "./part-mesh.ts";

/**
 * Retângulos verticais de uma parede, com ou sem vãos (R-03, FR-065). A face é cortada em faixas nas bordas dos
 * vãos, e cada faixa perde os intervalos ocupados. Faixas vizinhas com o mesmo intervalo livre viram um só
 * retângulo, para a quantidade crescer com a de vãos, e não com o quadrado dela (SEC-003).
 */

/** Elevações em mm, a partir do piso, e não da base da parede. */
export interface FaceOpening {
  /** Onde o vão começa e termina sobre a face, em planta. O sentido não importa. */
  readonly start: Point;
  readonly end: Point;
  readonly bottomMm: number;
  readonly topMm: number;
}

/** Visível pelo lado direito de quem vai de `start` a `end`, como nos lados de `WallBody`. */
export interface WallFacePlan {
  readonly start: Point;
  readonly end: Point;
  readonly baseMm: number;
  readonly topMm: number;
  readonly openings: readonly FaceOpening[];
}

/** Posição ao longo da face, com o ponto exato informado pela análise. */
interface Cut {
  readonly offsetMm: number;
  readonly point: Point;
}

interface Interval {
  readonly bottomMm: number;
  readonly topMm: number;
}

export function wallFaceTriangles(
  { start, end, baseMm, topMm, openings }: WallFacePlan,
  origin: SceneOrigin,
): Triangle[] {
  const lengthMm = Math.hypot(end.x - start.x, end.y - start.y);
  const cutAt = (point: Point): Cut => ({
    point,
    offsetMm:
      ((point.x - start.x) * (end.x - start.x) +
        (point.y - start.y) * (end.y - start.y)) /
      lengthMm,
  });
  const spans = openings.map((opening) => {
    const ends = [cutAt(opening.start), cutAt(opening.end)] as const;
    const [from, to] =
      ends[0].offsetMm <= ends[1].offsetMm
        ? ends
        : ([ends[1], ends[0]] as const);
    return { from, to, bottomMm: opening.bottomMm, topMm: opening.topMm };
  });
  const last: Cut = { offsetMm: lengthMm, point: end };
  const cuts = distinct([
    { offsetMm: 0, point: start },
    ...spans
      .flatMap(({ from, to }) => [from, to])
      .filter(
        ({ offsetMm }) =>
          offsetMm > COMPUTATION_EPSILON_MM &&
          offsetMm < lengthMm - COMPUTATION_EPSILON_MM,
      )
      .sort((a, b) => a.offsetMm - b.offsetMm),
    last,
  ]);

  const triangles: Triangle[] = [];
  /** Retângulos que ainda podem seguir pela próxima faixa, pelo intervalo livre. */
  let growing = new Map<string, Interval & { readonly from: Cut }>();
  const close = (
    { from, bottomMm, topMm: upperMm }: Interval & { readonly from: Cut },
    to: Cut,
  ) => {
    triangles.push(
      ...verticalQuad(from.point, to.point, bottomMm, upperMm, origin),
    );
  };
  cuts.forEach((from, index) => {
    const to = cuts[index + 1];
    const next: typeof growing = new Map();
    if (to) {
      const middleMm = (from.offsetMm + to.offsetMm) / 2;
      const taken = spans.filter(
        (span) => span.from.offsetMm < middleMm && middleMm < span.to.offsetMm,
      );
      for (const interval of freeIntervals(baseMm, topMm, taken)) {
        const key = `${String(interval.bottomMm)}:${String(interval.topMm)}`;
        next.set(key, growing.get(key) ?? { ...interval, from });
      }
    }
    for (const [key, rectangle] of growing)
      if (!next.has(key)) close(rectangle, from);
    growing = next;
  });
  return triangles;
}

/** O que sobra de `[bottomMm, topMm]` fora dos intervalos ocupados, de baixo para cima. */
export function freeIntervals(
  bottomMm: number,
  topMm: number,
  taken: readonly Interval[],
): Interval[] {
  const free: Interval[] = [];
  let cursor = bottomMm;
  for (const interval of taken.toSorted((a, b) => a.bottomMm - b.bottomMm)) {
    const limit = Math.min(interval.bottomMm, topMm);
    if (limit - cursor > COMPUTATION_EPSILON_MM)
      free.push({ bottomMm: cursor, topMm: limit });
    cursor = Math.max(cursor, interval.topMm);
  }
  if (topMm - cursor > COMPUTATION_EPSILON_MM)
    free.push({ bottomMm: cursor, topMm });
  return free;
}

/** Visível pelo lado direito de quem vai de `from` a `to`. */
export function verticalQuad(
  from: Point,
  to: Point,
  bottomMm: number,
  topMm: number,
  origin: SceneOrigin,
): Triangle[] {
  const at = ({ x, y }: Point, z: number) => toScene({ x, y, z }, origin);
  const [a, b, c, d] = [
    at(from, bottomMm),
    at(to, bottomMm),
    at(to, topMm),
    at(from, topMm),
  ];
  return [
    [a, b, c],
    [a, c, d],
  ];
}

/** Sem cortes repetidos: dois vãos encostados têm a mesma borda. Espera a lista em ordem. */
function distinct(cuts: readonly Cut[]): Cut[] {
  const result: Cut[] = [];
  for (const cut of cuts) {
    const previous = result.at(-1);
    if (!previous || cut.offsetMm - previous.offsetMm > COMPUTATION_EPSILON_MM)
      result.push(cut);
  }
  return result;
}
