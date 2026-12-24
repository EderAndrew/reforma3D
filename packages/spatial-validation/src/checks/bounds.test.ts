import { analyzeProject } from "@repo/geometry/analysis";
import { describe, expect, it } from "vitest";
import { analyzeSpace } from "../analyze.ts";
import { type BoundsCase, boundsCases, objectAt } from "../fixtures.ts";
import { roomSolids, roomsUnder } from "../solids/room-solid.ts";
import { objectSolid } from "../solids/object-solid.ts";

const reportOfCase = ({ project, objects }: BoundsCase) =>
  analyzeSpace({ project, analysis: analyzeProject(project), objects });

const ofCategory = (test: BoundsCase, categories: readonly string[]) =>
  reportOfCase(test).findings.filter(({ category }) =>
    categories.includes(category),
  );

const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

describe("limites da casa (FR-070 a FR-077, tabelas G e H)", () => {
  it.each(boundsCases)("$name", (test) => {
    expect(
      ofCategory(test, ["K-08", "K-09"])
        .map(({ category, elements, measures }) => ({
          category,
          elements,
          measures,
        }))
        .sort((a, b) =>
          byText(a.elements[0]?.id ?? "", b.elements[0]?.id ?? ""),
        ),
    ).toEqual(
      test.expected
        .toSorted((a, b) => byText(a.object, b.object))
        .map(({ category, object }) => ({
          category,
          elements: [{ entity: "object", id: object }],
          measures: [],
        })),
    );
    expect(
      ofCategory(test, ["K-04"]).map(({ elements }) =>
        elements.map(({ id }) => id),
      ),
    ).toEqual(test.walls.map(({ object, ids }) => [object, ...ids]));
    expect(reportOfCase(test).unanalyzed.map(({ id }) => id)).toEqual(
      test.unanalyzed,
    );
  });

  it("o relatório diz se os limites foram comparados (EC-36)", () => {
    const limitsOf = (part: string) => {
      const test = boundsCases.find(({ name }) => name.includes(part));
      if (!test) throw new Error(`Sem o caso ${part}.`);
      return reportOfCase(test).limits;
    };
    expect(limitsOf("parede externa: conflito")).toBe("checked");
    expect(limitsOf("sem nenhum ambiente")).toBe("no-rooms");
  });

  it("um objeto sobre o limite virtual ocupa os dois ambientes, sem resultado (FR-073, FR-075)", () => {
    const test = boundsCases.find(({ name }) => name.includes("limite entre"));
    const solid = objectSolid(
      objectAt({ id: "sofa", type: "sofa", at: [3000, 3800] }),
    );
    if (!test || !solid) throw new Error("Sem o caso.");
    expect(reportOfCase(test).findings).toEqual([]);
    expect(
      roomsUnder(solid.volume, roomSolids(analyzeProject(test.project))),
    ).toEqual(["living", "kitchen"]);
  });
});
