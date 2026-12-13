import type { Point } from "../math/shapes.ts";
import type {
  Opening,
  OpeningType,
  Project,
  Room,
  VirtualBoundary,
  Wall,
  WallSide,
} from "../project/types.ts";

/** Montagem das fixtures. Uso interno: não faz parte da interface pública. */

const confirmed = <Value>(value: Value) =>
  ({ value, source: "user", status: "confirmed" }) as const;

/** Parede com altura de 2.700 mm a partir do piso. Os pontos ficam no eixo. */
export const buildWall = (
  id: string,
  start: readonly [x: number, y: number],
  end: readonly [x: number, y: number],
  thicknessMm: number,
): Wall => ({
  id,
  start: confirmed(toPoint(start)),
  end: confirmed(toPoint(end)),
  thickness: confirmed(thicknessMm),
  height: confirmed(2700),
  baseElevation: confirmed(0),
});

/** Ambiente limitado pelas faces indicadas, agrupadas por lado. */
export const buildRoom = (
  id: string,
  name: string,
  { left = [], right = [] }: Partial<Record<WallSide, readonly string[]>>,
): Room => ({
  id,
  name,
  walls: [
    ...left.map((wallId) => ({ wallId, side: "left" as const })),
    ...right.map((wallId) => ({ wallId, side: "right" as const })),
  ],
});

/** Os pontos ficam no eixo de uma parede, em ponta livre ou na ponta de outro limite virtual. */
export const buildVirtualBoundary = (
  id: string,
  start: readonly [x: number, y: number],
  end: readonly [x: number, y: number],
  roomIds: readonly [string, string],
): VirtualBoundary => ({
  id,
  start: confirmed(toPoint(start)),
  end: confirmed(toPoint(end)),
  roomIds,
});

/** Medidas em milímetros. `offset` vai do início da parede à borda mais próxima, no eixo (R-07). */
export const buildOpening = (
  id: string,
  type: OpeningType,
  wallId: string,
  {
    offsetMm,
    widthMm,
    heightMm,
    elevationMm = 0,
  }: {
    readonly offsetMm: number;
    readonly widthMm: number;
    readonly heightMm: number;
    readonly elevationMm?: number;
  },
): Opening => ({
  id,
  type,
  wallId,
  offset: confirmed(offsetMm),
  width: confirmed(widthMm),
  height: confirmed(heightMm),
  elevation: confirmed(elevationMm),
});

export const buildProject = (
  id: string,
  name: string,
  walls: readonly Wall[],
  rooms: readonly Room[] = [],
  virtualBoundaries: readonly VirtualBoundary[] = [],
  openings: readonly Opening[] = [],
): Project => ({
  schemaVersion: 1,
  kind: "project",
  id,
  name,
  unit: "mm",
  walls,
  rooms,
  openings,
  virtualBoundaries,
});

const toPoint = ([x, y]: readonly [x: number, y: number]): Point => ({ x, y });
