import { createIssue, failure, type Result } from "../issues.ts";
import type { Project, WallSide } from "./types.ts";

const OPPOSITE = { left: "right", right: "left" } as const satisfies Record<
  WallSide,
  WallSide
>;

/**
 * Cópia do projeto com uma parede no sentido oposto. Troca também o lado nos ambientes que a citam, para
 * a casa continuar a mesma (EC-14). Fazer só a primeira parte trocaria os ambientes de lado.
 */
export function reverseWall(project: Project, wallId: string): Result<Project> {
  if (!project.walls.some(({ id }) => id === wallId))
    return failure([
      createIssue({
        code: "reference.not_found",
        entity: "wall",
        entityId: wallId,
      }),
    ]);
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
        walls: room.walls.map((face) =>
          face.wallId === wallId
            ? { ...face, side: OPPOSITE[face.side] }
            : face,
        ),
      })),
    },
  };
}
