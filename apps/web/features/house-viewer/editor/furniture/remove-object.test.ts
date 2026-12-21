import { openHouse } from "@repo/editor/house";
import { furnishedHouse } from "@repo/furniture/fixtures";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { describe, expect, it } from "vitest";

import { createEditorStore } from "../editor-store";
import { travelHistory } from "../travel-history";

import { removeObject } from "./remove-object";

/** Remover tira só o objeto, em um passo, e desfazer o devolve idêntico (FR-122, FR-123). */
function storeOf() {
  const opened = openHouse(
    JSON.parse(JSON.stringify(referenceHouse.project)),
    undefined,
    furnishedHouse.objects.map(({ object }) => object),
  );
  if (!opened.ok) throw new Error(opened.reason);
  return createEditorStore(opened.house);
}

describe("removeObject", () => {
  it("tira só o objeto, limpa a seleção, anuncia e entra no histórico", async () => {
    const store = storeOf();
    const before = store.getState().house;
    const sofa = before.objects[0];
    if (!sofa) throw new Error("sem objeto");
    store.getState().select({ kind: "object", objectId: sofa.id });

    const result = await removeObject(store, sofa.id);

    expect(result).toEqual({
      ok: true,
      announcement: "Sofá removido. Use Desfazer para trazer de volta",
    });
    const after = store.getState();
    expect(after.house.objects).toEqual(before.objects.slice(1));
    expect(after.house.project).toBe(before.project);
    expect(after.selection).toBeNull();
    expect(after.history.past).toHaveLength(1);
  });

  it("desfazer devolve a mesma identidade e todas as propriedades", async () => {
    const store = storeOf();
    const sofa = store.getState().house.objects[0];
    if (!sofa) throw new Error("sem objeto");
    await removeObject(store, sofa.id);
    const undone = await travelHistory(store, "undo");
    expect(undone.ok).toBe(true);
    expect(store.getState().house.objects).toContainEqual(sofa);
    expect(store.getState().house.objects).toHaveLength(20);
  });

  it("um objeto que não existe não muda nada", async () => {
    const store = storeOf();
    const house = store.getState().house;
    const result = await removeObject(store, "nao-existe");
    expect(result.ok).toBe(false);
    expect(store.getState().house).toBe(house);
    expect(store.getState().history.past).toHaveLength(0);
  });
});
