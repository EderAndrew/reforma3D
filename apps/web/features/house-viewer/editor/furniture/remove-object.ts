import { applyEdit } from "../apply-edit";
import type { EditorStoreApi } from "../editor-store";

import { removedAnnouncement, removedLabel } from "./object-labels";

const FAILED = "Não foi possível remover o objeto. Nada foi alterado.";
const OUTDATED = "A casa mudou enquanto isso. Tente de novo.";

export type Removed =
  | {
      readonly ok: true;
      /** "Sofá removido. Use Desfazer para trazer de volta" (FR-122). */
      readonly announcement: string;
    }
  | { readonly ok: false; readonly message: string };

/**
 * Remove um objeto pelo caminho único das alterações, sem confirmação, e limpa a seleção (SPEC-005, FR-122, FR-123).
 * Desfazer devolve a mesma identidade e as mesmas propriedades.
 */
export async function removeObject(
  store: EditorStoreApi,
  objectId: string,
): Promise<Removed> {
  const object = store
    .getState()
    .house.objects.find(({ id }) => id === objectId);
  if (!object) return { ok: false, message: FAILED };
  const result = await applyEdit(
    store,
    { type: "object-remove", objectId },
    removedLabel(object.name),
  );
  if (!result.ok)
    return {
      ok: false,
      message: "outdated" in result ? OUTDATED : FAILED,
    };
  const { selection } = store.getState();
  if (selection?.kind === "object" && selection.objectId === objectId)
    store.getState().select(null);
  return {
    ok: true,
    announcement: removedAnnouncement(object.name),
  };
}
