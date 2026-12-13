import { createIssue, failure, type Result } from "../issues.ts";
import type { Project, WallFace, WallSide } from "./types.ts";
import { distanceBetween } from "../math/planar.ts";

const OPPOSITE = { left: "right", right: "left" } as const satisfies Record<
  WallSide,
  WallSide
>;

/**
 * Cópia do projeto com uma parede no sentido oposto. Troca também o lado nos ambientes e nas cotas que a
 * citam e a posição das aberturas dela, para a casa continuar a mesma (EC-14, FR-071). Fazer só a primeira parte
 * trocaria os ambientes de lado e moveria as aberturas.
 */
export function reverseWall(project: Project, wallId: string): Result<Project> {
  const wall = project.walls.find(({ id }) => id === wallId);
  if (!wall)
    return failure([
      createIssue({
        code: "reference.not_found",
        entity: "wall",
        entityId: wallId,
      }),
    ]);
  const swap = (face: WallFace): WallFace =>
    face.wallId === wallId ? { ...face, side: OPPOSITE[face.side] } : face;
  return {
    ok: true,
    value: {
      ...project,
      walls: project.walls.map((wall) =>
        wall.id === wallId
          ? { ...wall, start: wall.end, end: wall.start }
          : wall,
      ),
      rooms: project.rooms.map((room) => ({
        ...room,
        walls: room.walls.map(swap),
      })),
      // A borda mais próxima do novo início era a mais distante do antigo (R-07).
      openings: project.openings.map((opening) =>
        opening.wallId === wallId
          ? {
              ...opening,
              offset: {
                ...opening.offset,
                value:
                  distanceBetween(wall.start.value, wall.end.value) -
                  opening.offset.value -
                  opening.width.value,
              },
            }
          : opening,
      ),
      dimensions: project.dimensions.map((dimension) => ({
        ...dimension,
        from: swap(dimension.from),
        to: swap(dimension.to),
      })),
    },
  };
}
