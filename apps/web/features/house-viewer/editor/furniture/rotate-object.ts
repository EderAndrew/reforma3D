import {
  normalizeRotation,
  type FurnitureObject,
} from "@repo/furniture/object";

import type { EditorStoreApi } from "../editor-store";

import { runObjectEdit, type Moved } from "./move-object";
import { rotatedAnnouncement, turnedLabel } from "./object-labels";
import type { RotateTurn } from "./rotate-texts";

/**
 * Gira um objeto 90° para um lado, em torno do ponto de referência, que não se move (SPEC-005, FR-090, FR-091). É um
 * passo do histórico por giro, pelo caminho único das alterações. A esquerda é o sentido anti-horário visto de cima.
 */
export const turnObject = (
  store: EditorStoreApi,
  object: FurnitureObject,
  turn: RotateTurn,
): Promise<Moved> =>
  runObjectEdit(
    store,
    object.id,
    { type: "object-rotate", objectId: object.id, turn },
    (name) => turnedLabel(name, turn),
    (name) =>
      rotatedAnnouncement(
        name,
        normalizeRotation(object.rotationDeg + (turn === "left" ? 90 : -90)),
      ),
  );
