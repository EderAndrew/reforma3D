import { describe, expect, it } from "vitest";
import * as analyze from "@repo/spatial-validation/analyze";
import * as distances from "@repo/spatial-validation/distances";
import * as fixtures from "@repo/spatial-validation/fixtures";
import * as limits from "@repo/spatial-validation/limits";
import * as relations from "@repo/spatial-validation/relations";
import manifest from "../package.json" with { type: "json" };

/**
 * O que os outros módulos podem usar. Este arquivo só importa o pacote pelo nome, como um consumidor.
 * Contrato: specs/006-spatial-validation/contracts/spatial-validation-api.md. Os símbolos só crescem: nenhum sai.
 */
const SUBPATHS: Readonly<
  Record<string, { module: object; symbols: readonly string[] }>
> = {
  analyze: { module: analyze, symbols: ["analyzeSpace", "sameSpatialInput"] },
  distances: {
    module: distances,
    symbols: [
      "distancesAround",
      "distancesInFrontOf",
      "doorFindings",
      "withDoorFindings",
    ],
  },
  limits: {
    module: limits,
    symbols: ["MAX_REQUESTED_MM", "MIN_REQUESTED_MM", "SPATIAL_TOLERANCE_MM"],
  },
  relations: { module: relations, symbols: ["relationsOf"] },
  fixtures: {
    module: fixtures,
    symbols: [
      "boundsCases",
      "gaps",
      "objectAt",
      "oneAbove",
      "openingCases",
      "rugCases",
      "separationCases",
      "sideBySide",
      "verticalCases",
      "wallCases",
    ],
  },
};

describe("símbolos públicos de @repo/spatial-validation", () => {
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

  it("a tolerância é 1 mm (P-03)", () => {
    expect(limits.SPATIAL_TOLERANCE_MM).toBe(1);
  });

  it("o contrato dos tipos vale em tempo de compilação", () => {
    const element: analyze.ElementRef = { entity: "object", id: "a" };
    const measure: analyze.Measure = { name: "separation", valueMm: 1 };
    const place: analyze.Place = { point: { x: 0, y: 0 }, roomIds: [] };
    const category: analyze.Category = "K-01";
    const severity: analyze.Severity = "conflict";
    const certainty: analyze.Certainty = "identified";
    const finding: analyze.Finding = {
      key: "",
      category,
      severity,
      certainty,
      elements: [element],
      measures: [measure],
      place,
    };
    const report: analyze.SpatialReport = {
      limits: "checked",
      status: "complete",
      findings: [finding],
      counts: { conflict: 1, attention: 0, info: 0 },
      unanalyzed: [],
    };
    expect(report).toBeDefined();
  });
});
