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
      // A tabela é sobre pares: o K-10 e o K-11, de um objeto só, estão em height.test.ts.
      const pairs = findings.filter(
        ({ category }) => category !== "K-10" && category !== "K-11",
      );
      expect(
        pairs.map(({ category, elements, measures }) => ({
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
