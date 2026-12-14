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
