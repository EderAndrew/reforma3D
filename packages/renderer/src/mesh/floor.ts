import type { Analysis } from "@repo/geometry/analysis";
import { type SceneOrigin, toScene } from "../coordinates.ts";
import {
  buildPartMesh,
  type PartMeshResult,
  type PartSource,
} from "./part-mesh.ts";
import { horizontal, triangulate } from "./polygon.ts";
import { skippedVertices, splitAtPoints } from "./seams.ts";

/** Elevação zero do projeto, qualquer que seja a base das paredes. O piso não tem espessura visual (FR-042, R-05). */
const FLOOR_ELEVATION_MM = 0;

/**
 * Piso de todos os ambientes, data-model.md `HouseScene.floors`: um trecho por ambiente, em ordem de identificador,
 * com exatamente o polígono interno da análise (FR-040, FR-041). Um limite virtual não gera nada: só separa dois
 * polígonos (FR-050). Espaço sem ambiente declarado não tem piso (EC-11).
 *
 * Espera a análise que `openProject` devolveu. Se um só ambiente não tiver medidas, ou a triangulação não conferir
 * com a área útil dele, a geração inteira falha (EC-26).
 */
export function buildFloorMesh(
  { rooms, openings }: Pick<Analysis, "rooms" | "openings">,
  origin: SceneOrigin,
  maxTriangles: number,
): PartMeshResult {
  // As faces e as soleiras têm um vértice em cada borda de vão, e o piso precisa dos mesmos.
  const stretches = openings.flatMap((opening) =>
    opening.available ? opening.deductions : [],
  );
  const parts: PartSource[] = [];
  for (const room of rooms.toSorted((a, b) => (a.id < b.id ? -1 : 1))) {
    if (!room.available) return { ok: false, reason: "generation-failed" };
    const plan = triangulate(room.polygon, origin, room.usableAreaMm2);
    if (!plan) return { ok: false, reason: "generation-failed" };
    const seams = [
      ...skippedVertices(room.polygon, plan),
      ...stretches.flatMap(({ surface: { space }, start, end }) =>
        space.kind === "room" && space.roomId === room.id ? [start, end] : [],
      ),
    ].map((point) => toScene({ ...point, z: FLOOR_ELEVATION_MM }, origin));
    parts.push({
      role: "floor",
      origin: { roomId: room.id },
      triangles: splitAtPoints(
        horizontal(plan, FLOOR_ELEVATION_MM, "up", origin),
        seams,
      ),
    });
  }
  return buildPartMesh(parts, maxTriangles);
}
