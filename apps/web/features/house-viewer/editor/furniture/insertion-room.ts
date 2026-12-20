import type { House } from "@repo/editor/house";
import { referenceRoomOf } from "@repo/editor/objects";

import type { Selection } from "../editor-store";

/**
 * Em que ambiente o objeto novo entra (SPEC-005, FR-051, P-05, EC-03, EC-04). A ordem é: o que a pessoa escolheu em
 * "Trocar ambiente", o ambiente selecionado, o do objeto selecionado, o da visão interna e, sem nenhum, a escolha.
 * Só um ambiente com medidas recebe objetos.
 */
export interface RoomOption {
  readonly roomId: string;
  readonly name: string;
}

export type InsertionRoom =
  | { readonly kind: "room"; readonly room: RoomOption }
  | { readonly kind: "choose" }
  /** A casa não tem nenhum ambiente com medidas. */
  | { readonly kind: "none" };

/** Os ambientes com medidas, na ordem do projeto. */
export function roomOptionsOf(
  house: House,
  roomName: (roomId: string) => string,
): readonly RoomOption[] {
  const measured = new Set(
    house.analysis.rooms.flatMap((room) => (room.available ? [room.id] : [])),
  );
  return house.project.rooms
    .filter(({ id }) => measured.has(id))
    .map(({ id }) => ({ roomId: id, name: roomName(id) }));
}

export function insertionRoomOf({
  house,
  options,
  selection,
  viewedRoomId,
  chosenRoomId,
}: {
  house: House;
  /** `roomOptionsOf` desta casa. */
  options: readonly RoomOption[];
  selection: Selection | null;
  /** O ambiente da visão interna, ou `null` nos outros modos. */
  viewedRoomId: string | null;
  /** O que a pessoa escolheu na tela do catálogo, ou `null`. */
  chosenRoomId: string | null;
}): InsertionRoom {
  if (options.length === 0) return { kind: "none" };
  const found = (roomId: string | null): InsertionRoom | null => {
    const room = options.find((option) => option.roomId === roomId);
    return room ? { kind: "room", room } : null;
  };
  const selected =
    selection?.kind === "room"
      ? selection.roomId
      : selection?.kind === "object"
        ? roomOfObject(house, selection.objectId)
        : null;
  return (
    found(chosenRoomId) ??
    found(selected) ??
    found(viewedRoomId) ?? { kind: "choose" }
  );
}

/** O ambiente que contém o objeto, ou `null` fora dos ambientes ou se o objeto não existe mais. */
function roomOfObject(house: House, objectId: string): string | null {
  const object = house.objects.find(({ id }) => id === objectId);
  return object
    ? referenceRoomOf(house, {
        x: object.position.xMm,
        y: object.position.yMm,
      })
    : null;
}
