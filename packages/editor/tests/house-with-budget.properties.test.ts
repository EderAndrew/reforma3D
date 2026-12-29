import { EMPTY_BUDGET } from "@repo/materials-budget/budget";
import fc from "fast-check";
import { expect, it, vi } from "vitest";
import { type Edit, proposeEdit } from "../src/edits.ts";
import { type House, openHouse } from "../src/house.ts";
import {
  apply,
  e1f2,
  firstObjectId,
  objects,
  openWith,
} from "./budget-house.ts";

/**
 * Com orçamento vazio ou cheio, as mesmas edições são aceitas e recusadas, e o resto da casa fica igual (FR-003,
 * FR-192, SC-012).
 */

vi.setConfig({ testTimeout: 60_000 });

const OPTIONS = { seed: 7, numRuns: 120 };

const empty = openWith();
const full = apply(
  e1f2(),
  { type: "budget-material-add", material: { type: "floor", name: "Piso" } },
  { type: "budget-apply-room", materialId: "material-2", roomId: "living" },
);

const wallIds = empty.project.walls.map(({ id }) => id);
const openingIds = empty.project.openings.map(({ id }) => id);
const roomIds = empty.project.rooms.map(({ id }) => id);
const tens = (min: number, max: number) =>
  fc.integer({ min, max }).map((step) => step * 10);

const edit: fc.Arbitrary<Edit> = fc.oneof(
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
    type: fc.constant("floor-color" as const),
    roomId: fc.constantFrom(...roomIds),
    color: fc.constantFrom("#112233", null),
  }),
  fc.record({
    type: fc.constant("object-remove" as const),
    objectId: fc.constantFrom(firstObjectId, "objeto-999"),
  }),
  fc.record({
    type: fc.constant("object-size" as const),
    objectId: fc.constant(firstObjectId),
    dimension: fc.constant("width" as const),
    valueMm: tens(40, 300),
  }),
);

const parts = ({ project, analysis, appearance, objects: list }: House) => ({
  project,
  analysis,
  appearance,
  objects: list,
});

it("o orçamento não muda o que é aceito nem o resto da casa", () => {
  fc.assert(
    fc.property(fc.array(edit, { minLength: 1, maxLength: 12 }), (edits) => {
      let [withBudget, without] = [full, empty];
      for (const item of edits) {
        const [a, b] = [
          proposeEdit(withBudget, item),
          proposeEdit(without, item),
        ];
        expect(a.ok).toBe(b.ok);
        if (!a.ok || !b.ok) {
          expect(a).toEqual(b);
          continue;
        }
        expect(a.unchanged).toBe(b.unchanged);
        if (a.unchanged || b.unchanged) continue;
        expect(parts(a.house)).toEqual(parts(b.house));
        expect(b.house.budget).toBe(EMPTY_BUDGET);
        [withBudget, without] = [a.house, b.house];
      }
      // Nenhuma referência de superfície fica solta (FR-028). O preço do objeto removido é da etapa US5 (T043, T044).
      const reopened = openHouse(
        withBudget.project,
        withBudget.appearance,
        objects,
        withBudget.budget,
      );
      expect(reopened.ok).toBe(true);
    }),
    OPTIONS,
  );
});
