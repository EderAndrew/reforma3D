import { applyEdit } from "../apply-edit";
import type { EditorStoreApi } from "../editor-store";
import type { ElementNames } from "../element-names";
import { editRejectionMessage } from "../rejection-texts";

import { duplicatedAnnouncement, duplicatedLabel } from "./object-labels";

const FAILED = "Não foi possível duplicar o objeto. Nada foi alterado.";
const OUTDATED = "A casa mudou enquanto isso. Tente de novo.";

export type Duplicated =
  | {
      readonly ok: true;
      /** O objeto novo, que fica selecionado (FR-120). */
      readonly objectId: string;
      /** "Cópia criada: Cadeira 2". */
      readonly announcement: string;
    }
  /** A casa, a seleção, o histórico e a gravação ficam como estavam. */
  | { readonly ok: false; readonly message: string };

/**
 * Duplica um objeto pelo caminho único das alterações e seleciona a cópia, pelo `object.id` do efeito (SPEC-005, FR-120,
 * FR-121, EC-08, EC-53). A recusa por limite de objetos ou por sair do envelope técnico vem do domínio, que não procura
 * outra posição.
 */
export async function duplicateObject(
  store: EditorStoreApi,
  objectId: string,
  names: ElementNames,
): Promise<Duplicated> {
  const source = store
    .getState()
    .house.objects.find(({ id }) => id === objectId);
  if (!source) return { ok: false, message: FAILED };
  const result = await applyEdit(
    store,
    { type: "object-duplicate", objectId },
    // O nome é o da cópia, já numerado: "duplicar Cadeira 2" (FR-164).
    ({ house, effects }) =>
      duplicatedLabel(
        house.objects.find(({ id }) => id === effects.object?.id)?.name ??
          source.name,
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
  const copyId = result.unchanged ? undefined : result.effects.object?.id;
  const copy = store.getState().house.objects.find(({ id }) => id === copyId);
  if (!copyId || !copy) return { ok: false, message: FAILED };
  store.getState().select({ kind: "object", objectId: copyId });
  return {
    ok: true,
    objectId: copyId,
    announcement: duplicatedAnnouncement(copy.name),
  };
}
