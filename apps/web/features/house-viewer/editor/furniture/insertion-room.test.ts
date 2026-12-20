import { openHouse, type House } from "@repo/editor/house";
import { furnishedHouse } from "@repo/furniture/fixtures";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { describe, expect, it } from "vitest";

import { elementNamesOf } from "../element-names";

import { insertionRoomOf, roomOptionsOf } from "./insertion-room";

/** A Casa F tem cinco ambientes com medidas (SPEC-005, P-05, EC-03, EC-04). */
const opened = openHouse(
  JSON.parse(JSON.stringify(referenceHouse.project)),
  undefined,
  furnishedHouse.objects.map(({ object }) => object),
);
if (!opened.ok) throw new Error(opened.reason);
const HOUSE: House = opened.house;
const names = elementNamesOf(HOUSE.project, HOUSE.analysis);
const OPTIONS = roomOptionsOf(HOUSE, names.room);
const none = {
  selection: null,
  viewedRoomId: null,
  chosenRoomId: null,
} as const;
const roomId = (name: string): string => {
  const found = OPTIONS.find((option) => option.name === name);
  if (!found) throw new Error(`sem ambiente ${name}`);
  return found.roomId;
};

describe("ambiente da inserção", () => {
  it("lista os ambientes com medidas pelo nome que a tela mostra", () => {
    expect(OPTIONS.map(({ name }) => name).toSorted()).toEqual([
      "Banheiro",
      "Cozinha",
      "Lavanderia",
      "Quarto",
      "Sala de estar",
    ]);
  });

  it("sem selecionado, sem objeto e sem visão interna, pede a escolha", () => {
    expect(
      insertionRoomOf({ house: HOUSE, options: OPTIONS, ...none }),
    ).toEqual({ kind: "choose" });
  });

  it("usa o ambiente selecionado", () => {
    const kitchen = roomId("Cozinha");
    expect(
      insertionRoomOf({
        house: HOUSE,
        options: OPTIONS,
        ...none,
        selection: { kind: "room", roomId: kitchen },
      }),
    ).toEqual({ kind: "room", room: { roomId: kitchen, name: "Cozinha" } });
  });

  it("do objeto selecionado, usa o ambiente que o contém", () => {
    const fridge = furnishedHouse.objects.find(
      ({ object }) => object.type === "refrigerator",
    );
    if (!fridge) throw new Error("sem geladeira na Casa F mobiliada");
    const result = insertionRoomOf({
      house: HOUSE,
      options: OPTIONS,
      ...none,
      selection: { kind: "object", objectId: fridge.object.id },
    });
    expect(result).toMatchObject({ kind: "room" });
  });

  it("o selecionado vale mais que a visão interna, e esta mais que nada", () => {
    const living = roomId("Sala de estar");
    const kitchen = roomId("Cozinha");
    expect(
      insertionRoomOf({
        house: HOUSE,
        options: OPTIONS,
        ...none,
        viewedRoomId: living,
      }),
    ).toMatchObject({ room: { roomId: living } });
    expect(
      insertionRoomOf({
        house: HOUSE,
        options: OPTIONS,
        selection: { kind: "room", roomId: kitchen },
        viewedRoomId: living,
        chosenRoomId: null,
      }),
    ).toMatchObject({ room: { roomId: kitchen } });
  });

  it("a escolha da pessoa vale mais que todo o resto", () => {
    const living = roomId("Sala de estar");
    const bath = roomId("Banheiro");
    expect(
      insertionRoomOf({
        house: HOUSE,
        options: OPTIONS,
        selection: { kind: "room", roomId: living },
        viewedRoomId: living,
        chosenRoomId: bath,
      }),
    ).toMatchObject({ room: { roomId: bath } });
  });

  it("ignora o que não tem medidas ou não existe, e uma parede selecionada", () => {
    expect(
      insertionRoomOf({
        house: HOUSE,
        options: OPTIONS,
        selection: { kind: "wall", wallId: "qualquer" },
        viewedRoomId: "fantasma",
        chosenRoomId: "outro-fantasma",
      }),
    ).toEqual({ kind: "choose" });
    expect(
      insertionRoomOf({
        house: HOUSE,
        options: OPTIONS,
        ...none,
        selection: { kind: "object", objectId: "ausente" },
      }),
    ).toEqual({ kind: "choose" });
  });

  it("casa sem ambiente com medidas não tem onde inserir", () => {
    expect(insertionRoomOf({ house: HOUSE, options: [], ...none })).toEqual({
      kind: "none",
    });
  });
});
