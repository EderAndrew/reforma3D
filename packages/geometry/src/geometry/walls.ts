import { createIssue, type Issue, type IssueCode } from "../issues.ts";
import {
  MAX_BASE_ELEVATION_MM,
  MAX_WALL_HEIGHT_MM,
  MAX_WALL_THICKNESS_MM,
  MAX_WALLS,
  MIN_WALL_HEIGHT_MM,
  MIN_WALL_LENGTH_MM,
  MIN_WALL_THICKNESS_MM,
} from "../limits.ts";
import { distanceBetween } from "../math/planar.ts";
import type { Bounds, Segment } from "../math/shapes.ts";
import type { Wall } from "../project/types.ts";

/** Regras de cada parede, sem comparar paredes entre si. Uso interno. */

/** Comprimento do eixo, entre os pontos informados. Não é o comprimento de uma face (FR-053). */
export const referenceLengthMm = ({ start, end }: Wall): number =>
  distanceBetween(start.value, end.value);

/** Precisa vir antes de `deriveWallGeometry`, que supõe paredes já conferidas aqui. */
export function checkWalls(walls: readonly Wall[]): Issue[] {
  // Antes de qualquer comparação entre pares (SEC-003).
  if (walls.length > MAX_WALLS)
    return [
      createIssue({
        code: "limit.exceeded",
        entity: "project",
        field: "walls",
        details: { count: walls.length, maximum: MAX_WALLS },
      }),
    ];
  return walls.flatMap((wall, index) => [
    ...checkLength(wall),
    ...RANGES.flatMap((range) => checkRange(wall, index, range)),
  ]);
}

const RANGES = [
  {
    field: "thickness",
    code: "wall.invalid_thickness",
    minimumMm: MIN_WALL_THICKNESS_MM,
    maximumMm: MAX_WALL_THICKNESS_MM,
  },
  {
    field: "height",
    code: "wall.invalid_height",
    minimumMm: MIN_WALL_HEIGHT_MM,
    maximumMm: MAX_WALL_HEIGHT_MM,
  },
  {
    field: "baseElevation",
    code: "wall.invalid_base_elevation",
    minimumMm: 0,
    maximumMm: MAX_BASE_ELEVATION_MM,
  },
] as const satisfies readonly {
  field: keyof Wall;
  code: IssueCode;
  minimumMm: number;
  maximumMm: number;
}[];

function checkRange(
  wall: Wall,
  index: number,
  { field, code, minimumMm, maximumMm }: (typeof RANGES)[number],
): Issue[] {
  const valueMm = wall[field].value;
  if (valueMm >= minimumMm && valueMm <= maximumMm) return [];
  return [
    createIssue({
      code,
      entity: "wall",
      entityId: wall.id,
      field: `walls[${String(index)}].${field}.value`,
      details: { valueMm, minimumMm, maximumMm },
    }),
  ];
}

function checkLength(wall: Wall): Issue[] {
  const lengthMm = referenceLengthMm(wall);
  if (lengthMm >= MIN_WALL_LENGTH_MM) return [];
  return [
    createIssue({
      code: "wall.too_short",
      entity: "wall",
      entityId: wall.id,
      details: { lengthMm, minimumMm: MIN_WALL_LENGTH_MM },
    }),
  ];
}

export interface SpatialBounds extends Bounds {
  readonly minElevationMm: number;
  readonly maxElevationMm: number;
}

/** Envolve as paredes pelas faces de fora, e não pelos eixos (FR-044). `null` sem paredes. */
export function boundsOfWalls(
  walls: readonly Wall[],
  contours: readonly { readonly edges: readonly Segment[] }[],
): SpatialBounds | null {
  const points = contours.flatMap(({ edges }) =>
    edges.map(({ start }) => start),
  );
  if (walls.length === 0 || points.length === 0) return null;
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  const bases = walls.map(({ baseElevation }) => baseElevation.value);
  const tops = walls.map(
    ({ baseElevation, height }) => baseElevation.value + height.value,
  );
  return {
    min: { x: Math.min(...xs), y: Math.min(...ys) },
    max: { x: Math.max(...xs), y: Math.max(...ys) },
    minElevationMm: Math.min(...bases),
    maxElevationMm: Math.max(...tops),
  };
}
