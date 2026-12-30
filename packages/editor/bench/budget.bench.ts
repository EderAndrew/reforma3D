import { atLimit } from "@repo/furniture/fixtures";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { describe, expect, test } from "vitest";
import { proposeBudgetEdit } from "../src/budget-edits.ts";
import { type House, openHouse } from "../src/house.ts";
import { readHouse, writeHouse } from "../src/house-file.ts";
import { MAX_HOUSE_CHARACTERS } from "../src/limits.ts";
import { stretchKeysOf } from "../src/stretches.ts";
import { fullBudget, ID_FILLERS, limitHouse } from "../tests/limit-houses.ts";

/**
 * Gravar e ler a versão 3, custo da A-10 e as casas no limite, sem navegador (SPEC-007, T046). Metas, as da versão 2:
 * `writeHouse` da Casa F com 200 objetos e orçamento cheio com p95 até 16 ms, e `readHouse` até 20 ms a mais que a F sem
 * objetos, pela mediana. O registro está em specs/007-materials-budget-engine/validation/performance.md.
 */

const TIMEOUT_MS = 300_000;

const quantile = (ordered: readonly number[], q: number) =>
  ordered[Math.min(ordered.length - 1, Math.ceil(ordered.length * q) - 1)] ?? 0;

function measure(name: string, run: () => unknown, samples = 100) {
  const times: number[] = [];
  for (let i = 0; i < samples + 10; i += 1) {
    const start = performance.now();
    run();
    const end = performance.now();
    if (i >= 10) times.push(end - start);
  }
  const ordered = times.toSorted((a, b) => a - b);
  const line = [0.5, 0.95, 1]
    .map((q) => quantile(ordered, q).toFixed(2))
    .join(" / ");
  console.log(`${name}: ${line} ms`);
}

const opened = (...parts: Parameters<typeof openHouse>): House => {
  const result = openHouse(...parts);
  if (!result.ok) throw new Error(result.reason);
  return result.house;
};

const textOf = (house: House) => {
  const written = writeHouse(house);
  if (!written.ok) throw new Error(written.reason);
  return written.text;
};

/** As duas medidas da A-10: o texto novo cabe (um texto) ou não cabe, e o atual também é montado (dois). */
function measureProtection(name: string, house: House) {
  const [material] = house.budget.materials;
  if (!material) throw new Error("A casa deveria ter materiais.");
  const removal = {
    type: "budget-material-remove",
    materialId: material.id,
  } as const;
  const run = (characters: number) => () => {
    const result = proposeBudgetEdit(house, removal, { characters });
    if (!result.ok) throw new Error(result.rejection.reason);
  };
  measure(`${name}, A-10 com um texto`, run(MAX_HOUSE_CHARACTERS));
  measure(`${name}, A-10 com dois textos`, run(1));
}

describe("orçamento na casa", () => {
  test(
    "Casa F com 200 objetos e orçamento cheio",
    { timeout: TIMEOUT_MS },
    () => {
      const project = referenceHouse.project;
      const objects = atLimit.objects.map(({ object }) => object);
      const furnished = opened(project, undefined, objects);
      const stretches = [
        ...stretchKeysOf(furnished.project, furnished.analysis),
      ].map((key) => {
        const [wallId, side, roomId] = JSON.parse(key) as [
          string,
          "left" | "right",
          string | null,
        ];
        return { wallId, side, roomId };
      });
      const full = opened(
        project,
        undefined,
        objects,
        fullBudget(
          stretches,
          project.rooms.map(({ id }) => id),
          objects.map(({ id }) => id),
        ),
      );
      const texts = {
        bare: textOf(opened(project)),
        furnished: textOf(furnished),
        full: textOf(full),
      };
      console.log(
        `Casa F: ${String(texts.bare.length)} / ${String(texts.furnished.length)} / ${String(texts.full.length)} caracteres (vazia / móveis / móveis e orçamento)`,
      );
      measure("writeHouse, móveis", () => writeHouse(furnished));
      measure("writeHouse, móveis e orçamento", () => writeHouse(full));
      measure("readHouse, sem objetos", () => readHouse(texts.bare));
      measure("readHouse, móveis", () => readHouse(texts.furnished));
      measure("readHouse, móveis e orçamento", () => readHouse(texts.full));
      measureProtection("Casa F", full);
    },
  );

  test.each(Object.entries(ID_FILLERS))(
    "casa no limite, identidades %s",
    { timeout: TIMEOUT_MS },
    (label, filler) => {
      const parts = limitHouse(filler);
      const house = opened(
        parts.project,
        parts.appearance,
        parts.objects,
        parts.budget,
      );
      const plain = textOf(
        opened(parts.project, parts.appearance, parts.objects),
      );
      const without = plain.length;
      const text = textOf(house);
      console.log(
        `${label}: ${String(without)} sem orçamento, ${String(text.length)} com (orçamento ${String(text.length - without)}), ${((100 * text.length) / MAX_HOUSE_CHARACTERS).toFixed(0)}% do máximo`,
      );
      measure(`${label}, writeHouse`, () => writeHouse(house), 30);
      measure(`${label}, readHouse sem orçamento`, () => readHouse(plain), 30);
      measure(`${label}, readHouse`, () => readHouse(text), 30);
      measureProtection(label, house);
      expect(text.length).toBeLessThanOrEqual(MAX_HOUSE_CHARACTERS);
    },
  );
});
