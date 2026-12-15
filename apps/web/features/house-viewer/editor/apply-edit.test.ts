import { proposeEdit } from "@repo/editor/edits";
import { openHouse, type House } from "@repo/editor/house";
import { rectangularRoom } from "@repo/geometry/fixtures/rooms";
import { buildHouseScene } from "@repo/renderer/house-scene";
import { describe, expect, it, vi } from "vitest";

import { viewpointsOf } from "../view-state";

import { applyEdit } from "./apply-edit";
import { createEditorStore } from "./editor-store";

/** O caminho único de confirmação (FR-080, FR-083, FR-085, EC-31). */

const opened = openHouse(JSON.parse(JSON.stringify(rectangularRoom.project)));
if (!opened.ok) throw new Error(opened.reason);
const house: House = opened.house;
const wall = house.project.walls[0];
if (!wall) throw new Error("sem parede");

const heightEdit = (valueMm: number) =>
  ({ type: "wall-size", wallId: wall.id, field: "height", valueMm }) as const;

const builder = () => Promise.resolve(buildHouseScene);

describe("applyEdit", () => {
  it("confirma uma alteração geométrica: cena nova, casa e histórico trocados juntos", async () => {
    const store = createEditorStore(house);
    const result = await applyEdit(store, heightEdit(2600), "Altura", builder);
    expect(result).toMatchObject({ ok: true, unchanged: false });
    const state = store.getState();
    expect(state.house).not.toBe(house);
    expect(state.scene).not.toBeNull();
    expect(state.sceneVersion).toBe(1);
    expect(state.scene?.origin).toEqual(state.origin);
    expect(state.history.past).toHaveLength(1);
    expect(state.description.project).toBe(state.house.project);
  });

  it("valor igual não muda nada e não gera cena", async () => {
    const store = createEditorStore(house);
    const load = vi.fn(builder);
    const result = await applyEdit(
      store,
      heightEdit(wall.height.value),
      "x",
      load,
    );
    expect(result).toEqual({ ok: true, unchanged: true });
    expect(load).not.toHaveBeenCalled();
    expect(store.getState().history.past).toEqual([]);
    expect(store.getState().house).toBe(house);
  });

  it("recusa de proposeEdit devolve o motivo e deixa a store como estava", async () => {
    const store = createEditorStore(house);
    const before = store.getState();
    const result = await applyEdit(store, heightEdit(Number.NaN), "x", builder);
    expect(result).toMatchObject({
      ok: false,
      rejection: { reason: "invalid-value" },
    });
    expect(store.getState()).toBe(before);
  });

  it("falha na cena rejeita tudo", async () => {
    const store = createEditorStore(house);
    const before = store.getState();
    const failing = () =>
      Promise.resolve(
        (() =>
          ({
            ok: false,
            reason: "too-complex",
          }) as const) as typeof buildHouseScene,
      );
    expect(await applyEdit(store, heightEdit(2600), "x", failing)).toEqual({
      ok: false,
      sceneFailure: "too-complex",
    });
    const throwing = () => Promise.reject(new Error("falha"));
    expect(await applyEdit(store, heightEdit(2600), "x", throwing)).toEqual({
      ok: false,
      sceneFailure: "generation-failed",
    });
    expect(store.getState()).toBe(before);
  });

  it("os pontos de observação seguem a origem da cena, que não muda com a casa", async () => {
    const store = createEditorStore(house);
    const { origin, viewpoints } = store.getState();
    const thicker = {
      type: "wall-size",
      wallId: wall.id,
      field: "thickness",
      valueMm: wall.thickness.value + 100,
    } as const;
    await applyEdit(store, thicker, "Espessura", builder);
    const state = store.getState();
    expect(state.origin).toBe(origin);
    expect(state.viewpoints).not.toBe(viewpoints);
    expect(state.viewpoints).toEqual(viewpointsOf(state.house, origin));
    // Com a espessura, o centro dos limites anda: a origem recalculada daria outros pontos.
    expect(state.viewpoints).not.toEqual(viewpointsOf(state.house));
  });

  it("não vale se a casa mudou enquanto a cena era gerada", async () => {
    const store = createEditorStore(house);
    const reopened = openHouse(house.project);
    if (!reopened.ok) throw new Error(reopened.reason);
    const pending = applyEdit(store, heightEdit(2600), "x", builder);
    store.getState().openHouse(reopened.house);
    const before = store.getState();
    expect(await pending).toEqual({ ok: false, outdated: true });
    expect(store.getState()).toBe(before);
  });

  it("usa o resultado da prévia da mesma casa, sem calcular de novo (EC-80)", async () => {
    const store = createEditorStore(house);
    const edit = heightEdit(2600);
    const result = proposeEdit(house, edit);
    const done = await applyEdit(store, edit, "Altura", builder, {
      from: house,
      result,
    });
    expect(done).toMatchObject({ ok: true, unchanged: false });
    expect(store.getState().house).toBe(
      result.ok && !result.unchanged ? result.house : null,
    );
  });

  it("o resultado da prévia de outra casa é ignorado", async () => {
    const store = createEditorStore(house);
    const other = proposeEdit(house, heightEdit(2500));
    const done = await applyEdit(store, heightEdit(2600), "Altura", builder, {
      from: { ...house },
      result: other,
    });
    expect(done).toMatchObject({ ok: true, unchanged: false });
    const applied = store
      .getState()
      .house.project.walls.find(({ id }) => id === wall.id);
    expect(applied?.height.value).toBe(2600);
  });
});
