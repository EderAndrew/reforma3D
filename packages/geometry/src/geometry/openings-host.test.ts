import { describe, expect, it } from "vitest";
import { buildOpening, buildProject } from "../fixtures/build.ts";
import { integratedRooms } from "../fixtures/integrated.ts";
import { doorAndWindow, passage } from "../fixtures/openings.ts";
import { analyzeProject } from "../measurement/analyze.ts";
import type { Opening, OpeningType, Project } from "../project/types.ts";

/** Na Fixture H, o limite virtual cruza o eixo de `south` em x = 3.500, ou seja, 3.575 ao longo do eixo. */

const { walls, rooms, virtualBoundaries } = integratedRooms.project;

const withOpenings = (openings: readonly Opening[]): Project =>
  buildProject("h", "Fixture H", walls, rooms, virtualBoundaries, openings);

const TYPES: readonly OpeningType[] = ["door", "window", "passage"];

describe("abertura em limite virtual (EC-40)", () => {
  it.each(TYPES)("recusa %s associada ao limite virtual", (type) => {
    const opening = buildOpening("o", type, "living-kitchen", {
      offsetMm: 1000,
      widthMm: 800,
      heightMm: 2100,
    });
    expect(analyzeProject(withOpenings([opening])).issues).toMatchObject([
      {
        code: "opening.virtual_boundary_host",
        category: "semantic",
        entity: "opening",
        entityId: "o",
        field: "openings[0].wallId",
        details: { virtualBoundaryId: "living-kitchen" },
      },
    ]);
  });

  it("aceita a abertura em parede que passa pelo ponto onde o limite encosta (EC-41)", () => {
    const opening = buildOpening("o", "passage", "south", {
      offsetMm: 3175,
      widthMm: 800,
      heightMm: 2100,
    });
    expect(analyzeProject(withOpenings([opening])).issues).toEqual([]);
  });
});

describe("passagem (FR-076, SC-021)", () => {
  it("segue as regras da porta e nunca vira porta", () => {
    const { project, expected } = passage;
    expect(analyzeProject(project).issues).toEqual([]);
    expect(project.openings.map(({ type }) => type)).toEqual(["passage"]);
    expect(project.openings.filter(({ type }) => type === "door")).toHaveLength(
      expected.doorCount,
    );
  });

  it("os erros mantêm o tipo da passagem", () => {
    const opening = buildOpening("p", "passage", "south", {
      offsetMm: 575,
      widthMm: 900,
      heightMm: 2100,
      elevationMm: 1000,
    });
    const [issue] = analyzeProject(withOpenings([opening])).issues;
    expect(issue?.details.type).toBe("passage");
  });

  it("consultadas por tipo, portas e passagens ficam separadas (US-005 cenário 8)", () => {
    const openings = [
      ...doorAndWindow.project.openings,
      ...passage.project.openings,
    ];
    const byType = Object.groupBy(openings, ({ type }) => type);
    expect(byType.door?.map(({ id }) => id)).toEqual(["door"]);
    expect(byType.passage?.map(({ id }) => id)).toEqual(["passage"]);
  });
});
