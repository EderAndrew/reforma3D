import { openHouse, type House } from "@repo/editor/house";
import { rectangularRoom } from "@repo/geometry/fixtures/rooms";
import { buildHouseScene } from "@repo/renderer/house-scene";
import { describe, expect, it, vi } from "vitest";

import { applyEdit } from "./apply-edit";
import { createEditorStore } from "./editor-store";
import { geometryChanged } from "./geometry-change";
import { nextStepLabel, travelHistory } from "./travel-history";

/** Desfazer e refazer pela store (FR-083, FR-111, FR-028, EC-43). */

const opened = openHouse(JSON.parse(JSON.stringify(rectangularRoom.project)));
if (!opened.ok) throw new Error(opened.reason);
const house: House = opened.house;
const wall = house.project.walls[0];
if (!wall) throw new Error("sem parede");

const builder = () => Promise.resolve(buildHouseScene);
const height = (valueMm: number) =>
  ({ type: "wall-size", wallId: wall.id, field: "height", valueMm }) as const;

async function edited() {
  const store = createEditorStore(house);
  await applyEdit(store, height(2600), "altura A", builder);
  await applyEdit(store, height(2500), "altura B", builder);
  return store;
}

describe("travelHistory", () => {
  it("sem passos, não há o que desfazer nem refazer", async () => {
    const store = createEditorStore(house);
    const before = store.getState();
    expect(await travelHistory(store, "undo", builder)).toEqual({
      ok: false,
      reason: "no-step",
    });
    expect(await travelHistory(store, "redo", builder)).toEqual({
      ok: false,
      reason: "no-step",
    });
    expect(store.getState()).toBe(before);
  });

  it("desfaz e refaz na ordem, devolvendo o passo e trocando casa, cena e histórico juntos", async () => {
    const store = await edited();
    expect(nextStepLabel(store.getState().history, "undo")).toBe("altura B");
    expect(nextStepLabel(store.getState().history, "redo")).toBeNull();

    expect(await travelHistory(store, "undo", builder)).toEqual({
      ok: true,
      label: "altura B",
    });
    const state = store.getState();
    expect(state.house.project.walls[0]?.height.value).toBe(2600);
    expect(state.description.project).toBe(state.house.project);
    expect(state.sceneVersion).toBe(3);
    expect(state.scene).not.toBeNull();
    expect(nextStepLabel(state.history, "redo")).toBe("altura B");

    await travelHistory(store, "undo", builder);
    expect(store.getState().house.project).toEqual(house.project);

    await travelHistory(store, "redo", builder);
    await travelHistory(store, "redo", builder);
    expect(store.getState().house.project.walls[0]?.height.value).toBe(2500);
  });

  it("a seleção continua depois de desfazer (EC-43)", async () => {
    const store = await edited();
    store.getState().select({ kind: "wall", wallId: wall.id });
    await travelHistory(store, "undo", builder);
    expect(store.getState().selection).toEqual({
      kind: "wall",
      wallId: wall.id,
    });
  });

  it("uma nova alteração depois de desfazer descarta o que havia para refazer", async () => {
    const store = await edited();
    await travelHistory(store, "undo", builder);
    await applyEdit(store, height(2400), "altura C", builder);
    expect(store.getState().history.future).toEqual([]);
    expect(await travelHistory(store, "redo", builder)).toMatchObject({
      reason: "no-step",
    });
  });

  it("desfazer uma confirmação não gera a cena de novo, e a confirmação volta junto (EC-59)", async () => {
    const store = await edited();
    const confirmed = await applyEdit(
      store,
      {
        type: "confirm",
        items: [
          {
            ref: { entity: "wall", id: wall.id, field: "height" },
            shown: 2500,
          },
        ],
      },
      "revisão",
      builder,
    );
    expect(confirmed).toMatchObject({ ok: true, unchanged: false });
    const version = store.getState().sceneVersion;
    const load = vi.fn(builder);

    await travelHistory(store, "undo", load);
    expect(load).not.toHaveBeenCalled();
    expect(store.getState().sceneVersion).toBe(version);
    expect(store.getState().house.project.walls[0]?.height.status).toBe(
      "unconfirmed",
    );

    await travelHistory(store, "redo", load);
    expect(store.getState().house.project.walls[0]?.height.status).toBe(
      "confirmed",
    );
    expect(load).not.toHaveBeenCalled();
  });

  it("falha na cena deixa tudo como estava", async () => {
    const store = await edited();
    const before = store.getState();
    const failing = () =>
      Promise.reject<typeof buildHouseScene>(new Error("sem cena"));
    expect(await travelHistory(store, "undo", failing)).toEqual({
      ok: false,
      reason: "scene-failed",
    });
    expect(store.getState()).toBe(before);
  });

  it("a casa mudou durante a geração: nada é desfeito", async () => {
    const store = await edited();
    const racing = async () => {
      await applyEdit(store, height(2300), "altura C", builder);
      return buildHouseScene;
    };
    expect(await travelHistory(store, "undo", racing)).toEqual({
      ok: false,
      reason: "outdated",
    });
    expect(store.getState().history.past).toHaveLength(3);
  });
});

describe("geometryChanged", () => {
  it("só a geometria conta", () => {
    const { project } = house;
    const renamed = { ...project, name: "Outro nome" };
    expect(geometryChanged(project, renamed)).toBe(false);
    const taller = {
      ...project,
      walls: project.walls.map((item, index) =>
        index === 0
          ? { ...item, height: { ...item.height, value: 1234 } }
          : item,
      ),
    };
    expect(geometryChanged(project, taller)).toBe(true);
  });
});
