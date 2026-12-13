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
import type { DraftWall, Wall } from "../project/types.ts";
import type { Contour, WallEdge } from "./contours.ts";
import { findUnknown } from "./known.ts";

/** Regras de cada parede, sem comparar paredes entre si. Uso interno. */

/** Comprimento do eixo, entre os pontos informados. Não é o comprimento de uma face (FR-053). */
export const referenceLengthMm = ({
  start,
  end,
}: Pick<Wall, "start" | "end">): number =>
  distanceBetween(start.value, end.value);

/**
 * Precisa vir antes de `deriveWallGeometry`, que supõe paredes já conferidas aqui. Uma medida desconhecida
 * tem erro próprio e não passa pelas faixas.
 */
export function checkWalls(walls: readonly DraftWall[]): Issue[] {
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
    ...checkUnknown(wall, index),
    ...checkLength(wall),
    ...RANGES.flatMap((range) => checkRange(wall, index, range)),
  ]);
}

/** Altura e base não mudam a planta, erradas ou desconhecidas: só as regras verticais dependem delas. */
export const isAboutElevation = ({ field }: Issue): boolean =>
  field !== null && /\.(?:height|baseElevation)\.value$/.test(field);

const checkUnknown = (
  { id, start, end, thickness, height, baseElevation }: DraftWall,
  index: number,
): Issue[] =>
  findUnknown("wall", id, `walls[${String(index)}]`, {
    start,
    end,
    thickness,
    height,
    baseElevation,
  });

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
  wall: DraftWall,
  index: number,
  { field, code, minimumMm, maximumMm }: (typeof RANGES)[number],
): Issue[] {
  const valueMm = wall[field].value;
  if (valueMm === null || (valueMm >= minimumMm && valueMm <= maximumMm))
    return [];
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

function checkLength({ id, start, end }: DraftWall): Issue[] {
  if (start.value === null || end.value === null) return [];
  const lengthMm = distanceBetween(start.value, end.value);
  if (lengthMm >= MIN_WALL_LENGTH_MM) return [];
  return [
    createIssue({
      code: "wall.too_short",
      entity: "wall",
      entityId: id,
      details: { lengthMm, minimumMm: MIN_WALL_LENGTH_MM },
    }),
  ];
}

/** Para onde um trecho dá. `unassigned` é um espaço fechado que nenhum ambiente declara. */
export type Space =
  | { readonly kind: "room"; readonly roomId: string }
  | { readonly kind: "exterior" }
  | { readonly kind: "unassigned" };

type Linked<Edge> = Edge & {
  readonly space: Space;
  /** Falso se o contorno passa por uma parede com erro: o comprimento não vale. */
  readonly isReliable: boolean;
};
export type LinkedFace = Linked<Extract<WallEdge, { kind: "face" }>>;
export type LinkedFreeEnd = Linked<Extract<WallEdge, { kind: "free-end" }>>;

export interface WallFaces {
  readonly faces: readonly LinkedFace[];
  readonly freeEnds: readonly LinkedFreeEnd[];
}

interface RoomContour {
  readonly roomId: string;
  readonly contour: Contour | null;
}

/** Para onde dá cada contorno. `containers` liga o contorno de um grupo isolado ao que o contém. */
export function spacesOf(
  contours: readonly Contour[],
  rooms: readonly RoomContour[],
  containers: ReadonlyMap<Contour, Contour> = new Map(),
): ReadonlyMap<Contour, Space> {
  const roomIds = new Map(
    rooms.map(({ roomId, contour }) => [contour, roomId]),
  );
  return new Map(
    contours.map((contour) => {
      const container = containers.get(contour) ?? contour;
      const roomId = roomIds.get(container);
      const space: Space =
        roomId === undefined
          ? { kind: container.isInner ? "unassigned" : "exterior" }
          : { kind: "room", roomId };
      return [contour, space];
    }),
  );
}

/**
 * Trechos de cada parede. Um lado pode dar para mais de um ambiente (FR-052). Limites virtuais não são
 * superfície e ficam de fora (FR-067).
 */
export function linkFaces(
  contours: readonly Contour[],
  rooms: readonly RoomContour[],
  containers: ReadonlyMap<Contour, Contour> = new Map(),
): ReadonlyMap<string, WallFaces> {
  const linked = new Map<
    string,
    { faces: LinkedFace[]; freeEnds: LinkedFreeEnd[] }
  >();
  for (const [contour, space] of spacesOf(contours, rooms, containers)) {
    const { isReliable } = contour;
    for (const edge of contour.edges) {
      if (edge.kind === "virtual") continue;
      const wall = linked.get(edge.wallId) ?? { faces: [], freeEnds: [] };
      linked.set(edge.wallId, wall);
      if (edge.kind === "face") wall.faces.push({ ...edge, space, isReliable });
      else wall.freeEnds.push({ ...edge, space, isReliable });
    }
  }
  return linked;
}

export interface SpatialBounds extends Bounds {
  readonly minElevationMm: number;
  readonly maxElevationMm: number;
}

/**
 * Envolve as paredes pelas faces de fora, e não pelos eixos, e também os limites virtuais (FR-044).
 * `null` sem paredes.
 */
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
