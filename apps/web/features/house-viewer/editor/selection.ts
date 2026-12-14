import type { Project } from "@repo/geometry/project";

import type { Selection } from "./editor-store";

/** Duas seleções do mesmo elemento. */
export const sameSelection = (
  a: Selection | null,
  b: Selection | null,
): boolean => {
  if (a === b) return true;
  if (a?.kind !== b?.kind || a === null || b === null) return false;
  switch (a.kind) {
    case "wall":
      return b.kind === "wall" && a.wallId === b.wallId;
    case "face":
      return (
        b.kind === "face" &&
        a.wallId === b.wallId &&
        a.side === b.side &&
        a.roomId === b.roomId
      );
    case "room":
      return b.kind === "room" && a.roomId === b.roomId;
    case "opening":
      return b.kind === "opening" && a.openingId === b.openingId;
  }
};

/** O elemento escolhido continua existindo no projeto (FR-028). */
export function existsIn(selection: Selection, project: Project): boolean {
  switch (selection.kind) {
    case "wall":
      return project.walls.some(({ id }) => id === selection.wallId);
    case "face":
      return project.walls.some(({ id }) => id === selection.wallId);
    case "room":
      return project.rooms.some(({ id }) => id === selection.roomId);
    case "opening":
      return project.openings.some(({ id }) => id === selection.openingId);
  }
}
