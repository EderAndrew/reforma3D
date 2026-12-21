import { openHouse } from "@repo/editor/house";
import { furnishedHouse } from "@repo/furniture/fixtures";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { describe, expect, it } from "vitest";

import { createEditorStore } from "../editor-store";
import { travelHistory } from "../travel-history";

import { dropObject, stepObject, takeObjectToRoom } from "./move-object";

/** Mover é um passo do histórico, só muda a posição do objeto e recusa sem mudar nada (SPEC-005, FR-080, FR-088, FR-072). */
function storeOf() {
  const opened = openHouse(
    JSON.parse(JSON.stringify(referenceHouse.project)),
    undefined,
    furnishedHouse.objects.map(({ object }) => object),
  );
  if (!opened.ok) throw new Error(opened.reason);
  const store = createEditorStore(opened.house);
  const sofa = store.getState().house.objects[0];
  if (!sofa) throw new Error("sem objeto");
  return { store, sofa };
}

describe("stepObject", () => {
  it("anda 10 cm, anuncia, entra no histórico e só muda a posição", async () => {
    const { store, sofa } = storeOf();
    const result = await stepObject(store, sofa.id, "front", 100);
    expect(result).toEqual({
      ok: true,
      announcement: `${sofa.name} movido 10 cm para a frente`,
    });
    const after = store
      .getState()
      .house.objects.find(({ id }) => id === sofa.id);
    expect(after).toMatchObject({
      widthMm: sofa.widthMm,
      rotationDeg: sofa.rotationDeg,
      elevationMm: sofa.elevationMm,
      sizeOrigin: sofa.sizeOrigin,
    });
    expect(after?.position).not.toEqual(sofa.position);
    expect(store.getState().history.past).toHaveLength(1);
  });

  it("dois passos são dois passos do histórico, e desfazer volta um por vez", async () => {
    const { store, sofa } = storeOf();
    await stepObject(store, sofa.id, "front", 100);
    await stepObject(store, sofa.id, "left", 10);
    expect(store.getState().history.past).toHaveLength(2);
    await travelHistory(store, "undo");
    await travelHistory(store, "undo");
    expect(
      store.getState().house.objects.find(({ id }) => id === sofa.id),
    ).toEqual(sofa);
  });

  it("um objeto que não existe mais não muda nada", async () => {
    const { store } = storeOf();
    const before = store.getState().house;
    const result = await stepObject(store, "nenhum", "back", 10);
    expect(result.ok).toBe(false);
    expect(store.getState().house).toBe(before);
    expect(store.getState().history.past).toHaveLength(0);
  });
});

describe("dropObject", () => {
  it("é um passo com a posição absoluta, e a mesma posição não faz nada (EC-23)", async () => {
    const { store, sofa } = storeOf();
    const same = await dropObject(store, sofa.id, sofa.position);
    expect(same).toEqual({ ok: true, announcement: "" });
    expect(store.getState().history.past).toHaveLength(0);

    const moved = await dropObject(store, sofa.id, {
      xMm: sofa.position.xMm + 1000,
      yMm: sofa.position.yMm,
    });
    expect(moved).toEqual({ ok: true, announcement: `${sofa.name} movido` });
    expect(store.getState().history.past).toHaveLength(1);
  });

  it("fora do envelope é recusado, com o texto do domínio, e nada muda (EC-21)", async () => {
    const { store, sofa } = storeOf();
    const result = await dropObject(store, sofa.id, {
      xMm: 1e9,
      yMm: 0,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toMatch(/Nada foi alterado\./);
    expect(store.getState().history.past).toHaveLength(0);
  });
});

describe("takeObjectToRoom", () => {
  it("move só a posição, em um passo", async () => {
    const { store, sofa } = storeOf();
    const roomId = store.getState().house.project.rooms[0]?.id;
    if (!roomId) throw new Error("sem ambiente");
    const result = await takeObjectToRoom(store, sofa.id, roomId, "Cozinha");
    expect(result.ok).toBe(true);
    const after = store
      .getState()
      .house.objects.find(({ id }) => id === sofa.id);
    expect(after).toMatchObject({
      widthMm: sofa.widthMm,
      rotationDeg: sofa.rotationDeg,
    });
    expect(store.getState().history.past).toHaveLength(1);
  });
});
