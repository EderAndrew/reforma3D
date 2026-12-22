import type { Analysis } from "@repo/geometry/analysis";
import { SPATIAL_TOLERANCE_MM } from "../limits.ts";
import { overlapsBeyond } from "../planar/overlap.ts";
import { type Piece, pieceOf } from "../planar/piece.ts";
import { convexPieces } from "../planar/pieces.ts";

/** Um ambiente em peças. A altura não conta: um ambiente não tem teto no projeto. */
interface RoomSolid {
  readonly id: string;
  readonly pieces: readonly Piece[];
}

/** Enquanto a análise da casa for a mesma referência, nada é calculado de novo (R-10). */
const cache = new WeakMap<Analysis, readonly RoomSolid[]>();

const NO_HEIGHT = { baseMm: 0, topMm: 0 };

export function roomSolids(analysis: Analysis): readonly RoomSolid[] {
  const known = cache.get(analysis);
  if (known) return known;
  const rooms = analysis.rooms.flatMap((room): readonly RoomSolid[] => {
    const polygons = room.available ? convexPieces(room.polygon) : null;
    return polygons
      ? [
          {
            id: room.id,
            pieces: polygons.map((polygon) => pieceOf(polygon, NO_HEIGHT)),
          },
        ]
      : [];
  });
  cache.set(analysis, rooms);
  return rooms;
}

/** Os ambientes em que a projeção entra em mais que τ, na ordem do projeto. */
export function roomsUnder(
  volume: Piece,
  rooms: readonly RoomSolid[],
): readonly string[] {
  return rooms
    .filter(({ pieces }) =>
      pieces.some((piece) =>
        overlapsBeyond(volume, piece, SPATIAL_TOLERANCE_MM),
      ),
    )
    .map(({ id }) => id);
}
