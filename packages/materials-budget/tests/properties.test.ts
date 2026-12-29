import { analyzeProject } from "@repo/geometry/analysis";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  EMPTY_BUDGET,
  type Budget,
  type Paint,
  type StretchRef,
} from "../src/budget.ts";
import { calculateBudget, type BudgetReport } from "../src/calculate.ts";
import { countPackages, splitCents } from "../src/exact.ts";
import {
  HOUSES,
  KITCHEN_STRETCHES,
  LIVING_STRETCHES,
} from "../src/fixtures.ts";
import { BASE_RESIDUE_MM2, MAX_PACKAGES } from "../src/limits.ts";

const project = HOUSES.houseF;
const analysis = analyzeProject(project);

const STRETCHES: readonly StretchRef[] = [
  ...LIVING_STRETCHES,
  ...KITCHEN_STRETCHES,
  { wallId: "south", side: "right", roomId: null },
  { wallId: "middle", side: "right", roomId: "bedroom" },
];

const run = (budget: Budget): BudgetReport =>
  calculateBudget({ project, analysis, budget, objects: [] });

const optional = <Value>(value: fc.Arbitrary<Value>) =>
  fc.option(value, { nil: undefined, freq: 8 });

/** Um material válido, às vezes sem um campo: ausente é o campo que não existe. */
const paint = fc
  .record({
    yieldMm2: optional(
      fc.integer({ min: 10, max: 1_000_000 }).map((n) => n * 1_000),
    ),
    yieldPer: fc.constantFrom("liter" as const, "package" as const),
    yieldBasis: fc.constantFrom("coat" as const, "finished" as const),
    coats: fc.integer({ min: 1, max: 10 }),
    contentMl: fc.integer({ min: 10, max: 1_000_000 }),
    marginPerMille: fc.integer({ min: 0, max: 1_000 }),
    priceCents: optional(fc.integer({ min: 0, max: 99_999_999 })),
  })
  .map((fields) =>
    Object.fromEntries(
      Object.entries(fields).filter(([, value]) => value !== undefined),
    ),
  );

/** Até três tintas, e cada trecho com no máximo uma. */
const budgets = fc
  .record({
    paints: fc.array(paint, { minLength: 1, maxLength: 3 }),
    owners: fc.array(fc.integer({ min: -1, max: 2 }), {
      minLength: STRETCHES.length,
      maxLength: STRETCHES.length,
    }),
  })
  .map(({ paints, owners }): Budget => {
    const materials = paints.map((fields, index): Paint => ({
      ...fields,
      id: `material-${String(index + 1)}`,
      type: "paint",
      name: "Tinta",
    }));
    return {
      ...EMPTY_BUDGET,
      materials,
      walls: STRETCHES.flatMap((stretch, index) => {
        const owner = materials[owners[index] ?? -1];
        return owner ? [{ ...stretch, materialId: owner.id }] : [];
      }),
    };
  });

function freeze<Value>(value: Value): Value {
  if (typeof value === "object" && value !== null) {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

const sum = (items: readonly { costCents: number | null }[]) =>
  items.reduce((total, { costCents }) => total + (costCents ?? 0), 0);

describe("a conta das embalagens (SC-003)", () => {
  const RESIDUE_GRID = BigInt(BASE_RESIDUE_MM2 * 1_000);

  /**
   * A base é gerada já como um inteiro de milésimos de mm², metade das vezes a até 10 mm² de um múltiplo exato. O
   * esperado é conferido pelas duas desigualdades, em inteiros, sem repetir a divisão do código.
   */
  const terms = fc
    .record({
      coats: fc.integer({ min: 1, max: 10 }),
      marginPerMille: fc.integer({ min: 0, max: 1_000 }),
      yieldMm2: fc
        .integer({ min: 10, max: 1_000_000 })
        .map((n) => BigInt(n) * 1_000n),
      contentMl: fc.integer({ min: 10, max: 1_000_000 }),
    })
    .chain(({ coats, marginPerMille, yieldMm2, contentMl }) => {
      const numerator = BigInt(coats) * BigInt(1_000 + marginPerMille);
      const denominator = yieldMm2 * BigInt(contentMl);
      const nearMultiple = fc
        .record({
          n: fc.integer({ min: 1, max: 1_000 }),
          off: fc.integer({ min: -10_000, max: 10_000 }),
        })
        .map(({ n, off }) => {
          const k =
            (BigInt(n) * denominator * 1_000n) / numerator + BigInt(off);
          return k < 0n ? 0n : k > 1_000_000_000_000_000n ? 1n : k;
        });
      const any = fc.bigInt({ min: 0n, max: 1_000_000_000_000n });
      return fc.record({
        k: fc.oneof(nearMultiple, any),
        numerator: fc.constant(numerator),
        denominator: fc.constant(denominator),
      });
    });

  it("10.000 combinações iguais à conta em frações exatas", () => {
    fc.assert(
      fc.property(terms, ({ k, numerator, denominator }) => {
        const result = countPackages(
          Number(k) / 1_000,
          BASE_RESIDUE_MM2,
          numerator,
          denominator,
        );
        const needed = (k - RESIDUE_GRID) * numerator;
        const unit = 1_000n * denominator;
        const covers = (n: bigint) => n * unit >= needed;

        if (k === 0n) {
          expect(result).toEqual({ ok: true, packages: 0 });
        } else if (result.ok) {
          const packages = BigInt(result.packages);
          expect(packages >= 1n).toBe(true);
          expect(covers(packages)).toBe(true);
          if (packages > 1n) expect(covers(packages - 1n)).toBe(false);
        } else {
          expect(result.reason).toBe("too-many");
          expect(covers(BigInt(MAX_PACKAGES))).toBe(false);
        }
      }),
      { numRuns: 10_000 },
    );
  });

  it("mais base, mais demãos ou mais margem nunca dão menos", () => {
    const count = (area: number, coats: number, margin: number) => {
      const result = countPackages(
        area,
        BASE_RESIDUE_MM2,
        BigInt(coats) * BigInt(1_000 + margin),
        3_600_000_000_000n,
      );
      return result.ok ? result.packages : Infinity;
    };
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 1e12, noNaN: true }),
        fc.double({ min: 0, max: 1e9, noNaN: true }),
        fc.integer({ min: 1, max: 9 }),
        fc.integer({ min: 0, max: 999 }),
        (area, more, coats, margin) => {
          const base = count(area, coats, margin);
          expect(count(area + more, coats, margin)).toBeGreaterThanOrEqual(
            base,
          );
          expect(count(area, coats + 1, margin)).toBeGreaterThanOrEqual(base);
          expect(count(area, coats, margin + 1)).toBeGreaterThanOrEqual(base);
        },
      ),
    );
  });
});

describe("o orçamento inteiro", () => {
  it("categorias, lugares e total somam igual, e a entrada não muda", () => {
    fc.assert(
      fc.property(budgets, (budget) => {
        const input = freeze(structuredClone(budget));
        const report = run(input);
        expect(input).toEqual(budget);
        const total = report.knownTotalCents ?? 0;
        expect(sum(report.materials)).toBe(total);
        expect(sum(report.categories)).toBe(total);
        expect(sum(report.places)).toBe(total);
        for (const { costCents, split } of report.materials) {
          expect(split.reduce((all, { cents }) => all + cents, 0)).toBe(
            costCents ?? 0,
          );
          expect(split.every(({ cents }) => cents >= 0)).toBe(true);
        }
        expect(report.knownTotalCents === null).toBe(
          report.materials.every(({ costCents }) => costCents === null),
        );
      }),
      { numRuns: 500 },
    );
  });

  it("a mesma casa em qualquer ordem dá o mesmo resultado (NFR-002)", () => {
    const shuffled = budgets.chain((budget) =>
      fc.record({
        budget: fc.constant(budget),
        walls: fc.shuffledSubarray([...budget.walls], {
          minLength: budget.walls.length,
        }),
        materials: fc.shuffledSubarray([...budget.materials], {
          minLength: budget.materials.length,
        }),
      }),
    );
    const byId = (report: BudgetReport) => ({
      ...report,
      materials: report.materials.toSorted((a, b) =>
        a.materialId < b.materialId ? -1 : 1,
      ),
      pending: report.pending.toSorted((a, b) =>
        a.materialId < b.materialId ? -1 : 1,
      ),
    });
    fc.assert(
      fc.property(shuffled, ({ budget, walls, materials }) => {
        const expected = run(budget);
        expect(run({ ...budget, walls })).toEqual(expected);
        expect(byId(run({ ...budget, walls, materials }))).toEqual(
          byId(expected),
        );
      }),
      { numRuns: 300 },
    );
  });
});

describe("a ordem dos lugares não depende de idioma (NFR-002)", () => {
  it("vale o código de cada caractere, com o lado de fora por último", () => {
    const places = ["á", null, "a", "Z"].map((key) => ({ key, base: 1 }));
    // Numa ordem de idioma, "Z" viria depois de "a" e de "á".
    expect(splitCents(4, places).map(({ key }) => key)).toEqual([
      "Z",
      "a",
      "á",
      null,
    ]);
  });
});
