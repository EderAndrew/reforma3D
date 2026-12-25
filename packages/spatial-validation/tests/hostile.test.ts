import type * as Shapes from "@repo/furniture/shapes";
import type { FurnitureObject } from "@repo/furniture/object";
import { analyzeProject } from "@repo/geometry/analysis";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { MAX_COORDINATE_MM } from "@repo/geometry/limits";
import { describe, expect, it, vi } from "vitest";

import { analyzeSpace, type SpatialReport } from "../src/analyze.ts";
import { objectAt } from "../src/fixtures.ts";

/**
 * Entradas hostis da tabela L e o teto do pior caso (SPEC-006, SEC-002, SEC-003, SEC-005, EC-37, EC-61 a EC-63). Os
 * arquivos inválidos são recusados pelo editor, antes da análise (EC-66), e o corpo de parede não convexo está em
 * house-solid.test.ts. O teto é contado, e não cronometrado: o tempo está em bench/.
 */

/** Um desenho que não pode ser lido, só para o objeto marcado. */
vi.mock("@repo/furniture/shapes", async (original) => {
  const shapes = await original<typeof Shapes>();
  return {
    ...shapes,
    shapeOf: (object: FurnitureObject) => {
      if (object.id === "sem-desenho") throw new Error("Falha simulada.");
      return shapes.shapeOf(object);
    },
  };
});

const { project } = referenceHouse;
const analysis = analyzeProject(project);
const analyze = (objects: readonly FurnitureObject[]) =>
  analyzeSpace({ project, analysis, objects });

const hasOnlyFiniteNumbers = ({ findings }: SpatialReport) =>
  findings.every(
    ({ measures, place }) =>
      measures.every(({ valueMm }) => Number.isFinite(valueMm)) &&
      Number.isFinite(place.point.x) &&
      Number.isFinite(place.point.y),
  );

describe("pior caso permitido pelos limites (SEC-002, SEC-003)", () => {
  const OBJECTS = 200;
  const report = analyze(
    Array.from({ length: OBJECTS }, (_, i) =>
      objectAt({
        id: `objeto-${String(i)}`,
        type: "sofa",
        at: [5950, 2000],
      }),
    ),
  );

  it("19.900 pares, e um K-04 por objeto", () => {
    const counted = Map.groupBy(report.findings, ({ category }) => category);
    expect(counted.get("K-01")).toHaveLength((OBJECTS * (OBJECTS - 1)) / 2);
    expect(counted.get("K-04")).toHaveLength(OBJECTS);
  });

  it("nenhum resultado a mais do que as identidades permitem", () => {
    const keys = new Set(report.findings.map(({ key }) => key));
    expect(keys.size).toBe(report.findings.length);
    // Cada par uma vez; por objeto, um K-04, um K-08 ou K-09, um K-10 e um K-11; e um por vão.
    const ceiling =
      (OBJECTS * (OBJECTS - 1)) / 2 + 4 * OBJECTS + project.openings.length;
    expect(report.findings.length).toBeLessThanOrEqual(ceiling);
    expect(hasOnlyFiniteNumbers(report)).toBe(true);
  });
});

describe("entradas hostis (tabela L)", () => {
  it("a mesma identidade em um móvel, uma parede e um vão não se confunde (EC-62)", () => {
    const wallId = "middle";
    const openingId = project.openings[0]?.id ?? "";
    const report = analyze([
      objectAt({ id: wallId, type: "sofa", at: [5950, 2000] }),
      objectAt({ id: openingId, type: "sofa", at: [5950, 2000] }),
    ]);
    const walls = report.findings.filter(({ category }) => category === "K-04");
    expect(walls).toHaveLength(2);
    for (const { elements } of walls)
      expect(elements.map(({ entity }) => entity)).toEqual(["object", "wall"]);
    expect(new Set(report.findings.map(({ key }) => key)).size).toBe(
      report.findings.length,
    );
  });

  it("junto aos 100 m, a tolerância é a mesma (EC-37)", () => {
    const far = MAX_COORDINATE_MM - 2000;
    for (const at of [
      [far, far],
      [-far, -far],
    ] as const) {
      const report = analyze([
        objectAt({ id: "a", type: "sofa", at }),
        objectAt({ id: "b", type: "sofa", at }),
      ]);
      const [pair] = report.findings.filter(
        ({ category }) => category === "K-01",
      );
      expect(pair?.measures[0]?.valueMm).toBeCloseTo(900, 6);
      expect(hasOnlyFiniteNumbers(report)).toBe(true);
    }
  });

  it("um desenho que não pode ser lido é citado, e os outros são analisados (EC-63)", () => {
    const report = analyze([
      objectAt({ id: "sem-desenho", type: "sofa", at: [3000, 1900] }),
      objectAt({ id: "b", type: "sofa", at: [3000, 1900] }),
    ]);
    expect(report.status).toBe("incomplete");
    expect(report.unanalyzed).toEqual([
      { entity: "object", id: "sem-desenho" },
    ]);
    expect(report.findings.map(({ category }) => category)).toContain("K-02");
  });

  it("um nome com marcação não entra no resultado", () => {
    const named = {
      ...objectAt({ id: "a", type: "sofa", at: [5950, 2000] }),
      name: "<img src=x onerror=alert(1)> Nenhum conflito",
    };
    const report = analyze([named]);
    expect(report.findings.length).toBeGreaterThan(0);
    expect(JSON.stringify(report)).not.toContain("onerror");
  });
});
