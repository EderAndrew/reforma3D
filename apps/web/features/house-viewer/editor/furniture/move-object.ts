import { applyEdit } from "../apply-edit";
import type { EditorStoreApi } from "../editor-store";
import { editRejectionMessage } from "../rejection-texts";
import { elementNamesOf } from "../element-names";

import {
  draggedAnnouncement,
  draggedLabel,
  movedStepAnnouncement,
  movedStepLabel,
  takenToRoomAnnouncement,
  takenToRoomLabel,
} from "./object-labels";
import type { MoveDirection, MoveDistance } from "./move-texts";

const FAILED = "Não foi possível mudar o objeto. Nada foi alterado.";
const OUTDATED = "A casa mudou enquanto isso. Tente de novo.";

export type Moved =
  | {
      readonly ok: true;
      /** "Sofá movido 10 cm para a frente". Vazio quando nada mudou. */
      readonly announcement: string;
    }
  /** A casa, o histórico e a gravação ficam como estavam (FR-072). */
  | { readonly ok: false; readonly message: string };

/** Aplica uma alteração de objeto como um passo do histórico, com o texto de recusa do domínio (FR-072). */
export async function runObjectEdit(
  store: EditorStoreApi,
  objectId: string,
  edit: Parameters<typeof applyEdit>[1],
  label: (name: string) => string,
  announcement: (name: string) => string,
): Promise<Moved> {
  const object = store
    .getState()
    .house.objects.find(({ id }) => id === objectId);
  if (!object) return { ok: false, message: FAILED };
  const result = await applyEdit(store, edit, label(object.name));
  if (!result.ok) {
    if ("rejection" in result) {
      const { house } = store.getState();
      return {
        ok: false,
        message: editRejectionMessage(result.rejection, {
          project: house.project,
          names: elementNamesOf(house.project, house.analysis, house.objects),
        }),
      };
    }
    return { ok: false, message: "outdated" in result ? OUTDATED : FAILED };
  }
  return {
    ok: true,
    announcement: result.unchanged ? "" : announcement(object.name),
  };
}

/**
 * Move um objeto um passo, para a direção dele, pelo caminho único das alterações: um passo do histórico por movimento,
 * sem agrupar (SPEC-005, FR-080, R-11). Passar do envelope é recusado com o texto do domínio, e nada muda (FR-072).
 */
export const stepObject = (
  store: EditorStoreApi,
  objectId: string,
  direction: MoveDirection,
  distanceMm: MoveDistance,
): Promise<Moved> =>
  runObjectEdit(
    store,
    objectId,
    {
      type: "object-move",
      objectId,
      step: { direction, distanceMm },
    },
    (name) => movedStepLabel(name, distanceMm, direction),
    (name) => movedStepAnnouncement(name, distanceMm, direction),
  );

/** "Levar para o ambiente…": só a posição no chão muda, e é um passo (FR-088). */
export const takeObjectToRoom = (
  store: EditorStoreApi,
  objectId: string,
  roomId: string,
  roomName: string,
): Promise<Moved> =>
  runObjectEdit(
    store,
    objectId,
    { type: "object-to-room", objectId, roomId },
    (name) => takenToRoomLabel(name, roomName),
    (name) => takenToRoomAnnouncement(name, roomName),
  );

/** Soltar um arraste: uma só alteração, com a posição absoluta (FR-082). */
export const dropObject = (
  store: EditorStoreApi,
  objectId: string,
  to: { xMm: number; yMm: number },
): Promise<Moved> =>
  runObjectEdit(
    store,
    objectId,
    { type: "object-move", objectId, to },
    draggedLabel,
    draggedAnnouncement,
  );
