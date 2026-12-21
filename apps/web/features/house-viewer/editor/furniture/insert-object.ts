import { typeOf, type FurnitureTypeId } from "@repo/furniture/catalog";

import { applyEdit } from "../apply-edit";
import type { EditorStoreApi } from "../editor-store";
import type { ElementNames } from "../element-names";
import { editRejectionMessage } from "../rejection-texts";

import { insertedAnnouncement, insertedLabel } from "./object-labels";

const FAILED = "Não foi possível inserir o objeto. Nada foi alterado.";
const OUTDATED = "A casa mudou enquanto isso. Tente de novo.";

export type Inserted =
  | {
      readonly ok: true;
      readonly objectId: string;
      /** "Sofá inserido na Sala de estar" (FR-052). */
      readonly announcement: string;
    }
  /** A casa, a seleção, o histórico e a gravação ficam como estavam (A-09). */
  | { readonly ok: false; readonly message: string };

/**
 * Insere um objeto pelo caminho único das alterações e o deixa selecionado (SPEC-005, FR-050, FR-052, FR-054, A-09). O
 * texto de uma recusa vem do código do domínio: a tela não repete a regra.
 */
export async function insertObject(
  store: EditorStoreApi,
  type: FurnitureTypeId,
  roomId: string,
  names: ElementNames,
): Promise<Inserted> {
  const { name } = typeOf(type);
  const result = await applyEdit(
    store,
    { type: "object-insert", objectType: type, roomId },
    // O nome é o do objeto novo, com o número quando já há outro igual: "inserir Sofá 2" (FR-164).
    ({ house, effects }) =>
      insertedLabel(
        house.objects.find(({ id }) => id === effects.object?.id)?.name ?? name,
      ),
  );
  if (!result.ok) {
    if ("rejection" in result)
      return {
        ok: false,
        message: editRejectionMessage(result.rejection, {
          project: store.getState().house.project,
          names,
        }),
      };
    return { ok: false, message: "outdated" in result ? OUTDATED : FAILED };
  }
  const objectId = result.unchanged ? undefined : result.effects.object?.id;
  if (!objectId) return { ok: false, message: FAILED };
  store.getState().select({ kind: "object", objectId });
  return {
    ok: true,
    objectId,
    announcement: insertedAnnouncement(name, names.room(roomId)),
  };
}
