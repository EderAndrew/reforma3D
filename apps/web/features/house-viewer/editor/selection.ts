import type { House } from "@repo/editor/house";
import type { ElementRef } from "@repo/spatial-validation/analyze";

import type { Selection } from "./editor-store";

/** A seleção de um elemento citado num resultado da conferência (SPEC-006, FR-133). */
export function selectionOf({ entity, id }: ElementRef): Selection {
  switch (entity) {
    case "object":
      return { kind: "object", objectId: id };
    case "opening":
      return { kind: "opening", openingId: id };
    case "wall":
      return { kind: "wall", wallId: id };
  }
}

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
    case "object":
      return b.kind === "object" && a.objectId === b.objectId;
  }
};

/** O elemento escolhido continua existindo na casa (FR-028, FR-061). */
export function existsIn(selection: Selection, house: House): boolean {
  const { project, objects } = house;
  switch (selection.kind) {
    case "wall":
      return project.walls.some(({ id }) => id === selection.wallId);
    case "face":
      return project.walls.some(({ id }) => id === selection.wallId);
    case "room":
      return project.rooms.some(({ id }) => id === selection.roomId);
    case "opening":
      return project.openings.some(({ id }) => id === selection.openingId);
    case "object":
      return objects.some(({ id }) => id === selection.objectId);
  }
}
