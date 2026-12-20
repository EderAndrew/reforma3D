import {
  againstWalls,
  furnishedHouse,
  outsideRooms,
  overlapping,
  stacked,
  throughWalls,
} from "@repo/furniture/fixtures";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import fc from "fast-check";
import { expect, it, vi } from "vitest";
import { EMPTY_APPEARANCE } from "../src/appearance.ts";
import { type Edit, proposeEdit } from "../src/edits.ts";
import { type House, openHouse } from "../src/house.ts";

/**
 * As 11 operações da SPEC-004 sobre uma casa com objetos devolvem os objetos como a mesma referência e o mesmo resultado
 * que sobre a casa sem eles, inclusive com objetos atravessando paredes e fora dos ambientes (FR-130 a FR-132, P-16,
 * SC-009).
 */

vi.setConfig({ testTimeout: 60_000 });

const OPTIONS = { seed: 9, numRuns: 120 };

const open = (objects: readonly object[]): House => {
  const opened = openHouse(referenceHouse.project, EMPTY_APPEARANCE, objects);
  if (!opened.ok) throw new Error(opened.reason);
  return opened.house;
};

const bare = open([]);
const houses: readonly House[] = [
  furnishedHouse,
  throughWalls,
  outsideRooms,
  overlapping,
  stacked,
  againstWalls,
].map(({ objects }) => open(objects.map(({ object }) => object)));

const wallIds = bare.project.walls.map(({ id }) => id);
const openingIds = bare.project.openings.map(({ id }) => id);
const roomIds = bare.project.rooms.map(({ id }) => id);
const tens = (min: number, max: number) =>
  fc.integer({ min, max }).map((step) => step * 10);

const houseEdit: fc.Arbitrary<Edit> = fc.oneof(
  fc.record({
    type: fc.constant("wall-size" as const),
    wallId: fc.constantFrom(...wallIds),
    field: fc.constantFrom("height" as const, "thickness" as const),
    valueMm: tens(8, 320),
  }),
  fc.record({
    type: fc.constant("all-walls-height" as const),
    heightMm: tens(220, 320),
  }),
  fc.record({
    type: fc.constant("opening-size" as const),
    openingId: fc.constantFrom(...openingIds),
    field: fc.constantFrom("width" as const, "height" as const),
    valueMm: tens(50, 220),
  }),
  fc.record({
    type: fc.constant("opening-gap" as const),
    openingId: fc.constantFrom(...openingIds),
    gapMm: tens(0, 100),
  }),
  fc.record({
    type: fc.constant("move-wall" as const),
    wallId: fc.constantFrom(...wallIds),
    side: fc.constantFrom("left" as const, "right" as const),
    distanceMm: tens(-30, 30),
  }),
  fc.record({
    type: fc.constant("room-name" as const),
    roomId: fc.constantFrom(...roomIds),
    name: fc.constantFrom("Sala", "Quarto grande", " "),
  }),
  fc.record({
    type: fc.constant("project-name" as const),
    name: fc.constantFrom("Casa", "Outra casa", ""),
  }),
  fc.record({
    type: fc.constant("dimension-value" as const),
    dimensionId: fc.constant("bedroom-width"),
    valueMm: tens(300, 500),
  }),
  fc.record({ type: fc.constant("confirm" as const), items: fc.constant([]) }),
  fc.record({
    type: fc.constant("wall-color" as const),
    targets: fc.constant([]),
    color: fc.constantFrom("#112233", null),
  }),
  fc.record({
    type: fc.constant("floor-color" as const),
    roomId: fc.constantFrom(...roomIds),
    color: fc.constantFrom("#112233", "#aabbcc", null),
  }),
);

it("cada operação da casa passa os objetos adiante como a mesma referência, com o resultado da casa sem objetos", () => {
  fc.assert(
    fc.property(
      fc.constantFrom(...houses),
      fc.array(houseEdit, { minLength: 1, maxLength: 12 }),
      (furnished, edits) => {
        let [withObjects, without] = [furnished, bare];
        for (const edit of edits) {
          const [a, b] = [
            proposeEdit(withObjects, edit),
            proposeEdit(without, edit),
          ];
          expect(a.ok).toBe(b.ok);
          if (!a.ok || !b.ok) {
            expect(a).toEqual(b);
            continue;
          }
          expect(a.unchanged).toBe(b.unchanged);
          if (a.unchanged || b.unchanged) continue;
          expect(a.house.objects).toBe(furnished.objects);
          expect(a.house.project).toEqual(b.house.project);
          expect(a.house.analysis).toEqual(b.house.analysis);
          expect(a.house.appearance).toEqual(b.house.appearance);
          expect(a.effects).toEqual(b.effects);
          [withObjects, without] = [a.house, b.house];
        }
        expect(withObjects.objects).toBe(furnished.objects);
      },
    ),
    OPTIONS,
  );
});

it("as casas das fixtures têm objetos atravessando parede e fora dos ambientes, e mesmo assim a casa abre", () => {
  expect(houses).toHaveLength(6);
  for (const house of houses) expect(house.objects.length).toBeGreaterThan(0);
});
