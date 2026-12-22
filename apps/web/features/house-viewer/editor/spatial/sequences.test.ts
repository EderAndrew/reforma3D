import { openHouse } from "@repo/editor/house";
import { furnishedHouse } from "@repo/furniture/fixtures";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { buildHouseScene } from "@repo/renderer/house-scene";
import {
  analyzeSpace,
  sameSpatialInput,
} from "@repo/spatial-validation/analyze";
import { describe, expect, it } from "vitest";

import { applyEdit } from "../apply-edit";
import { createEditorStore, type EditorStoreApi } from "../editor-store";
import { travelHistory } from "../travel-history";

import {
  analysisOf,
  needsAnalysis,
  situationOf,
  type Checked,
  type SpatialCheck,
} from "./check-state";

/**
 * Sequências geradas, com semente: depois de cada operação, desfazer e refazer, o relatório que a tela mostraria é o de
 * uma análise nova do estado atual (SPEC-006, SC-011, FR-124).
 */
const check: SpatialCheck = { analyzeSpace, sameSpatialInput };
const builder = () => Promise.resolve(buildHouseScene);

/** mulberry32: a mesma semente dá a mesma sequência. */
function randomOf(seed: number) {
  let state = seed;
  return (below: number) => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (((t ^ (t >>> 14)) >>> 0) % 1_000_000) % below;
  };
}

function storeOf() {
  const opened = openHouse(
    JSON.parse(JSON.stringify(referenceHouse.project)),
    undefined,
    furnishedHouse.objects.map(({ object }) => object),
  );
  if (!opened.ok) throw new Error(opened.reason);
  return createEditorStore(opened.house);
}

type Random = ReturnType<typeof randomOf>;
const pick = <T>(random: Random, items: readonly T[]): T => {
  const item = items[random(items.length)];
  if (item === undefined) throw new Error("lista vazia");
  return item;
};

/** Uma operação qualquer. Uma recusa não muda nada, e também precisa continuar certa. */
async function operate(store: EditorStoreApi, random: Random) {
  const { house } = store.getState();
  const kind = random(10);
  const edit = (change: Parameters<typeof applyEdit>[1]) =>
    applyEdit(store, change, "passo", builder);
  if (kind === 0) return travelHistory(store, "undo", builder);
  if (kind === 1) return travelHistory(store, "redo", builder);
  if (kind === 2)
    return edit({
      type: "wall-size",
      wallId: pick(random, house.project.walls).id,
      field: "height",
      valueMm: 2400 + random(5) * 100,
    });
  if (house.objects.length === 0 || kind === 3)
    return edit({
      type: "object-insert",
      objectType: pick(random, ["sofa", "cabinet", "rug"] as const),
      roomId: pick(random, house.project.rooms).id,
    });
  const object = pick(random, house.objects);
  const objectId = object.id;
  if (kind === 4) return edit({ type: "object-duplicate", objectId });
  if (kind === 5) return edit({ type: "object-remove", objectId });
  if (kind === 6)
    return edit({ type: "object-rotate", objectId, turn: "right" });
  if (kind === 7)
    return edit({
      type: "object-name",
      objectId,
      name: `Móvel ${String(random(9))}`,
    });
  // Para cima de outro móvel, para as sequências terem conflitos.
  return edit({
    type: "object-move",
    objectId,
    to: pick(random, house.objects).position,
  });
}

describe("o relatório mostrado em sequências geradas (SC-011)", () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8])("semente %i", async (seed) => {
    const store = storeOf();
    const random = randomOf(seed);
    let checked: Checked | null = null;
    let conflicts = 0;
    for (let step = 0; step < 60; step += 1) {
      await operate(store, random);
      const { house, openedCount } = store.getState();
      const { project, analysis, objects } = house;
      const current = {
        openedCount,
        input: { project, analysis, objects },
      };
      if (needsAnalysis(checked, current, check))
        checked = analysisOf(current, check);
      const shown = situationOf(checked, current, false, check);
      // Sem o que ficou guardado de uma chamada anterior: cópias, e não os mesmos objetos.
      const fresh = analyzeSpace(structuredClone(current.input));
      expect(shown).toEqual({ status: fresh.status, report: fresh });
      conflicts += fresh.counts.conflict;
    }
    expect(conflicts).toBeGreaterThan(0);
  });
});
