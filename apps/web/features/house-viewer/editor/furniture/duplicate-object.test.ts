import { openHouse } from "@repo/editor/house";
import type { FurnitureObject } from "@repo/furniture/object";
import { atLimit, furnishedHouse } from "@repo/furniture/fixtures";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { describe, expect, it } from "vitest";

import { createEditorStore } from "../editor-store";
import { elementNamesOf } from "../element-names";
import { travelHistory } from "../travel-history";

import { duplicateObject } from "./duplicate-object";

/** Duplicar cria uma cópia independente, à direita e a 10 cm, em um passo, e a deixa selecionada (FR-120, FR-121). */
function storeOf(objects: readonly FurnitureObject[]) {
  const opened = openHouse(
    JSON.parse(JSON.stringify(referenceHouse.project)),
    undefined,
    objects,
  );
  if (!opened.ok) throw new Error(opened.reason);
  const store = createEditorStore(opened.house);
  const { house } = store.getState();
  return { store, names: elementNamesOf(house.project, house.analysis) };
}

const furnished = furnishedHouse.objects.map(({ object }) => object);

describe("duplicateObject", () => {
  it("cria a cópia à direita do sofá em 0°, com 10 cm, nome numerado, selecionada e em um passo", async () => {
    const { store, names } = storeOf(furnished);
    const before = store.getState().house;
    const sofa = before.objects.find(({ name }) => name === "Sofá");
    if (!sofa) throw new Error("sem sofá");
    store.getState().select({ kind: "object", objectId: sofa.id });

    const result = await duplicateObject(store, sofa.id, names);

    expect(result).toMatchObject({
      ok: true,
      announcement: "Cópia criada: Sofá 2",
    });
    const state = store.getState();
    expect(state.house.objects).toHaveLength(before.objects.length + 1);
    const copy = state.house.objects.find(({ name }) => name === "Sofá 2");
    if (!copy) throw new Error("sem cópia");
    expect(result.ok && result.objectId).toBe(copy.id);
    expect(copy.id).not.toBe(sofa.id);
    expect(copy.position).toEqual({
      xMm: sofa.position.xMm + sofa.widthMm + 100,
      yMm: sofa.position.yMm,
    });
    expect({ ...copy, id: "", name: "", position: sofa.position }).toEqual({
      ...sofa,
      id: "",
      name: "",
    });
    expect(state.selection).toEqual({ kind: "object", objectId: copy.id });
    expect(state.house.project).toBe(before.project);
    expect(state.history.past).toHaveLength(1);
    expect(state.history.past[0]?.label).toBe("duplicar Sofá 2");
  });

  it("a 90° a cópia vai para a direita do objeto, e não da tela", async () => {
    const { store, names } = storeOf(
      furnished.map((object, index) =>
        index === 0 ? { ...object, rotationDeg: 90 } : object,
      ),
    );
    const sofa = store
      .getState()
      .house.objects.find(({ rotationDeg }) => rotationDeg === 90);
    if (!sofa) throw new Error("sem sofá girado");
    const result = await duplicateObject(store, sofa.id, names);
    if (!result.ok) throw new Error(result.message);
    const copy = store
      .getState()
      .house.objects.find(({ id }) => id === result.objectId);
    // A 90°, a direita do objeto é +y (P-28): L + 10 cm nesse eixo, e nada no outro.
    expect(copy?.position).toEqual({
      xMm: sofa.position.xMm,
      yMm: sofa.position.yMm + sofa.widthMm + 100,
    });
  });

  it("a cópia e o original são independentes, e desfazer tira só a cópia", async () => {
    const { store, names } = storeOf(furnished);
    const sofa = store.getState().house.objects[0];
    if (!sofa) throw new Error("sem objeto");
    const before = store.getState().house;
    await duplicateObject(store, sofa.id, names);
    expect(
      store.getState().house.objects.find(({ id }) => id === sofa.id),
    ).toBe(sofa);
    await travelHistory(store, "undo");
    expect(store.getState().house.objects).toEqual(before.objects);
  });

  it("recusa no limite de objetos, sem mudar nada (EC-08)", async () => {
    const { store, names } = storeOf(
      atLimit.objects.map(({ object }) => object),
    );
    const first = store.getState().house.objects[0];
    if (!first) throw new Error("sem objeto");
    const house = store.getState().house;
    const result = await duplicateObject(store, first.id, names);
    expect(result.ok).toBe(false);
    expect(store.getState().house).toBe(house);
    expect(store.getState().history.past).toHaveLength(0);
    expect(store.getState().selection).toBeNull();
  });

  it("recusa a cópia que sairia do envelope técnico, sem procurar outra posição (EC-53)", async () => {
    const sofa = furnished[0];
    if (!sofa) throw new Error("sem objeto");
    const { store, names } = storeOf([
      { ...sofa, position: { xMm: 99_000, yMm: 0 }, rotationDeg: 0 },
    ]);
    const house = store.getState().house;
    const result = await duplicateObject(store, sofa.id, names);
    expect(result.ok).toBe(false);
    expect(store.getState().house).toBe(house);
    expect(store.getState().history.past).toHaveLength(0);
  });

  it("um objeto que não existe não muda nada", async () => {
    const { store, names } = storeOf(furnished);
    const house = store.getState().house;
    expect((await duplicateObject(store, "nao-existe", names)).ok).toBe(false);
    expect(store.getState().house).toBe(house);
  });
});
