import type { Point } from "@repo/geometry/shapes";
import { SPATIAL_TOLERANCE_MM as TOLERANCE_MM } from "../limits.ts";
import { horizontalOverlap, verticalOverlap } from "./overlap.ts";
import { at, type Extent, type Piece } from "./piece.ts";

/**
 * "Encostado": contato entre superfícies com área (SPEC-006, FR-023, FR-024, R-07). Um canto ou uma aresta contra uma
 * face não conta.
 */

/** Uma face vertical: o lado em planta, com a normal para fora, e a altura que ele ocupa. */
export interface Face extends Extent {
  readonly from: Point;
  readonly to: Point;
  readonly nx: number;
  readonly ny: number;
}

export interface Surfaces {
  readonly pieces: readonly Piece[];
  /** Só as que existem de verdade: nunca os lados criados pela divisão em peças. */
  readonly faces: readonly Face[];
}

/** O lado de um contorno anti-horário. `null` quando não tem comprimento. */
export function faceOf(
  from: Point,
  to: Point,
  { baseMm, topMm }: Extent,
): Face | null {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const length = Math.hypot(dx, dy);
  return length > 0
    ? { from, to, nx: dy / length, ny: -dx / length, baseMm, topMm }
    : null;
}

/** Todos os lados de uma peça que é um corpo inteiro, e não parte de uma divisão. */
export function facesOf(piece: Piece): readonly Face[] {
  return piece.polygon.flatMap((from, i) => {
    const face = faceOf(from, at(piece.polygon, i + 1), piece);
    return face ? [face] : [];
  });
}

export function isResting(a: Surfaces, b: Surfaces): boolean {
  return (
    a.pieces.some((one) => b.pieces.some((two) => isStacked(one, two))) ||
    a.faces.some((one) => b.faces.some((two) => isAlongside(one, two)))
  );
}

/** Vertical: um sobre o outro. */
export function isStacked(a: Piece, b: Piece): boolean {
  return (
    Math.abs(verticalOverlap(a, b)) <= TOLERANCE_MM &&
    horizontalOverlap(a, b) > TOLERANCE_MM
  );
}

/**
 * Lateral: duas faces voltadas uma para a outra, com um trecho comum maior que τ e distância de até τ nas duas pontas
 * dele. Os lados são retos, e por isso as pontas bastam.
 */
export function isAlongside(a: Face, b: Face): boolean {
  const height = Math.min(a.topMm, b.topMm) - Math.max(a.baseMm, b.baseMm);
  if (height <= TOLERANCE_MM || a.nx * b.nx + a.ny * b.ny >= 0) return false;
  // Posição ao longo de `a` e distância até a reta dela.
  const [tx, ty] = [-a.ny, a.nx];
  const place = ({ x, y }: Point) => ({
    s: (x - a.from.x) * tx + (y - a.from.y) * ty,
    d: (x - a.from.x) * a.nx + (y - a.from.y) * a.ny,
  });
  const [start, end] = [place(b.from), place(b.to)];
  const length = place(a.to).s;
  const low = Math.max(0, Math.min(start.s, end.s));
  const high = Math.min(length, Math.max(start.s, end.s));
  if (high - low <= TOLERANCE_MM) return false;
  const rate = (end.d - start.d) / (end.s - start.s);
  return [low, high].every(
    (s) => Math.abs(start.d + rate * (s - start.s)) <= TOLERANCE_MM + 1e-9,
  );
}
