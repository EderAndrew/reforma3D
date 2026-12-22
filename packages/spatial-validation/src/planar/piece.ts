import type { Point, Polygon } from "@repo/geometry/shapes";

/** Um lado, pela normal que aponta para fora e pelo valor dela no contorno: `x·nx + y·ny ≤ max` em toda a peça. */
interface Side {
  readonly nx: number;
  readonly ny: number;
  readonly max: number;
}

/** Um corpo de projeção convexa e altura constante (data-model.md § Derivados internos). */
export interface Piece {
  /** Contorno convexo, no sentido anti-horário. */
  readonly polygon: Polygon;
  readonly baseMm: number;
  readonly topMm: number;
  /** Alinhada aos eixos: só descarta candidatos, e nunca sustenta um resultado (FR-010). */
  readonly box: {
    readonly minX: number;
    readonly minY: number;
    readonly maxX: number;
    readonly maxY: number;
  };
  readonly sides: readonly Side[];
}

export interface Extent {
  readonly baseMm: number;
  readonly topMm: number;
}

/** Espera um contorno convexo e anti-horário. Um lado de comprimento zero não tem normal e é ignorado. */
export function pieceOf(polygon: Polygon, { baseMm, topMm }: Extent): Piece {
  const sides: Side[] = [];
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [i, from] of polygon.entries()) {
    const to = at(polygon, i + 1);
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    const length = Math.hypot(dx, dy);
    if (length > 0) {
      const [nx, ny] = [dy / length, -dx / length];
      sides.push({ nx, ny, max: highest(polygon, nx, ny) });
    }
    minX = Math.min(minX, from.x);
    minY = Math.min(minY, from.y);
    maxX = Math.max(maxX, from.x);
    maxY = Math.max(maxY, from.y);
  }
  return { polygon, baseMm, topMm, box: { minX, minY, maxX, maxY }, sides };
}

/** O vértice de posição `index`, dando a volta no contorno. */
export function at(polygon: Polygon, index: number): Point {
  const point = polygon[index % polygon.length];
  if (!point) throw new Error("Contorno sem vértices.");
  return point;
}

function highest(polygon: Polygon, nx: number, ny: number): number {
  let max = -Infinity;
  for (const { x, y } of polygon) max = Math.max(max, x * nx + y * ny);
  return max;
}

export function lowest(polygon: Polygon, nx: number, ny: number): number {
  let min = Infinity;
  for (const { x, y } of polygon) min = Math.min(min, x * nx + y * ny);
  return min;
}
