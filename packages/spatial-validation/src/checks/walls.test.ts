import { analyzeProject } from "@repo/geometry/analysis";
import { describe, expect, it } from "vitest";
import { analyzeSpace } from "../analyze.ts";
import { objectAt, type WallCase, wallCases } from "../fixtures.ts";
import { slabOf, type Stretch } from "../planar/escape.ts";
import { type Extent, pieceOf } from "../planar/piece.ts";
import { type HouseSolid, houseSolid } from "../solids/house-solid.ts";
import { objectSolid } from "../solids/object-solid.ts";
import { wallFindings } from "./walls.ts";

const reportOfCase = ({ project, objects }: WallCase) =>
  analyzeSpace({ project, analysis: analyzeProject(project), objects });

const found = (test: WallCase) =>
  reportOfCase(test).findings.filter(({ category }) =>
    ["K-02", "K-04"].includes(category),
  );

describe("móveis e paredes (FR-050, FR-051, tabela E)", () => {
  it.each(wallCases)("$name", (test) => {
    expect(
      found(test).map(({ category, elements, measures }) => ({
        category,
        elements,
        measures,
      })),
    ).toEqual(
      test.expected.map(({ category, object, walls }) => ({
        category,
        elements: [
          { entity: "object", id: object },
          ...walls.map(({ id }) => ({ entity: "wall", id })),
        ],
        measures: walls.flatMap(({ id, separationMm }) =>
          separationMm === undefined
            ? []
            : [
                {
                  name: "separation",
                  valueMm: expect.closeTo(separationMm, 2) as number,
                  of: { entity: "wall", id },
                },
              ],
        ),
      })),
    );
    expect(reportOfCase(test).unanalyzed.map(({ id }) => id)).toEqual(
      test.unanalyzed,
    );
  });

  it("o caso de corpo não convexo é mesmo dividido em várias peças (R-03)", () => {
    const test = wallCases.find(({ name }) => name.includes("não convexo"));
    if (!test) throw new Error("Sem o caso não convexo.");
    const { walls } = houseSolid(test.project, analyzeProject(test.project));
    expect(
      walls.find(({ wallId }) => wallId === "a")?.pieces.length,
    ).toBeGreaterThan(1);
  });

  it("um limite virtual não é parede (US-002, cenário 4; SC-005)", () => {
    const [first] = wallCases;
    if (!first) throw new Error("Sem casos.");
    // Sobre o limite entre a sala e a cozinha, em y = 3800.
    const sofa = objectAt({ id: "sofa", type: "sofa", at: [3000, 3800] });
    expect(found({ ...first, objects: [sofa] })).toEqual([]);
  });

  it("o K-04 é um por objeto, com a identidade dele só, e não muda com a ordem das paredes (FR-111)", () => {
    const corner = wallCases.find(({ name }) => name.includes("canto"));
    if (!corner) throw new Error("Sem o caso do canto.");
    const reversed = {
      ...corner,
      project: {
        ...corner.project,
        walls: corner.project.walls.toReversed(),
      },
    };
    const [one, two] = [found(corner), found(reversed)];
    expect(one.map(({ key }) => key)).toEqual([
      JSON.stringify(["K-04", "object", "armario"]),
    ]);
    expect(two.map(({ key, elements }) => [key, elements])).toEqual(
      one.map(({ key, elements }) => [key, elements]),
    );
  });
});

const whole: Extent = { baseMm: 0, topMm: 2700 };

/** Uma parede de y = −100 a 0, dividida em peças nas posições pedidas, como um corpo que não é convexo. */
function houseSplitAt(...borders: readonly number[]): HouseSolid {
  const ends = [0, ...borders, 2000];
  const stretches = ends.slice(1).map((to, i): Stretch & Extent => {
    const from = ends[i] ?? 0;
    return {
      core: [
        { x: from, y: -100 },
        { x: to, y: -100 },
        { x: to, y: 0 },
        { x: from, y: 0 },
      ],
      axis: { origin: { x: 0, y: -50 }, dx: 1, dy: 0 },
      fromMm: -Infinity,
      toMm: Infinity,
      ...whole,
    };
  });
  const pieces = stretches.map((stretch) => pieceOf(slabOf(stretch), whole));
  return {
    walls: [{ wallId: "parede", pieces, sides: [], stretches }],
    openings: [],
    unanalyzed: [],
  };
}

/** Só o canto de um armário girado 45° entra na parede, `depthMm` para dentro, em x = 1000. */
function cornerInto(depthMm: number) {
  // Meia diagonal da projeção de 800 × 550: (400 + 275) / √2, do centro ao canto mais baixo.
  const reach = 675 / Math.SQRT2;
  const solid = objectSolid(
    objectAt({
      id: "armario",
      type: "cabinet",
      // O canto mais baixo fica em x do centro + 125 / √2.
      at: [1000 - 125 / Math.SQRT2, reach - depthMm],
      rotation: 45,
    }),
  );
  if (!solid) throw new Error("Sem o sólido do armário.");
  return { solid: { ...solid, parts: [solid.volume] }, roomIds: [] };
}

describe("a emenda entre duas peças da mesma parede (R-03)", () => {
  it("cruza pelo total, mesmo sem passar de 1 mm em nenhuma das duas", () => {
    const { findings } = wallFindings([cornerInto(1.3)], houseSplitAt(1000));
    expect(findings.map(({ category }) => category)).toEqual(["K-04"]);
    expect(findings[0]?.measures[0]?.valueMm).toBeCloseTo(1.3, 3);
  });

  it("não cruza quando o total não passa de 1 mm", () => {
    expect(
      wallFindings([cornerInto(0.9)], houseSplitAt(1000)).findings,
    ).toEqual([]);
  });

  it("não há conflito com partes que não tocam a parede, mesmo com o volume dentro dela", () => {
    const { solid } = cornerInto(50);
    const above = { ...solid.volume, baseMm: 3000, topMm: 3100 };
    const placed = { solid: { ...solid, parts: [above] }, roomIds: [] };
    expect(wallFindings([placed], houseSplitAt(1000)).findings).toEqual([]);
  });
});
