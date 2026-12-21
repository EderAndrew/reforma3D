/**
 * Os textos e as teclas de mover um objeto (SPEC-005, FR-080, FR-088, P-09, P-28, contracts/ui-furniture.md § Mover e
 * § Teclado). Funções puras. As direções são as de quem olha o objeto de frente, e não dependem da câmera.
 */
import type { ObjectEdit } from "@repo/editor/edits";
import { typeOf } from "@repo/furniture/catalog";
import type { FurnitureObject } from "@repo/furniture/object";

type MoveEdit = Extract<ObjectEdit, { type: "object-move"; step: unknown }>;
export type MoveDirection = MoveEdit["step"]["direction"];
export type MoveDistance = MoveEdit["step"]["distanceMm"];

export const DIRECTIONS: readonly MoveDirection[] = [
  "front",
  "back",
  "left",
  "right",
];

/** O texto do botão e do aviso. */
export const DIRECTION_TEXTS: Readonly<Record<MoveDirection, string>> = {
  front: "para a frente",
  back: "para trás",
  left: "para a esquerda",
  right: "para a direita",
};

export const STEP_TEXTS: Readonly<Record<MoveDistance, string>> = {
  100: "10 cm",
  10: "1 cm",
};

/** "As direções são as de quem olha o objeto de frente. Frente: assento." */
export const directionsNote = (object: FurnitureObject): string =>
  `As direções são as de quem olha o objeto de frente. Frente: ${typeOf(object.type).frontLabel}.`;

/** O aviso depois de mover: "Sofá movido 10 cm para a frente". */
export const moveAnnouncement = (
  name: string,
  distance: MoveDistance,
  direction: MoveDirection,
): string =>
  `${name} movido ${STEP_TEXTS[distance]} ${DIRECTION_TEXTS[direction]}`;

/** O rótulo do passo no histórico: "Mover Sofá 10 cm para a frente". */
export const moveHistoryLabel = (
  name: string,
  distance: MoveDistance,
  direction: MoveDirection,
): string =>
  `mover ${name} ${STEP_TEXTS[distance]} ${DIRECTION_TEXTS[direction]}`;

export const takenToRoomAnnouncement = (
  name: string,
  roomName: string,
): string => `${name} levado para ${roomName}`;

/** "Sofá movido" depois de um arraste. */
export const draggedAnnouncement = (name: string): string => `${name} movido`;

const ARROWS: Readonly<Record<string, MoveDirection>> = {
  ArrowUp: "front",
  ArrowDown: "back",
  ArrowLeft: "left",
  ArrowRight: "right",
};

/**
 * O movimento que uma tecla pede, com o foco dentro do grupo "Mover". Shift dá o passo fino. Qualquer outra tecla, ou
 * uma seta com Ctrl, Alt ou Meta, não é do grupo: `null`.
 */
export function moveOfKey(
  event: {
    key: string;
    shiftKey: boolean;
    ctrlKey: boolean;
    altKey: boolean;
    metaKey: boolean;
  },
  step: MoveDistance,
): { direction: MoveDirection; distanceMm: MoveDistance } | null {
  const direction = ARROWS[event.key];
  if (!direction || event.ctrlKey || event.altKey || event.metaKey) return null;
  return { direction, distanceMm: event.shiftKey ? 10 : step };
}
