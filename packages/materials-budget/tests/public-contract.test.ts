import { describe, expect, it } from "vitest";
import * as budget from "@repo/materials-budget/budget";
import * as calculate from "@repo/materials-budget/calculate";
import * as fixtures from "@repo/materials-budget/fixtures";
import * as input from "@repo/materials-budget/input";
import * as limits from "@repo/materials-budget/limits";
import manifest from "../package.json" with { type: "json" };

/**
 * O que os outros módulos podem usar. Este arquivo só importa o pacote pelo nome, como um consumidor.
 * Contrato: specs/007-materials-budget-engine/contracts/materials-budget-api.md. Os símbolos só crescem: nenhum sai.
 */
const SUBPATHS: Readonly<
  Record<string, { module: object; symbols: readonly string[] }>
> = {
  budget: {
    module: budget,
    symbols: ["EMPTY_BUDGET", "checkBudget", "checkMaterial", "nextMaterialId"],
  },
  calculate: { module: calculate, symbols: ["calculateBudget"] },
  input: { module: input, symbols: ["parseDecimal", "parsePrice"] },
  limits: {
    module: limits,
    symbols: [
      "BASE_RESIDUE_MM",
      "BASE_RESIDUE_MM2",
      "FIELD_RANGES",
      "MAX_APPLICATIONS",
      "MAX_LINKS",
      "MAX_MATERIALS",
      "MAX_NOTE_LENGTH",
      "MAX_OBJECT_PRICES",
      "MAX_PACKAGES",
      "MAX_PRICE_CENTS",
    ],
  },
  fixtures: {
    module: fixtures,
    symbols: [
      "CASE_A",
      "CASE_B",
      "CASE_B9_PER_ROOM",
      "CASE_E",
      "CASE_J",
      "HOUSES",
      "HOUSE_F_AREAS",
      "KITCHEN_STRETCHES",
      "LIVING_STRETCHES",
      "paintA",
      "paintByPackage",
      "splitByPartition",
      "squareRoom",
      "tallNorthWall",
    ],
  },
};

describe("símbolos públicos de @repo/materials-budget", () => {
  it.each(Object.entries(SUBPATHS))(
    "%s exporta exatamente a lista do contrato",
    (_name, { module, symbols }) => {
      expect(Object.keys(module).sort()).toEqual([...symbols].sort());
    },
  );

  it("não há subcaminho fora do contrato", () => {
    expect(Object.keys(manifest.exports).sort()).toEqual(
      Object.keys(SUBPATHS)
        .map((name) => `./${name}`)
        .sort(),
    );
  });

  it("o contrato dos tipos vale em tempo de compilação", () => {
    const report: calculate.BudgetReport = {
      state: "empty",
      knownTotalCents: null,
      materials: [],
      categories: [],
      places: [],
      pending: [],
    };
    const states: readonly calculate.BudgetReport["state"][] = [
      "empty",
      "pending",
      "priced",
    ];
    const reasons: readonly calculate.PendingReason[] = [
      "missing-parameter",
      "no-price",
      "unmeasured-surface",
      "too-many",
      "not-yet",
    ];
    expect([report.state, states.length, reasons.length]).toEqual([
      "empty",
      3,
      5,
    ]);
  });
});
