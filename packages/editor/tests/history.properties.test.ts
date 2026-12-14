import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { validateProject } from "@repo/geometry/validation";
import fc from "fast-check";
import { expect, it, vi } from "vitest";
import { type Edit, proposeEdit } from "../src/edits.ts";
import {
  charactersIn,
  type History,
  record,
  redo,
  startHistory,
  undo,
} from "../src/history.ts";
import { type House, openHouse } from "../src/house.ts";
import { MAX_HISTORY_STEPS } from "../src/limits.ts";

/**
 * Desfazer e refazer em sequências geradas, com semente fixa (SPEC-004, FR-153, SC-006, SC-023). Dois grupos
 * separados: o que cabe no histórico e o que passa dele, dos 100 passos ou do teto de caracteres.
 */

const OPTIONS = { seed: 6, numRuns: 80 };

// A CI é várias vezes mais lenta que um computador comum.
vi.setConfig({ testTimeout: 60_000 });

const opened = openHouse(referenceHouse.project);
if (!opened.ok) throw new Error(opened.reason);
const { house: initial } = opened;

const wallIds = initial.project.walls.map(({ id }) => id);
const openingIds = initial.project.openings.map(({ id }) => id);

const millimeters = (min: number, max: number) =>
  fc.integer({ min, max }).map((step) => step * 10);

const edit: fc.Arbitrary<Edit> = fc.oneof(
  fc.record({
    type: fc.constant("wall-size" as const),
    wallId: fc.constantFrom(...wallIds),
    field: fc.constant("height" as const),
    valueMm: millimeters(200, 350),
  }),
  fc.record({
    type: fc.constant("wall-size" as const),
    wallId: fc.constantFrom(...wallIds),
    field: fc.constant("thickness" as const),
    valueMm: millimeters(8, 25),
  }),
  fc.record({
    type: fc.constant("all-walls-height" as const),
    heightMm: millimeters(220, 320),
  }),
  fc.record({
    type: fc.constant("opening-size" as const),
    openingId: fc.constantFrom(...openingIds),
    field: fc.constantFrom("width" as const, "height" as const),
    valueMm: millimeters(50, 220),
  }),
);

/** Aplica o que é aceito: pedidos recusados ou sem efeito não entram no histórico (FR-113). */
function recorded(
  edits: readonly Edit[],
  limits?: Parameters<typeof record>[3],
): { history: History; houses: House[] } {
  let history = startHistory(initial);
  const houses = [initial];
  edits.forEach((change, index) => {
    const result = proposeEdit(history.present, change);
    if (!result.ok || result.unchanged) return;
    history = record(history, result.house, `passo ${String(index)}`, limits);
    houses.push(result.house);
  });
  return { history, houses };
}

function walked(
  history: History,
  move: (history: History) => History | null,
): { history: History; count: number } {
  let current = history;
  let count = 0;
  for (let next = move(current); next; next = move(current)) {
    current = next;
    count += 1;
  }
  return { history: current, count };
}

/** A casa de um índice que o teste sabe existir. */
const houseAt = (houses: readonly House[], index: number): House => {
  const house = houses[index];
  if (!house) throw new Error(`Sem casa no índice ${String(index)}.`);
  return house;
};

const sameHouse = (a: House, b: House) => {
  expect(a.project).toEqual(b.project);
  expect(a.appearance).toEqual(b.appearance);
  expect(a.analysis).toEqual(b.analysis);
};

it("até 100 alterações: todo estado é válido, desfazer tudo devolve o início e refazer tudo, o fim (SC-006)", () => {
  fc.assert(
    fc.property(fc.array(edit, { maxLength: 100 }), (edits) => {
      const { history, houses } = recorded(edits);
      expect(history.past).toHaveLength(houses.length - 1);

      let current = history;
      const back = walked(history, (step) => {
        expect(validateProject(step.present.project).ok).toBe(true);
        const next = undo(step);
        if (next) sameHouse(next.present, houseAt(houses, next.past.length));
        current = next ?? step;
        return next;
      });
      expect(back.count).toBe(houses.length - 1);
      sameHouse(current.present, initial);
      expect(current.present.project).toEqual(initial.project);

      const forward = walked(current, (step) => {
        const next = redo(step);
        if (next) sameHouse(next.present, houseAt(houses, next.past.length));
        return next;
      });
      expect(forward.count).toBe(houses.length - 1);
      sameHouse(forward.history.present, history.present);
      expect(charactersIn(forward.history)).toBe(charactersIn(history));
    }),
    OPTIONS,
  );
});

it("além de 100 passos: saem só os mais antigos, o atual não muda e desfazer tudo para no mais antigo guardado (SC-023)", () => {
  fc.assert(
    fc.property(fc.array(edit, { minLength: 140, maxLength: 220 }), (edits) => {
      const { history, houses } = recorded(edits);
      fc.pre(houses.length - 1 > MAX_HISTORY_STEPS);
      expect(history.past).toHaveLength(MAX_HISTORY_STEPS);
      sameHouse(history.present, houseAt(houses, houses.length - 1));

      const oldestKept = houseAt(houses, houses.length - 1 - MAX_HISTORY_STEPS);
      const back = walked(history, undo);
      expect(back.count).toBe(MAX_HISTORY_STEPS);
      sameHouse(back.history.present, oldestKept);

      const forward = walked(back.history, redo);
      sameHouse(forward.history.present, history.present);
    }),
    OPTIONS,
  );
});

it("acima do teto de caracteres: saem só os mais antigos e o total cabe, com o passo mais recente sempre guardado (SC-023)", () => {
  fc.assert(
    fc.property(
      fc.array(edit, { minLength: 30, maxLength: 80 }),
      fc.integer({ min: 1, max: 6 }),
      (edits, projects) => {
        const size = JSON.stringify(initial.project).length;
        const limits = {
          steps: MAX_HISTORY_STEPS,
          characters: size * projects,
        };
        const { history, houses } = recorded(edits, limits);
        fc.pre(houses.length > 3);
        sameHouse(history.present, houseAt(houses, houses.length - 1));
        expect(history.past.length).toBeGreaterThanOrEqual(1);
        expect(history.past.length).toBeLessThan(houses.length - 1);

        const first = houses.length - 1 - history.past.length;
        const back = walked(history, undo);
        expect(back.count).toBe(history.past.length);
        sameHouse(back.history.present, houseAt(houses, first));

        // O total só passa do teto se o próprio passo mais recente já passa.
        if (history.past.length > 1)
          expect(charactersIn(history)).toBeLessThanOrEqual(limits.characters);
      },
    ),
    OPTIONS,
  );
});
