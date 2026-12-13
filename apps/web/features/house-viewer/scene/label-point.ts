import type { Analysis } from "@repo/geometry/analysis";
import { innermostPoint } from "@repo/geometry/primitives";
import type { Project } from "@repo/geometry/project";
import { toScene, type ScenePoint } from "@repo/renderer/coordinates";
import type { HouseScene } from "@repo/renderer/house-scene";
import { MIN_VIEWPOINT_CLEARANCE_MM } from "@repo/renderer/limits";

export interface RoomLabel {
  readonly roomId: string;
  readonly name: string;
  readonly position: ScenePoint;
}

/**
 * Onde fica o nome de cada ambiente, sobre o piso (contracts/ui-visualization.md § Nomes na cena): no ponto de
 * observação ou, sem folga para ele, no centro do maior triângulo do piso.
 */
export function labelPointsOf(
  { rooms }: Project,
  analysis: Analysis,
  { floors, origin }: HouseScene,
): readonly RoomLabel[] {
  const polygons = new Map(
    analysis.rooms.map((room) => [room.id, room.available ? room.polygon : []]),
  );
  return rooms.flatMap(({ id, name }) => {
    const innermost = innermostPoint(polygons.get(id) ?? []);
    const position =
      innermost.ok && innermost.value.clearanceMm >= MIN_VIEWPOINT_CLEARANCE_MM
        ? toScene({ ...innermost.value.point, z: 0 }, origin)
        : largestTriangleCenter(floors, id);
    return position ? [{ roomId: id, name, position }] : [];
  });
}

function largestTriangleCenter(
  { positions, parts }: HouseScene["floors"],
  roomId: string,
): ScenePoint | null {
  const part = parts.find(
    ({ role, origin }) => role === "floor" && origin.roomId === roomId,
  );
  if (!part) return null;

  let largest = 0;
  let center: ScenePoint | null = null;
  for (let at = part.start; at < part.start + part.count; at += 3) {
    const [ax = 0, y = 0, az = 0, bx = 0, , bz = 0, cx = 0, , cz = 0] =
      positions.subarray(at * 3, at * 3 + 9);
    const area = Math.abs((bx - ax) * (cz - az) - (cx - ax) * (bz - az));
    if (area <= largest) continue;
    largest = area;
    center = [(ax + bx + cx) / 3, y, (az + bz + cz) / 3];
  }
  return center;
}
