import { analyzeProject } from "@repo/geometry/analysis";
import type { Project } from "@repo/geometry/project";
import { describe, expect, it } from "vitest";
import { analyzeSpace } from "../analyze.ts";
import { objectAt, type OpeningCase, openingCases } from "../fixtures.ts";

const reportOfCase = ({ project, objects }: OpeningCase) =>
  analyzeSpace({ project, analysis: analyzeProject(project), objects });

const namesOpening = ({
  elements,
}: {
  elements: readonly { entity: string }[];
}) => elements.some(({ entity }) => entity === "opening");

const near = (value: number) => expect.closeTo(value, 2) as number;

const caseNamed = (part: string) => {
  const test = openingCases.find(({ name }) => name.includes(part));
  if (!test) throw new Error(`Sem o caso ${part}.`);
  return test;
};

describe("móveis em vãos (FR-060 a FR-064, tabela F)", () => {
  it.each(openingCases)("$name", (test) => {
    const report = reportOfCase(test);
    expect(
      report.findings
        .filter(namesOpening)
        .map(({ category, elements, measures, extent }) => ({
          category,
          elements,
          measures,
          extent,
        })),
    ).toEqual(
      test.expected.map(
        ({ category, opening, objects, freeWidthMm, extent, occupiedMm }) => {
          const openingRef = { entity: "opening", id: opening };
          const refs = objects.map((id) => ({ entity: "object", id }));
          return {
            category,
            // Um par traz o objeto antes do vão; um resultado do vão, o vão antes dos objetos.
            elements:
              category === "K-05" || category === "K-06"
                ? [openingRef, ...refs]
                : [...refs, openingRef],
            measures: [
              ...(freeWidthMm === undefined
                ? []
                : [{ name: "freeWidth", valueMm: near(freeWidthMm) }]),
              ...(occupiedMm === undefined
                ? []
                : [
                    { name: "occupiedWidth", valueMm: near(occupiedMm[0]) },
                    { name: "occupiedHeight", valueMm: near(occupiedMm[1]) },
                  ]),
            ],
            extent,
          };
        },
      ),
    );
    expect(
      report.findings
        .filter(({ category }) => category === "K-04")
        .map(({ elements, measures }) => ({
          ids: elements.map(({ id }) => id),
          measures: measures.map(({ valueMm }) => valueMm),
        })),
    ).toEqual(
      test.walls.map(({ object, walls }) => ({
        ids: [object, ...walls.map(({ id }) => id)],
        measures: walls.map(({ separationMm }) => near(separationMm ?? 0)),
      })),
    );
    expect(report.unanalyzed.map(({ id }) => id)).toEqual(test.unanalyzed);
  });

  it("o K-05 é do vão: a identidade não muda com quem o ocupa (FR-060, FR-111)", () => {
    const test = caseNamed("duas mesas");
    const keys = (objects: OpeningCase["objects"]) =>
      reportOfCase({ ...test, objects })
        .findings.filter(({ category }) => category === "K-05")
        .map(({ key }) => key);
    expect(keys(test.objects.slice(0, 1))).toEqual(keys(test.objects));
    expect(keys(test.objects.toReversed())).toEqual(keys(test.objects));
  });

  it("um tapete no chão não diminui a largura livre de quem ocupa o vão (FR-063)", () => {
    const test = caseNamed("duas mesas");
    const table = test.objects[0];
    const [rug] = caseNamed("tapete no chão").objects;
    if (!table || !rug) throw new Error("Sem objetos.");
    const { findings } = reportOfCase({ ...test, objects: [table, rug] });
    expect(
      findings.filter(namesOpening).map(({ category, elements, measures }) => ({
        category,
        ids: elements.map(({ id }) => id),
        measures: measures.map(({ valueMm }) => valueMm),
      })),
    ).toEqual([
      { category: "K-05", ids: ["laundry-passage", "mesa-1"], measures: [450] },
      { category: "K-12", ids: ["tapete", "laundry-passage"], measures: [] },
    ]);
  });

  it("mover a porta para cima do móvel troca a parede pelo vão (EC-41)", () => {
    const test = caseNamed("sofá sob o peitoril");
    // Um armário dentro da parede `middle`, longe da porta: de y 2000 a 2800.
    const cabinet = objectAt({
      id: "armario",
      type: "cabinet",
      at: [5950, 2400],
      rotation: 90,
    });
    const categories = (project: Project) =>
      reportOfCase({ ...test, project, objects: [cabinet] }).findings.map(
        ({ category }) => category,
      );
    expect(categories(test.project)).toEqual(["K-04"]);
    const moved: Project = {
      ...test.project,
      openings: test.project.openings.map((opening) =>
        opening.id === "bedroom-door"
          ? { ...opening, offset: { ...opening.offset, value: 2075 } }
          : opening,
      ),
    };
    expect(categories(moved)).toEqual(["K-05"]);
  });
});
