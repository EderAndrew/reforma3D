import { analyzeProject, type Analysis } from "@repo/geometry/analysis";
import type { Project } from "@repo/geometry/project";
import { describe, expect, it } from "vitest";
import { EMPTY_BUDGET, type StretchRef } from "./budget.ts";
import { calculateBudget } from "./calculate.ts";
import {
  CASE_B,
  CASE_B9_PER_ROOM,
  HOUSE_F_AREAS,
  HOUSES,
  LIVING_STRETCHES,
  paintA,
  type PaintCase,
} from "./fixtures.ts";

const SECOND = { ...paintA, id: "material-2", name: "Outra" };

function calculate(
  project: Project,
  stretches: readonly StretchRef[],
  analysis: Analysis = analyzeProject(project),
  others: readonly StretchRef[] = [],
) {
  const [first, second] = calculateBudget({
    project,
    analysis,
    budget: {
      ...EMPTY_BUDGET,
      materials: [paintA, SECOND],
      walls: [
        ...stretches.map((item) => ({ ...item, materialId: paintA.id })),
        ...others.map((item) => ({ ...item, materialId: SECOND.id })),
      ],
    },
    objects: [],
  }).materials;
  if (!first || !second) throw new Error("sem material");
  return { first, second };
}

const leftOutMm2 = (leftOut: readonly { areaMm2: number | null }[]) =>
  leftOut.reduce((sum, { areaMm2 }) => sum + (areaMm2 ?? 0), 0);

describe("B — pintura com aberturas e lados", () => {
  it.each(Object.entries<PaintCase>(CASE_B))("%s", (_, expected) => {
    const { first } = calculate(HOUSES[expected.house], expected.stretches);
    expect(first.status).toBe("calculated");
    expect(first.areaMm2).toBeCloseTo(expected.areaMm2, 2);
    expect(leftOutMm2(first.leftOut)).toBeCloseTo(expected.leftOutMm2, 2);
    if (expected.liters !== undefined)
      expect(first.quantity?.needed).toBeCloseTo(expected.liters, 6);
    if (expected.packages !== undefined)
      expect(first.quantity?.packages).toBe(expected.packages);
    if (expected.leftoverLiters !== undefined)
      expect(first.quantity?.leftover).toBeCloseTo(expected.leftoverLiters, 6);
    if (expected.costCents !== undefined)
      expect(first.costCents).toBe(expected.costCents);
  });

  it("B2: um trecho de dois pedaços é um item, com bruta e aberturas", () => {
    const { first } = calculate(HOUSES.houseF, CASE_B.b2.stretches);
    expect(first.bases).toHaveLength(1);
    expect(first.bases[0]?.measure?.grossAreaMm2).toBeCloseTo(
      HOUSE_F_AREAS.southLiving.gross,
      2,
    );
    expect(first.bases[0]?.measure?.openingAreaMm2).toBeCloseTo(
      HOUSE_F_AREAS.southLiving.openings,
      2,
    );
  });

  it("B7: tintas diferentes nos dois lados deixam a ponta fora das duas", () => {
    const { first, second } = calculate(
      HOUSES.houseF,
      [{ wallId: "partition", side: "left", roomId: "living" }],
      undefined,
      [{ wallId: "partition", side: "right", roomId: "living" }],
    );
    for (const result of [first, second]) {
      expect(result.areaMm2).toBeCloseTo(HOUSE_F_AREAS.partitionFace, 2);
      expect(leftOutMm2(result.leftOut)).toBeCloseTo(
        HOUSE_F_AREAS.partitionEnd,
        2,
      );
    }
  });

  it("B9: cada metade da ponta no próprio ambiente", () => {
    const { first } = calculate(HOUSES.splitByPartition, CASE_B.b9.stretches);
    for (const roomId of ["west-room", "east-room"]) {
      const own = first.bases.filter((base) => base.roomId === roomId);
      expect(own.map(({ kind }) => kind)).toEqual(["stretch", "free-end"]);
      expect(own[0]?.measure?.areaMm2).toBeCloseTo(CASE_B9_PER_ROOM.face, 2);
      expect(own[1]?.measure?.areaMm2).toBeCloseTo(CASE_B9_PER_ROOM.halfEnd, 2);
    }
  });

  it("o lado de fora não entra sozinho, e cada lado conta uma vez", () => {
    const { first } = calculate(HOUSES.houseF, LIVING_STRETCHES);
    expect(first.bases.every(({ roomId }) => roomId === "living")).toBe(true);
    const keys = first.bases.map((base) =>
      [base.kind, base.wallId, base.side, base.roomId].join(),
    );
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("a ordem das aplicações não muda nada", () => {
    expect(
      calculate(HOUSES.houseF, LIVING_STRETCHES.toReversed()).first,
    ).toEqual(calculate(HOUSES.houseF, LIVING_STRETCHES).first);
  });

  it("SC-001: as medidas são as da análise, sem novo desconto", () => {
    const analysis = analyzeProject(HOUSES.houseF);
    const { first } = calculate(HOUSES.houseF, LIVING_STRETCHES, analysis);
    for (const base of first.bases.filter(({ kind }) => kind === "stretch")) {
      const pieces = analysis.surfaces.filter(
        (surface) =>
          surface.wallId === base.wallId &&
          surface.side === base.side &&
          surface.space.kind === "room" &&
          surface.space.roomId === base.roomId,
      );
      expect(base.measure?.areaMm2).toBe(
        pieces.reduce(
          (sum, piece) => sum + (piece.available ? piece.netAreaMm2 : 0),
          0,
        ),
      );
    }
  });
});

describe("medidas que não valem a mesma coisa", () => {
  const project = HOUSES.houseF;
  const analysis = analyzeProject(project);
  const south = [{ wallId: "south", side: "left", roomId: "living" }] as const;
  const west = [{ wallId: "west", side: "left", roomId: "living" }] as const;

  const change = (
    change: (
      surface: Analysis["surfaces"][number],
    ) => Analysis["surfaces"][number],
  ): Analysis => ({
    ...analysis,
    surfaces: analysis.surfaces.map((surface) =>
      surface.wallId === "west" ? change(surface) : surface,
    ),
  });

  it("EC-01: área zero é consumo zero, e não pendência", () => {
    const zero = change((surface) =>
      surface.available ? { ...surface, netAreaMm2: 0 } : surface,
    );
    const { first } = calculate(project, west, zero);
    expect(first.status).toBe("calculated");
    expect(first.quantity?.packages).toBe(0);
    expect(first.costCents).toBe(0);
  });

  it("FR-034: superfície sem medida deixa o material parcial e sem custo", () => {
    const unmeasured = change(({ wallId, kind, side, space, start, end }) => ({
      wallId,
      kind,
      side,
      space,
      start,
      end,
      available: false,
      causes: [],
    }));
    const { first } = calculate(project, [...south, ...west], unmeasured);
    expect(first.status).toBe("partial");
    expect(first.areaMm2).toBeCloseTo(HOUSE_F_AREAS.southLiving.net, 2);
    expect(first.quantity?.packages).toBe(1);
    expect(first.costCents).toBeNull();
    expect(
      first.bases.find(({ wallId }) => wallId === "west")?.measure,
    ).toBeNull();

    const nothing = calculate(project, west, unmeasured).first;
    expect(nothing.status).toBe("partial");
    expect(nothing.quantity).toBeNull();
  });

  it("um trecho que a análise não tem também é sem medida", () => {
    const { first } = calculate(project, [
      { wallId: "south", side: "left", roomId: "kitchen" },
    ]);
    expect(first.status).toBe("partial");
  });

  it("medida não revisada é dita na base", () => {
    const unreviewed = change((surface) =>
      surface.available
        ? { ...surface, confirmed: { ...surface.confirmed, net: false } }
        : surface,
    );
    const { first } = calculate(project, [...south, ...west], unreviewed);
    expect(
      first.bases.map((base) => [base.wallId, base.measure?.isReviewed]),
    ).toEqual([
      ["south", true],
      ["west", false],
    ]);
  });

  it("cota divergente do ambiente vai com os dois valores", () => {
    const { first } = calculate(HOUSES.dimensioned, [
      { wallId: "east", side: "left", roomId: "room" },
    ]);
    expect(first.bases[0]?.divergences).toEqual([
      { dimensionId: "length", declaredMm: 5_050, calculatedMm: 5_000 },
    ]);
  });
});
