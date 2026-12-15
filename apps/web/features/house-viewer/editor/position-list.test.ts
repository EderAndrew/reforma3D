import { proposeEdit, type Edit } from "@repo/editor/edits";
import { openHouse, type House } from "@repo/editor/house";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { describe, expect, it } from "vitest";

import {
  confirmItemsOf,
  initiallyMarked,
  positionListOf,
  type PositionItem,
} from "./position-list";

/** Valores feitos à mão em specs/004-interactive-residential-editor/contracts/fixtures.md, E9 (SC-024). */

const opened = openHouse(referenceHouse.project);
if (!opened.ok) throw new Error(opened.reason);

function applied(from: House, edit: Edit): House {
  const result = proposeEdit(from, edit);
  if (!result.ok || result.unchanged) throw new Error("edição");
  return result.house;
}
const move = (wallId: string, side: "left" | "right", distanceMm: number) =>
  ({ type: "move-wall", wallId, side, distanceMm }) satisfies Edit;

const afterE1 = applied(opened.house, move("middle", "right", 100));
const list = positionListOf(afterE1, "middle");
const item = (key: string): PositionItem => {
  const found = list.find((candidate) => candidate.key === key);
  if (!found) throw new Error(key);
  return found;
};
const reading = (found: PositionItem, wallId: string, roomId: string) =>
  found.readings.find(
    (candidate) => candidate.wallId === wallId && candidate.roomId === roomId,
  )?.distanceMm;

describe("uma parede, depois do E1", () => {
  it("cinco itens, na ordem do Geometry Core", () => {
    expect(list.map(({ key }) => key)).toEqual([
      "wall:middle.start",
      "wall:middle.end",
      "wall:bedroom-north.start",
      "virtualBoundary:living-kitchen.end",
      "opening:bath-door.offset",
    ]);
  });

  it("pontas compartilhadas começam desmarcadas, e as demais, marcadas (FR-086)", () => {
    expect(list.map(({ startsMarked }) => startsMarked)).toEqual([
      false,
      false,
      false,
      true,
      true,
    ]);
    expect([...initiallyMarked(list)].sort()).toEqual([
      "opening:bath-door.offset",
      "virtualBoundary:living-kitchen.end",
    ]);
  });

  it("início de middle: com south, quarto 3,90 e 3,50", () => {
    const start = item("wall:middle.start");
    expect(start.meets).toEqual(["south"]);
    expect(reading(start, "middle", "bedroom")).toBeCloseTo(3900, 3);
    expect(reading(start, "south", "bedroom")).toBeCloseTo(3500, 3);
  });

  it("fim de middle: com north, lavanderia 1,80 e 2,50", () => {
    const end = item("wall:middle.end");
    expect(end.meets).toEqual(["north"]);
    expect(reading(end, "middle", "laundry")).toBeCloseTo(1800, 3);
    expect(reading(end, "north", "laundry")).toBeCloseTo(2500, 3);
  });

  it("início de bedroom-north: com middle, quarto 3,50 e 3,90", () => {
    const start = item("wall:bedroom-north.start");
    expect(start.meets).toEqual(["middle"]);
    expect(reading(start, "bedroom-north", "bedroom")).toBeCloseTo(3500, 3);
    expect(reading(start, "middle", "bedroom")).toBeCloseTo(3900, 3);
  });

  it("fim de living-kitchen: middle, sala 6,00", () => {
    const boundary = item("virtualBoundary:living-kitchen.end");
    expect(boundary.meets).toEqual([]);
    expect(reading(boundary, "middle", "living")).toBeCloseTo(6000, 3);
  });

  it("posição de bath-door: 0,50 do canto com bath-west", () => {
    const door = item("opening:bath-door.offset");
    expect(door.gap).toEqual({
      gapMm: expect.closeTo(500, 3) as unknown,
      cornerWallId: "bath-west",
    });
    expect(door.source).toBe("derived");
  });

  it("nenhuma outra parede tem outra ponta pendente: sem aviso (E9)", () => {
    expect(
      list.flatMap(({ otherPendingWallIds }) => otherPendingWallIds),
    ).toEqual([]);
  });

  it("toda espessura está revisada: sem aviso de espessura", () => {
    expect(
      list.some(({ hasUnreviewedThickness }) => hasUnreviewedThickness),
    ).toBe(false);
  });
});

describe("duas paredes, depois de gravar e ler", () => {
  const second = applied(afterE1, move("bedroom-north", "left", 100));
  const both = positionListOf(second, "middle");

  it("a mesma lista de cinco itens", () => {
    expect(both.map(({ key }) => key)).toEqual(list.map(({ key }) => key));
  });

  it("o início de bedroom-north mostra quarto 3,60 e 3,90, e avisa da outra ponta pendente", () => {
    const start = both.find(({ key }) => key === "wall:bedroom-north.start");
    expect(
      start?.readings.find(({ wallId }) => wallId === "bedroom-north"),
    ).toMatchObject({
      roomId: "bedroom",
      distanceMm: expect.closeTo(3600, 3) as unknown,
    });
    expect(
      start?.readings.find(({ wallId }) => wallId === "middle"),
    ).toMatchObject({
      roomId: "bedroom",
      distanceMm: expect.closeTo(3900, 3) as unknown,
    });
    expect(start?.otherPendingWallIds).toEqual(["bedroom-north"]);
  });

  it("os outros itens não têm aviso", () => {
    expect(
      both
        .filter(({ key }) => key !== "wall:bedroom-north.start")
        .flatMap(({ otherPendingWallIds }) => otherPendingWallIds),
    ).toEqual([]);
  });
});

describe("espessura não revisada (EC-68)", () => {
  it("a distância que depende dela avisa", () => {
    const thicker = applied(afterE1, {
      type: "wall-size",
      wallId: "south",
      field: "thickness",
      valueMm: 160,
    });
    const found = positionListOf(thicker, "middle");
    expect(
      found.find(({ key }) => key === "wall:middle.start")
        ?.hasUnreviewedThickness,
    ).toBe(true);
    expect(
      found.find(({ key }) => key === "wall:middle.end")
        ?.hasUnreviewedThickness,
    ).toBe(false);
  });
});

describe("marcar (FR-079)", () => {
  it("só os marcados vão, cada um com o valor mostrado", () => {
    const items = confirmItemsOf(list, new Set(["wall:middle.end"]));
    expect(items).toEqual([
      {
        ref: item("wall:middle.end").ref,
        shown: item("wall:middle.end").shown,
      },
    ]);
    expect(confirmItemsOf(list, new Set())).toEqual([]);
  });

  it("marcar todos leva os cinco, e a confirmação é aceita", () => {
    const all = confirmItemsOf(list, new Set(list.map(({ key }) => key)));
    expect(all).toHaveLength(5);
    expect(proposeEdit(afterE1, { type: "confirm", items: all })).toMatchObject(
      {
        ok: true,
        unchanged: false,
      },
    );
  });

  it("uma parede que não existe tem lista vazia", () => {
    expect(positionListOf(afterE1, "nowhere")).toEqual([]);
  });
});
