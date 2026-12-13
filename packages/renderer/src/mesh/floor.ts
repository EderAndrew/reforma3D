import type { Analysis } from "@repo/geometry/analysis";
import type { SceneOrigin } from "../coordinates.ts";
import {
  buildPartMesh,
  type PartMeshResult,
  type PartSource,
} from "./part-mesh.ts";
import { horizontal, triangulate } from "./polygon.ts";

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
  { rooms }: Pick<Analysis, "rooms">,
  origin: SceneOrigin,
  maxTriangles: number,
): PartMeshResult {
  const parts: PartSource[] = [];
  for (const room of rooms.toSorted((a, b) => (a.id < b.id ? -1 : 1))) {
    const plan = room.available
      ? triangulate(room.polygon, origin, room.usableAreaMm2)
      : null;
    if (!plan) return { ok: false, reason: "generation-failed" };
    parts.push({
      role: "floor",
      origin: { roomId: room.id },
      triangles: horizontal(plan, FLOOR_ELEVATION_MM, "up", origin),
    });
  }
  return buildPartMesh(parts, maxTriangles);
}
