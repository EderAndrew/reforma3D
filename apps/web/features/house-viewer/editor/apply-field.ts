/**
 * Aplica o valor digitado em um campo (SPEC-004, FR-045, FR-080, data-model.md § Ciclo de uma alteração). Um só caminho,
 * para o campo e para a janela de escolha: lê os metros, chama `applyEdit`, e só então tira o valor de pendente. Uma
 * recusa não muda nada: o valor continua no campo, com o motivo ligado a ele (FR-056).
 */
import type { ConfirmItem, Edit } from "@repo/editor/edits";
import { parseMeters } from "@repo/editor/length-input";
import type { buildHouseScene } from "@repo/renderer/house-scene";

import { applyEdit, type ApplyResult } from "./apply-edit";
import { confirmSummaryOf, editSummaryOf } from "./edit-summary";
import type { EditorStoreApi } from "./editor-store";
import { elementNamesOf } from "./element-names";
import {
  editOf,
  isNameTarget,
  isObjectTarget,
  nameEditOf,
  refOf,
  type PendingValue,
} from "./pending-value";
import {
  renamedAnnouncement,
  resizedAnnouncement,
  rotatedAnnouncement,
} from "./furniture/object-labels";
import { objectMeasureRefusalText } from "./furniture/size-texts";
import {
  alreadyRotated,
  parseRotation,
  rotationRefusalText,
} from "./furniture/rotate-texts";
import {
  editRejectionMessage,
  NOT_A_NUMBER,
  SCENE_TEXT,
  withNothingChanged,
} from "./rejection-texts";

type SceneBuilder = typeof buildHouseScene;

const NO_CHANGE = "Nada mudou: a medida já é esta.";
const NO_NAME_CHANGE = "Nada mudou: o nome já é este.";
const NAME_CHANGED = "Nome alterado.";

export async function applyField(
  store: EditorStoreApi,
  value: PendingValue,
  announce: (message: string) => void,
  loadBuilder?: () => Promise<SceneBuilder>,
): Promise<boolean> {
  // A pessoa pode digitar enquanto a cena é gerada: o texto novo não é deste pedido, e fica.
  const isSameText = () =>
    (store.getState().pending[value.key]?.text ?? value.text) === value.text;
  const refuse = (message: string): false => {
    if (isSameText()) store.getState().setPending({ ...value, message });
    return false;
  };
  const { target } = value;
  let edit: Edit;
  let valueMm = 0;
  let rotationDeg = 0;
  const objectName = (objectId: string): string =>
    store.getState().house.objects.find(({ id }) => id === objectId)?.name ??
    "Objeto";
  if (isNameTarget(target)) edit = nameEditOf(target, value.text);
  else if (target.type === "object-rotation") {
    const { objectId } = target;
    const parsed = parseRotation(value.text);
    if (!parsed.ok)
      return refuse(
        rotationRefusalText(objectName(objectId), value.text, parsed.reason),
      );
    rotationDeg = parsed.deg;
    edit = { type: "object-rotate", objectId, toDeg: rotationDeg };
  } else {
    const parsed = parseMeters(value.text);
    if (!parsed.ok) return refuse(withNothingChanged(NOT_A_NUMBER));
    valueMm = parsed.valueMm;
    edit = editOf(target, valueMm);
  }

  const result = await applyEdit(store, edit, value.historyLabel, loadBuilder);
  if (!result.ok) {
    if (isObjectTarget(target) && "rejection" in result) {
      const text = objectMeasureRefusalText(result.rejection, {
        name: objectName(target.objectId),
        measure: target.type === "object-size" ? target.field : "elevation",
        valueMm,
      });
      if (text !== null) return refuse(text);
    }
    return refuse(messageOf(result, store));
  }
  if (isSameText()) store.getState().dropPending([value.key]);
  if (target.type === "object-rotation") {
    announce(
      result.unchanged
        ? alreadyRotated(rotationDeg)
        : rotatedAnnouncement(objectName(target.objectId), rotationDeg),
    );
    return true;
  }
  if (result.unchanged) {
    announce(isNameTarget(target) ? NO_NAME_CHANGE : NO_CHANGE);
    return true;
  }
  if (isNameTarget(target)) {
    // Só o nome mudou: não há área, revisão nem cota a avisar.
    announce(
      target.type === "object-name"
        ? renamedAnnouncement(objectName(target.objectId))
        : NAME_CHANGED,
    );
    return true;
  }
  const { house, description } = store.getState();
  if (isObjectTarget(target)) {
    // Objetos não têm revisão nem cotas: só a medida mudou (FR-025).
    announce(
      resizedAnnouncement(
        objectName(target.objectId),
        target.type === "object-size" ? target.field : "elevation",
        valueMm,
      ),
    );
    return true;
  }
  announce(
    editSummaryOf({
      effects: result.effects,
      subject: [refOf(target)],
      house: description,
      names: elementNamesOf(house.project, house.analysis),
    }).join(" "),
  );
  return true;
}

/**
 * O texto de uma recusa, com o motivo e "Nada foi alterado." (FR-056, contracts/ui-editor.md § Motivos de recusa).
 * `heightMm` é a altura pedida em todas as paredes, quando é o caso.
 */
export function messageOf(
  result: Exclude<ApplyResult, { ok: true }>,
  store: EditorStoreApi,
  heightMm: number | null = null,
): string {
  if ("outdated" in result)
    return "A casa mudou enquanto isso. Digite o valor de novo.";
  if ("sceneFailure" in result)
    return withNothingChanged(
      result.sceneFailure === "too-complex"
        ? SCENE_TEXT
        : "Não foi possível desenhar a casa com esta mudança.",
    );
  const { house } = store.getState();
  return editRejectionMessage(
    result.rejection,
    {
      project: house.project,
      names: elementNamesOf(house.project, house.analysis),
    },
    heightMm,
  );
}

const STALE = "O valor mudou desde que foi mostrado. Confira e marque de novo.";

/**
 * "Marcar como revisada": só a situação muda, e o valor mostrado tem de ser o de hoje (FR-071, FR-076, D-13). Devolve o
 * motivo quando não foi possível, e `null` quando foi.
 */
export async function confirmMeasure(
  store: EditorStoreApi,
  item: ConfirmItem,
  label: string,
  announce: (message: string) => void,
): Promise<string | null> {
  const result = await applyEdit(
    store,
    { type: "confirm", items: [item] },
    `revisão: ${label}`,
  );
  if (!result.ok)
    return "outdated" in result ? STALE : rejectionText(result, store);
  announce(confirmSummaryOf(1));
  return null;
}

const rejectionText = (
  result: Exclude<ApplyResult, { ok: true }>,
  store: EditorStoreApi,
): string =>
  "rejection" in result && result.rejection.reason === "stale-list"
    ? STALE
    : messageOf(result, store);
