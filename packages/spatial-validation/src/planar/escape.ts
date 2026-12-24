import type { Point, Polygon } from "@repo/geometry/shapes";
import { clipped } from "./overlap.ts";
import { at, pieceOf } from "./piece.ts";

/**
 * "Quanto afastar" (SPEC-006, FR-050, R-05): o menor deslocamento horizontal que tira um contorno convexo da união
 * dos trechos de uma parede. Encostar já é estar fora.
 */

/** A direção de uma parede: a posição de um ponto nela é `(p − origin) · (dx, dy)`. */
export interface Axis {
  readonly origin: Point;
  readonly dx: number;
  readonly dy: number;
}

/** O trecho de uma peça convexa do corpo, entre duas posições no eixo. Uma ponta infinita não corta. */
export interface Stretch {
  readonly core: Polygon;
  readonly axis: Axis;
  readonly fromMm: number;
  readonly toMm: number;
}

/** Só o erro binário. */
const EPSILON_MM = 1e-6;

export function slabOf({ core, axis, fromMm, toMm }: Stretch): Polygon {
  const { origin, dx, dy } = axis;
  const offset = origin.x * dx + origin.y * dy;
  let polygon = core;
  if (Number.isFinite(toMm)) polygon = clipped(polygon, dx, dy, offset + toMm);
  if (Number.isFinite(fromMm))
    polygon = clipped(polygon, -dx, -dy, -(offset + fromMm));
  return polygon;
}

export function escapeMm(
  footprint: Polygon,
  stretches: readonly Stretch[],
): number {
  const { x, y } = escapeVector(footprint, stretches);
  return Math.hypot(x, y);
}

export function escapeVector(
  footprint: Polygon,
  stretches: readonly Stretch[],
): Point {
  // Para cada trecho, o conjunto dos deslocamentos que ainda o tocam: um polígono convexo.
  const blocked = joinSpans(stretches)
    .map(slabOf)
    .filter((slab) => slab.length >= 3)
    .map((slab) =>
      pieceOf(differences(slab, footprint), { baseMm: 0, topMm: 0 }),
    );
  const isInside = ({ x, y }: Point, { sides }: (typeof blocked)[number]) =>
    sides.every(({ nx, ny, max }) => x * nx + y * ny < max - EPSILON_MM);
  const origin = { x: 0, y: 0 };
  if (!blocked.some((one) => isInside(origin, one))) return origin;

  // O ponto livre mais próximo está num lado de algum deles, fora do interior dos outros.
  const edges = blocked
    .flatMap((owner) =>
      owner.polygon.map((from, i) => {
        const to = at(owner.polygon, i + 1);
        return { owner, from, to, reach: lengthOf(nearest(from, to)) };
      }),
    )
    .sort((a, b) => a.reach - b.reach);
  let best: Point = origin;
  let found = Infinity;
  for (const { owner, from, to, reach } of edges) {
    if (reach >= found) break;
    let free: readonly (readonly [number, number])[] = [[0, 1]];
    for (const other of blocked) {
      if (other === owner) continue;
      free = without(free, insideSpan(from, to, other.sides));
      if (free.length === 0) break;
    }
    for (const [start, end] of free) {
      const point = nearest(along(from, to, start), along(from, to, end));
      const length = lengthOf(point);
      if (length < found) [best, found] = [point, length];
    }
  }
  return best;
}

/** Trechos vizinhos ou sobrepostos da mesma peça valem como um só. */
function joinSpans(stretches: readonly Stretch[]): readonly Stretch[] {
  const joined: Stretch[] = [];
  for (const [, own] of Map.groupBy(stretches, ({ core }) => core)) {
    const sorted = own.toSorted((a, b) => compare(a.fromMm, b.fromMm));
    let open: Stretch | undefined;
    for (const next of sorted) {
      if (open && next.fromMm <= open.toMm + EPSILON_MM)
        open = { ...open, toMm: Math.max(open.toMm, next.toMm) };
      else {
        if (open) joined.push(open);
        open = next;
      }
    }
    if (open) joined.push(open);
  }
  return joined;
}

/** Sem subtrair, para as pontas infinitas. */
const compare = (a: number, b: number) => (a < b ? -1 : a > b ? 1 : 0);

/** O contorno convexo de todos os `b − a`, anti-horário. */
export function differences(b: Polygon, a: Polygon): Polygon {
  const points = b
    .flatMap((q) => a.map((p) => ({ x: q.x - p.x, y: q.y - p.y })))
    .sort((p, q) => p.x - q.x || p.y - q.y);
  const chain = (list: readonly Point[]) => {
    const hull: Point[] = [];
    for (const point of list) {
      while (hull.length >= 2) {
        const [o, last] = [
          at(hull, hull.length - 2),
          at(hull, hull.length - 1),
        ];
        const turn =
          (last.x - o.x) * (point.y - o.y) - (last.y - o.y) * (point.x - o.x);
        if (turn > EPSILON_MM) break;
        hull.pop();
      }
      hull.push(point);
    }
    hull.pop();
    return hull;
  };
  return [...chain(points), ...chain(points.toReversed())];
}

/** O trecho de `from → to`, de 0 a 1, que fica dentro de um convexo. */
function insideSpan(
  from: Point,
  to: Point,
  sides: readonly {
    readonly nx: number;
    readonly ny: number;
    readonly max: number;
  }[],
): readonly [number, number] | null {
  let [start, end] = [0, 1];
  for (const { nx, ny, max } of sides) {
    const room = max - EPSILON_MM - (from.x * nx + from.y * ny);
    const rate = (to.x - from.x) * nx + (to.y - from.y) * ny;
    if (rate === 0) {
      if (room <= 0) return null;
    } else if (rate > 0) end = Math.min(end, room / rate);
    else start = Math.max(start, room / rate);
    if (start >= end) return null;
  }
  return [start, end];
}

function without(
  spans: readonly (readonly [number, number])[],
  hole: readonly [number, number] | null,
): readonly (readonly [number, number])[] {
  if (!hole) return spans;
  return spans.flatMap(([start, end]) => {
    const left: [number, number] = [start, Math.min(end, hole[0])];
    const right: [number, number] = [Math.max(start, hole[1]), end];
    return [left, right].filter(([from, to]) => to >= from);
  });
}

const along = (from: Point, to: Point, t: number): Point => ({
  x: from.x + (to.x - from.x) * t,
  y: from.y + (to.y - from.y) * t,
});

/** O ponto de `from → to` mais próximo da origem. */
function nearest(from: Point, to: Point): Point {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const squared = dx * dx + dy * dy;
  const t =
    squared === 0
      ? 0
      : Math.max(0, Math.min(1, -(from.x * dx + from.y * dy) / squared));
  return along(from, to, t);
}

const lengthOf = ({ x, y }: Point) => Math.hypot(x, y);
