import { analyzeProject } from "@repo/geometry/analysis";
import { diagonalRoom } from "@repo/geometry/fixtures/rooms";
import type { Project } from "@repo/geometry/project";
import { describe, expect, it } from "vitest";
import {
  EMPTY_BUDGET,
  type Material,
  type Paint,
  type StretchRef,
  type WallApplication,
} from "./budget.ts";
import { calculateBudget, type MaterialReport } from "./calculate.ts";
import { consolidate } from "./consolidate.ts";
import { MAX_MATERIALS, MAX_PACKAGES, MAX_PRICE_CENTS } from "./limits.ts";
import {
  CASE_A,
  CASE_E,
  CASE_J,
  HOUSES,
  KITCHEN_STRETCHES,
  LIVING_STRETCHES,
  paintA,
  paintByPackage,
} from "./fixtures.ts";

const BOTH_ROOMS = [...LIVING_STRETCHES, ...KITCHEN_STRETCHES];
const SOUTH_OUTSIDE: StretchRef = {
  wallId: "south",
  side: "right",
  roomId: null,
};

const apply = (
  material: Material,
  stretches: readonly StretchRef[],
): WallApplication[] =>
  stretches.map((stretch) => ({ ...stretch, materialId: material.id }));

function calculate(
  materials: readonly Material[],
  walls: readonly WallApplication[],
  project: Project = HOUSES.houseF,
) {
  return calculateBudget({
    project,
    analysis: analyzeProject(project),
    budget: { ...EMPTY_BUDGET, materials, walls },
    objects: [],
  });
}

/** Um material já calculado, com as bases dadas por ambiente, para os casos que são só de divisão e soma. */
function priced(
  costCents: number,
  areas: readonly (readonly [string | null, number])[],
  materialId = "material-1",
): Omit<MaterialReport, "split"> {
  return {
    materialId,
    type: "paint",
    status: "calculated",
    missing: [],
    bases: areas.map(([roomId, areaMm2], index) => ({
      kind: "stretch",
      wallId: `wall-${String(index)}`,
      side: "left",
      roomId,
      measure: {
        areaMm2,
        grossAreaMm2: areaMm2,
        openingAreaMm2: 0,
        isReviewed: true,
      },
      divergences: [],
    })),
    leftOut: [],
    areaMm2: areas.reduce((sum, [, areaMm2]) => sum + areaMm2, 0),
    quantity: null,
    costCents,
  };
}

const room = (roomId: string, costCents: number | null, pendingCount = 0) => ({
  kind: "room",
  roomId,
  costCents,
  pendingCount,
});
const outside = (costCents: number | null, pendingCount = 0) => ({
  kind: "exterior",
  roomId: null,
  costCents,
  pendingCount,
});

describe("E — consolidação e divisão", () => {
  it("E1 (M-02, M-04): uma compra, dividida entre a sala e a cozinha", () => {
    const report = calculate([paintA], apply(paintA, BOTH_ROOMS));
    const [material] = report.materials;
    expect(material?.quantity?.needed).toBeCloseTo(CASE_E.e1.liters, 6);
    expect(material?.quantity?.packages).toBe(CASE_E.e1.packages);
    expect(material?.quantity?.leftover).toBeCloseTo(
      CASE_E.e1.leftoverLiters,
      6,
    );
    expect(material?.costCents).toBe(CASE_E.e1.costCents);
    expect(material?.split).toEqual([
      { roomId: "kitchen", cents: CASE_E.e1.split.kitchen },
      { roomId: "living", cents: CASE_E.e1.split.living },
    ]);
    expect(report.places).toEqual([
      room("kitchen", CASE_E.e1.split.kitchen),
      room("living", CASE_E.e1.split.living),
    ]);
    expect(report.categories).toEqual([
      { category: "paint", costCents: CASE_E.e1.costCents, pendingCount: 0 },
    ]);
    expect(report.knownTotalCents).toBe(CASE_E.e1.costCents);
    expect(report.pending).toEqual([]);
    expect(report.state).toBe("priced");
  });

  it("E2 (M-03, EC-21): nomes iguais não se juntam", () => {
    const second: Paint = { ...paintA, id: "material-2" };
    const report = calculate(
      [paintA, second],
      [...apply(paintA, LIVING_STRETCHES), ...apply(second, KITCHEN_STRETCHES)],
    );
    expect(report.materials.map(({ quantity }) => quantity?.packages)).toEqual([
      CASE_E.e2.living,
      CASE_E.e2.kitchen,
    ]);
    // 3 + 2 latas de R$ 95,00.
    expect(report.knownTotalCents).toBe(47_500);
  });

  it("E3: o centavo que sobra vai para a primeira identidade", () => {
    const report = consolidate([
      priced(CASE_E.e3.totalCents, [
        ["c", 1_000_000],
        ["a", 1_000_000],
        ["b", 1_000_000],
      ]),
    ]);
    expect(report.materials[0]?.split).toEqual(
      ["a", "b", "c"].map((roomId, index) => ({
        roomId,
        cents: CASE_E.e3.split[index],
      })),
    );
  });

  it("E4 (M-10): dois para um numa lata só", () => {
    const report = consolidate([
      priced(CASE_A.a3.costCents, [
        ["a", 2_000_000],
        ["b", 1_000_000],
      ]),
    ]);
    expect(report.places.map(({ costCents }) => costCents)).toEqual(
      CASE_E.e4.split,
    );
  });

  it("E5: o lado de fora entra na compra e vem por último", () => {
    const report = calculate(
      [paintA],
      apply(paintA, [SOUTH_OUTSIDE, ...LIVING_STRETCHES]),
    );
    const [material] = report.materials;
    expect(material?.areaMm2).toBeCloseTo(CASE_E.e5.areaMm2, 2);
    expect(material?.quantity?.needed).toBeCloseTo(CASE_E.e5.liters, 6);
    expect(material?.quantity?.packages).toBe(CASE_E.e5.packages);
    expect(material?.costCents).toBe(CASE_E.e5.costCents);
    expect(report.places).toEqual([
      room("living", CASE_E.e5.split.living),
      outside(CASE_E.e5.split.outside),
    ]);
  });
});

describe("M — exemplos da spec, na tinta", () => {
  it("M-01: 32 m², 2 demãos", () => {
    const stretches: StretchRef[] = ["south", "east", "north", "west"].map(
      (wallId) => ({ wallId, side: "left", roomId: "room" }),
    );
    const report = calculate([paintA], apply(paintA, stretches), HOUSES.square);
    expect(report.knownTotalCents).toBe(CASE_A.a1.costCents);
    expect(report.places).toEqual([room("room", CASE_A.a1.costCents)]);
  });

  it("M-05: tinta acabada, por lata, sem multiplicar demãos", () => {
    const report = calculate(
      [paintByPackage],
      apply(paintByPackage, BOTH_ROOMS),
    );
    expect(report.materials[0]?.quantity?.packages).toBe(CASE_A.a4.packages);
    // 2 latas de R$ 95,00.
    expect(report.knownTotalCents).toBe(19_000);
  });
});

describe("J — precisão na consolidação", () => {
  it("J4: parede diagonal, trechos em qualquer ordem", () => {
    const stretches: StretchRef[] = [
      "south",
      "east",
      "diagonal",
      "north",
      "west",
    ].map((wallId) => ({ wallId, side: "left", roomId: "room" }));
    const walls = apply(paintA, stretches);
    const expected = calculate([paintA], walls, diagonalRoom.project);
    expect(expected.materials[0]?.status).toBe("calculated");
    for (const order of [
      walls.toReversed(),
      [...walls.slice(2), ...walls.slice(0, 2)],
    ])
      expect(calculate([paintA], order, diagonalRoom.project)).toEqual(
        expected,
      );
  });

  it("J5: a maior soma de materiais é exata", () => {
    const report = consolidate(
      Array.from({ length: 100 }, (_, index) =>
        priced(
          100_000 * 99_999_999,
          [["room", 1e12]],
          `material-${String(index + 1)}`,
        ),
      ),
    );
    // Os 200 preços de objetos do J5 entram na T090.
    const materialsOnly = CASE_J.j5.totalCents - 200 * 99_999_999;
    expect(materialsOnly).toBe(999_999_990_000_000);
    expect(report.knownTotalCents).toBe(materialsOnly);
    expect(report.categories[0]?.costCents).toBe(materialsOnly);
    expect(report.places[0]?.costCents).toBe(materialsOnly);
  });

  it("J15: a E1 é igual em qualquer ordem de aplicação", () => {
    const walls = apply(paintA, BOTH_ROOMS);
    const expected = calculate([paintA], walls);
    for (const order of [
      walls.toReversed(),
      apply(paintA, [...KITCHEN_STRETCHES, ...LIVING_STRETCHES]),
      [...walls.slice(3), ...walls.slice(0, 3)],
    ])
      expect(calculate([paintA], order)).toEqual(expected);
  });
});

describe("total, pendências e situação", () => {
  const second: Paint = { ...paintA, id: "material-2" };
  const noPrice: Paint = Object.fromEntries(
    Object.entries(second).filter(([field]) => field !== "priceCents"),
  ) as unknown as Paint;

  it("sem material aplicado: vazio, e nunca zero", () => {
    const report = calculate([paintA], []);
    expect(report).toMatchObject({
      state: "empty",
      knownTotalCents: null,
      categories: [],
      places: [],
      pending: [],
    });
  });

  it("só o que não tem preço: nenhum custo conhecido", () => {
    const report = calculate([noPrice], apply(noPrice, LIVING_STRETCHES));
    expect(report.state).toBe("pending");
    expect(report.knownTotalCents).toBeNull();
    expect(report.categories).toEqual([
      { category: "paint", costCents: null, pendingCount: 1 },
    ]);
    expect(report.places).toEqual([room("living", null, 1)]);
    expect(report.pending).toEqual([
      { materialId: "material-2", reason: "no-price", missing: [] },
    ]);
  });

  it("preço zero é um preço (FR-072)", () => {
    const free = { ...paintA, priceCents: 0 };
    const report = calculate([free], apply(free, LIVING_STRETCHES));
    expect(report.state).toBe("priced");
    expect(report.knownTotalCents).toBe(0);
    expect(report.places).toEqual([room("living", 0)]);
  });

  it("o que tem custo soma, e o resto fica como pendência", () => {
    const report = calculate(
      [paintA, noPrice],
      [
        ...apply(paintA, LIVING_STRETCHES),
        ...apply(noPrice, KITCHEN_STRETCHES),
      ],
    );
    expect(report.state).toBe("pending");
    expect(report.knownTotalCents).toBe(report.materials[0]?.costCents);
    expect(report.places).toEqual([
      room("kitchen", null, 1),
      room("living", 28_500),
    ]);
  });

  it("parâmetro e preço que faltam são duas pendências, nessa ordem", () => {
    const bare: Material = { id: "material-1", type: "paint", name: "Tinta" };
    const report = calculate([bare], apply(bare, LIVING_STRETCHES));
    expect(report.pending.map(({ reason }) => reason)).toEqual([
      "missing-parameter",
      "no-price",
    ]);
    expect(report.pending[0]?.missing).toEqual(report.materials[0]?.missing);
  });

  it("superfície sem medida deixa o material fora do total", () => {
    const report = calculate(
      [paintA],
      apply(paintA, [
        ...LIVING_STRETCHES,
        { wallId: "gone", side: "left", roomId: "living" },
      ]),
    );
    expect(report.knownTotalCents).toBeNull();
    expect(report.pending).toEqual([
      { materialId: "material-1", reason: "unmeasured-surface", missing: [] },
    ]);
  });

  it("quantidade grande demais é pendência", () => {
    // 62,22 m², 10 demãos e 100% de margem, a 0,01 m² por lata: 124.440 latas.
    const thirsty: Paint = {
      ...paintA,
      yieldMm2: 10_000,
      yieldPer: "package",
      coats: 10,
      marginPerMille: 1_000,
    };
    const report = calculate([thirsty], apply(thirsty, BOTH_ROOMS));
    expect(report.materials[0]?.status).toBe("too-many");
    expect(report.pending.map(({ reason }) => reason)).toEqual(["too-many"]);
  });

  it("um tipo ainda não calculado nunca conta como preço completo", () => {
    const report = calculateBudget({
      project: HOUSES.houseF,
      analysis: analyzeProject(HOUSES.houseF),
      budget: {
        ...EMPTY_BUDGET,
        materials: [
          { id: "material-1", type: "floor", name: "Piso", priceCents: 1 },
        ],
        rooms: [{ roomId: "living", materialId: "material-1" }],
      },
      objects: [],
    });
    expect(report.state).toBe("pending");
    expect(report.knownTotalCents).toBeNull();
    expect(report.pending.map(({ reason }) => reason)).toEqual(["not-yet"]);
  });

  it("SEC-006: a soma máxima é exata", () => {
    const most = MAX_PACKAGES * MAX_PRICE_CENTS;
    const report = consolidate(
      Array.from({ length: MAX_MATERIALS }, (_, index) =>
        priced(most, [["living", 1]], `material-${String(index)}`),
      ),
    );
    const exact =
      BigInt(MAX_MATERIALS) * BigInt(MAX_PACKAGES) * BigInt(MAX_PRICE_CENTS);
    expect(exact <= BigInt(Number.MAX_SAFE_INTEGER)).toBe(true);
    expect(BigInt(report.knownTotalCents ?? 0)).toBe(exact);
  });

  it("EC-57: se as partes não somam, nenhum total sai", () => {
    expect(() => consolidate([priced(100, [])])).toThrow();
  });
});
