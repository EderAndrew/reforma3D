import { analyzeProject } from "@repo/geometry/analysis";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { describe, expect, it } from "vitest";
import { analyzeSpace } from "../analyze.ts";
import { verticalCases } from "../fixtures.ts";

const { project } = referenceHouse;
const analysis = analyzeProject(project);

/** Tabelas D e I de contracts/fixtures.md (FR-040, SC-003, EC-10 a EC-12, EC-16). */
describe("alturas e sobreposições intencionais", () => {
  it.each(verticalCases.map((item) => [item.name, item] as const))(
    "%s",
    (_name, { objects, expected }) => {
      const { findings, status } = analyzeSpace({ project, analysis, objects });
      expect(status).toBe("complete");
      expect(
        findings.map(({ category, elements, measures }) => ({
          category,
          between: elements.map(({ id }) => id),
          separationMm: measures.find(({ name }) => name === "separation")
            ?.valueMm,
          sharedHeightMm: measures.find(({ name }) => name === "sharedHeight")
            ?.valueMm,
        })),
      ).toEqual(expected);
    },
  );
});
