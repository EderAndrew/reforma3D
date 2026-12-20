import { furnishedHouse } from "@repo/furniture/fixtures";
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
import { MAX_HISTORY_CHARACTERS, MAX_HISTORY_STEPS } from "../src/limits.ts";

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
  expect(a.objects).toEqual(b.objects);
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

/** A Casa F com um objeto de cada tipo: as sequências misturam a casa e os objetos (SPEC-005, SC-007). */
const furnishedOpened = openHouse(
  referenceHouse.project,
  undefined,
  furnishedHouse.objects.map(({ object }) => object),
);
if (!furnishedOpened.ok) throw new Error(furnishedOpened.reason);
const furnished = furnishedOpened.house;
const roomIds = furnished.project.rooms.map(({ id }) => id);
const objectIds = furnished.objects.map(({ id }) => id);

const objectEdit: fc.Arbitrary<Edit> = fc.oneof(
  fc.record({
    type: fc.constant("object-insert" as const),
    objectType: fc.constantFrom(
      "sofa" as const,
      "rug" as const,
      "plant" as const,
    ),
    roomId: fc.constantFrom(...roomIds),
  }),
  fc.record({
    type: fc.constant("object-remove" as const),
    objectId: fc.constantFrom(...objectIds),
  }),
  fc.record({
    type: fc.constant("object-move" as const),
    objectId: fc.constantFrom(...objectIds),
    to: fc.record({
      xMm: fc.integer({ min: -2000, max: 12_000 }),
      yMm: fc.integer({ min: -2000, max: 8000 }),
    }),
  }),
  fc.record({
    type: fc.constant("object-move" as const),
    objectId: fc.constantFrom(...objectIds),
    step: fc.record({
      direction: fc.constantFrom(
        "front" as const,
        "back" as const,
        "left" as const,
        "right" as const,
      ),
      distanceMm: fc.constantFrom(100 as const, 10 as const),
    }),
  }),
  fc.record({
    type: fc.constant("object-rotate" as const),
    objectId: fc.constantFrom(...objectIds),
    toDeg: fc.integer({ min: -720, max: 720 }),
  }),
  fc.record({
    type: fc.constant("object-size" as const),
    objectId: fc.constantFrom(...objectIds),
    dimension: fc.constantFrom(
      "width" as const,
      "depth" as const,
      "height" as const,
    ),
    valueMm: millimeters(10, 300),
  }),
  fc.record({
    type: fc.constant("object-restore-size" as const),
    objectId: fc.constantFrom(...objectIds),
  }),
  fc.record({
    type: fc.constant("object-color" as const),
    objectId: fc.constantFrom(...objectIds),
    color: fc.constantFrom("#112233", "#aabbcc", null),
  }),
  fc.record({
    type: fc.constant("object-name" as const),
    objectId: fc.constantFrom(...objectIds),
    name: fc.constantFrom("Meu móvel", "Outro", "Terceiro"),
  }),
  fc.record({
    type: fc.constant("object-duplicate" as const),
    objectId: fc.constantFrom(...objectIds),
  }),
);

const mixed = fc.oneof(edit, objectEdit);

it("sequências de até 100 operações de casa e de objeto: todo estado abre, desfazer tudo e refazer tudo devolvem as pontas e a memória cabe (SC-007)", () => {
  fc.assert(
    fc.property(fc.array(mixed, { maxLength: 100 }), (edits) => {
      let history = startHistory(furnished);
      const houses = [furnished];
      edits.forEach((change, index) => {
        const result = proposeEdit(history.present, change);
        if (!result.ok || result.unchanged) return;
        const { house } = result;
        const reopened = openHouse(
          house.project,
          house.appearance,
          house.objects,
        );
        expect(reopened.ok).toBe(true);
        history = record(history, house, `passo ${String(index)}`);
        houses.push(house);
      });
      expect(charactersIn(history)).toBeLessThanOrEqual(
        MAX_HISTORY_CHARACTERS + JSON.stringify(history.present).length,
      );

      let current = history;
      const back = walked(history, (step) => {
        const next = undo(step);
        if (next) {
          sameHouse(next.present, houseAt(houses, next.past.length));
          const { project, appearance, objects } = next.present;
          expect(openHouse(project, appearance, objects).ok).toBe(true);
        }
        current = next ?? step;
        return next;
      });
      expect(back.count).toBe(houses.length - 1);
      sameHouse(current.present, furnished);

      const forward = walked(current, redo);
      expect(forward.count).toBe(houses.length - 1);
      sameHouse(forward.history.present, history.present);
      expect(charactersIn(forward.history)).toBe(charactersIn(history));
    }),
    OPTIONS,
  );
});

it("o custo dos objetos conta uma vez os que dois estados dividem (R-12)", () => {
  const first = proposeEdit(furnished, {
    type: "object-move",
    objectId: objectIds[0] ?? "",
    to: { xMm: 1, yMm: 1 },
  });
  if (!first.ok || first.unchanged) throw new Error("recusou");
  const start = startHistory(furnished);
  const next = record(start, first.house, "mover");
  const whole = charactersIn(start) * 2;
  expect(charactersIn(next)).toBeLessThan(whole);
  expect(next.presentCost.objects).toBe(
    first.house.objects.reduce(
      (total, object) => total + JSON.stringify(object).length,
      0,
    ),
  );
});
