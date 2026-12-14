import { openHouse, type House } from "@repo/editor/house";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { rectangularRoom } from "@repo/geometry/fixtures/rooms";
import { describe, expect, it } from "vitest";

import { createEditorStore } from "./editor-store";

/** A store só guarda e troca estado (SPEC-004, FR-120, FR-121). As regras são de `@repo/editor`. */

const houseOf = (project: unknown): House => {
  const opened = openHouse(JSON.parse(JSON.stringify(project)));
  if (!opened.ok) throw new Error(opened.reason);
  return opened.house;
};

const F = houseOf(referenceHouse.project);
const A = houseOf(rectangularRoom.project);

describe("createEditorStore", () => {
  it("abre a casa: descrição, origem, histórico, sem seleção e com a visualização inicial", () => {
    const state = createEditorStore(F).getState();
    expect(state.house).toBe(F);
    expect(state.description.project).toBe(F.project);
    expect(state.openedCount).toBe(1);
    expect(state.scene).toBeNull();
    expect(state.selection).toBeNull();
    expect(state.history.present).toBe(F);
    expect(state.history.past).toEqual([]);
    expect(state.view.mode).toBe("overview");
  });

  it("confirma de uma vez: casa, descrição e histórico, e reaproveita a cena sem outra", () => {
    const store = createEditorStore(F);
    store.getState().select({ kind: "wall", wallId: "x" });
    store.getState().commit({ house: A, label: "Altura", scene: null });
    const state = store.getState();
    expect(state.house).toBe(A);
    expect(state.description.project).toBe(A.project);
    expect(state.history.present).toBe(A);
    expect(state.history.past).toHaveLength(1);
    expect(state.history.past[0]?.label).toBe("Altura");
    expect(state.sceneVersion).toBe(0);
    expect(state.openedCount).toBe(1);
    // A seleção sobrevive a toda alteração.
    expect(state.selection).toEqual({ kind: "wall", wallId: "x" });
  });

  it("abrir outra casa recomeça histórico, seleção e visualização, e muda a casa aberta", () => {
    const store = createEditorStore(F);
    store.getState().select({ kind: "room", roomId: "r" });
    store.getState().dispatchView({ type: "mode", mode: "top" });
    store.getState().openHouse(A);
    const state = store.getState();
    expect(state.openedCount).toBe(2);
    expect(state.selection).toBeNull();
    expect(state.view.mode).toBe("overview");
    expect(state.history.past).toEqual([]);
    expect(state.house).toBe(A);
  });

  it("uma escolha de visualização que não pode ser atendida mantém o mesmo estado", () => {
    const store = createEditorStore(F);
    const before = store.getState().view;
    store.getState().dispatchView({ type: "room", roomId: "nao-existe" });
    expect(store.getState().view).toBe(before);
  });
});
