import { openHouse } from "@repo/editor/house";
import { furnishedHouse } from "@repo/furniture/fixtures";
import type { FurnitureObject } from "@repo/furniture/object";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { describe, expect, it, vi } from "vitest";

import { applyField } from "../apply-field";
import { createEditorStore } from "../editor-store";
import { keyOf, type PendingValue } from "../pending-value";

import { turnObject } from "./rotate-object";

/** Girar é um passo do histórico, só muda o giro e recusa sem mudar nada (SPEC-005, FR-090 a FR-092, EC-39). */
function storeOf(patch: Partial<FurnitureObject> = {}) {
  const opened = openHouse(
    JSON.parse(JSON.stringify(referenceHouse.project)),
    undefined,
    furnishedHouse.objects.map(({ object }, index) =>
      index === 0 ? { ...object, ...patch } : object,
    ),
  );
  if (!opened.ok) throw new Error(opened.reason);
  const store = createEditorStore(opened.house);
  const now = () => {
    const [first] = store.getState().house.objects;
    if (!first) throw new Error("sem objeto");
    return first;
  };
  return { store, now, before: now() };
}

describe("turnObject", () => {
  it.each([
    [0, "left", 90],
    [0, "right", 270],
    [359, "left", 89],
    [270, "left", 0],
  ] as const)("de %i para %s dá %i", async (from, turn, to) => {
    const { store, now, before } = storeOf({ rotationDeg: from });
    expect(await turnObject(store, before, turn)).toEqual({
      ok: true,
      announcement: `${before.name} girado para ${String(to)}°`,
    });
    // Só o giro muda: o ponto de referência fica (FR-090).
    expect(now()).toEqual({ ...before, rotationDeg: to });
    expect(store.getState().history.past).toHaveLength(1);
  });

  it("um canto fora do envelope é recusado, e nada muda (EC-39)", async () => {
    // 2,00 m de largura e 0,90 m de profundidade: em 0° o canto fica em 99.850 mm, e em 90°, em 100.400 mm.
    const { store, before } = storeOf({
      rotationDeg: 0,
      widthMm: 2000,
      depthMm: 900,
      position: { xMm: 0, yMm: 99_400 },
    });
    const { house } = store.getState();
    expect(await turnObject(store, before, "left")).toEqual({
      ok: false,
      message: expect.stringContaining("Nada foi alterado.") as string,
    });
    expect(store.getState().house).toBe(house);
    expect(store.getState().history.past).toEqual([]);
  });
});

describe("applyField com o giro", () => {
  const draftOf = ({ id, name }: FurnitureObject, text: string) => {
    const target = { type: "object-rotation", objectId: id } as const;
    return {
      key: keyOf(target),
      target,
      rank: 4,
      text,
      label: "Giro",
      where: name,
      historyLabel: `${name}, giro`,
    } satisfies PendingValue;
  };

  it("guarda o valor normalizado, em um passo, e deixa de estar pendente", async () => {
    const { store, now, before } = storeOf({ rotationDeg: 0 });
    const value = draftOf(before, "370");
    store.getState().setPending(value);
    const announce = vi.fn();
    expect(await applyField(store, value, announce)).toBe(true);
    expect(now()).toEqual({ ...before, rotationDeg: 10 });
    expect(store.getState().pending).toEqual({});
    expect(store.getState().history.past).toHaveLength(1);
    expect(announce).toHaveBeenCalledWith(`${before.name} girado para 10°`);
  });

  it("o mesmo giro, escrito de outro jeito, não é um passo", async () => {
    const { store, before } = storeOf({ rotationDeg: 0 });
    const announce = vi.fn();
    expect(await applyField(store, draftOf(before, "360"), announce)).toBe(
      true,
    );
    expect(store.getState().history.past).toEqual([]);
    expect(announce).toHaveBeenCalledWith("Nada mudou: o giro já é 0°.");
  });

  it("uma fração é recusada, e o motivo fica ligado ao campo", async () => {
    const { store, before } = storeOf();
    const { house } = store.getState();
    const value = draftOf(before, "45,5");
    expect(await applyField(store, value, vi.fn())).toBe(false);
    expect(store.getState().house).toBe(house);
    expect(store.getState().pending[value.key]?.message).toContain(
      '"45,5" tem fração',
    );
  });
});
