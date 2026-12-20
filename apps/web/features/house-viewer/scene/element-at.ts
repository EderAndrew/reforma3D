/**
 * Do trecho atingido pelo raio ao elemento selecionado (SPEC-004, R-07, FR-022). Cada papel da tabela leva a um só tipo
 * de seleção. A marca de vão da vista superior é a verga do vão, e por isso leva à abertura.
 */
import type { FurniturePart } from "@repo/renderer/furniture-mesh";
import type { HouseScene } from "@repo/renderer/house-scene";

import type { Selection } from "../editor/editor-store";

/** O trecho de uma malha da cena, com o papel e a origem dele: da casa ou de um objeto de mobília (SPEC-005). */
export type HitPart = HouseScene["floors"]["parts"][number] | FurniturePart;

export function elementAt(part: HitPart): Selection {
  switch (part.role) {
    case "face":
      return {
        kind: "face",
        wallId: part.origin.wallId,
        side: part.origin.side,
        // Fora de um ambiente, o lado é o de fora ou um espaço sem ambiente.
        roomId:
          part.origin.space.kind === "room" ? part.origin.space.roomId : null,
      };
    case "top":
    case "bottom":
    case "free-end":
    case "contact":
    case "footprint":
      return { kind: "wall", wallId: part.origin.wallId };
    case "jamb":
    case "head":
    case "sill":
    case "frame":
    case "glass":
    case "threshold":
      return { kind: "opening", openingId: part.origin.openingId };
    case "floor":
      return { kind: "room", roomId: part.origin.roomId };
    case "object":
      return { kind: "object", objectId: part.origin.objectId };
  }
}
