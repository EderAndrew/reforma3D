import { openHouse, type House } from "@repo/editor/house";
import { atLimit } from "@repo/furniture/fixtures";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { describe, expect, it } from "vitest";

import { createEditorStore } from "../editor-store";
import { elementNamesOf } from "../element-names";

import { insertObject } from "./insert-object";

const houseWith = (objects: House["objects"]): House => {
  const opened = openHouse(
    JSON.parse(JSON.stringify(referenceHouse.project)),
    undefined,
    objects,
  );
  if (!opened.ok) throw new Error(opened.reason);
  return opened.house;
};

const kitchenOf = (house: House): string => {
  const names = elementNamesOf(house.project, house.analysis);
  const found = house.project.rooms.find(
    ({ id }) => names.room(id) === "Cozinha",
  );
  if (!found) throw new Error("sem Cozinha na Casa F");
  return found.id;
};

describe("insertObject", () => {
  it("insere pelo caminho único, seleciona o novo objeto e diz onde ele entrou", async () => {
    const house = houseWith([]);
    const store = createEditorStore(house);
    const names = elementNamesOf(house.project, house.analysis);
    const result = await insertObject(
      store,
      "refrigerator",
      kitchenOf(house),
      names,
    );
    expect(result).toEqual({
      ok: true,
      objectId: "objeto-1",
      announcement: "Geladeira inserido na Cozinha",
    });
    const state = store.getState();
    expect(state.house.objects.map(({ type }) => type)).toEqual([
      "refrigerator",
    ]);
    expect(state.selection).toEqual({ kind: "object", objectId: "objeto-1" });
    // Um só passo, e a casa e a análise são as mesmas (SC-013).
    expect(state.history.past).toHaveLength(1);
    expect(state.house.project).toBe(house.project);
    expect(state.house.analysis).toBe(house.analysis);
  });

  it("duas inserções do mesmo tipo são dois objetos, com nomes distintos (EC-06)", async () => {
    const house = houseWith([]);
    const store = createEditorStore(house);
    const names = elementNamesOf(house.project, house.analysis);
    const room = kitchenOf(house);
    await insertObject(store, "sofa", room, names);
    await insertObject(store, "sofa", room, names);
    const { house: after, history } = store.getState();
    expect(after.objects).toHaveLength(2);
    expect(new Set(after.objects.map(({ name }) => name)).size).toBe(2);
    expect(history.past).toHaveLength(2);
  });

  it("no limite, recusa com o motivo e deixa casa, seleção e histórico como estavam (A-09, FR-154)", async () => {
    const house = houseWith(atLimit.objects.map(({ object }) => object));
    const store = createEditorStore(house);
    const before = store.getState();
    const names = elementNamesOf(house.project, house.analysis);
    const result = await insertObject(store, "sofa", kitchenOf(house), names);
    expect(result).toEqual({
      ok: false,
      message:
        "A casa já tem 200 objetos, o máximo desta versão. Remova um para inserir outro. Nada foi alterado.",
    });
    const after = store.getState();
    expect(after.house).toBe(before.house);
    expect(after.history).toBe(before.history);
    expect(after.selection).toBe(before.selection);
  });

  it("um ambiente que não existe é recusado sem mudar nada", async () => {
    const house = houseWith([]);
    const store = createEditorStore(house);
    const before = store.getState();
    const names = elementNamesOf(house.project, house.analysis);
    const result = await insertObject(store, "sofa", "fantasma", names);
    expect(result.ok).toBe(false);
    expect(store.getState().house).toBe(before.house);
    expect(store.getState().history).toBe(before.history);
  });
});
