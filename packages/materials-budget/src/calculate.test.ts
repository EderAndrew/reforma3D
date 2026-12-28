import { analyzeProject } from "@repo/geometry/analysis";
import { describe, expect, it } from "vitest";
import { EMPTY_BUDGET, type Material, type Paint } from "./budget.ts";
import { calculateBudget } from "./calculate.ts";
import {
  CASE_A,
  HOUSES,
  KITCHEN_STRETCHES,
  LIVING_STRETCHES,
  paintA,
  paintByPackage,
} from "./fixtures.ts";
import type { StretchRef } from "./budget.ts";

const SQUARE: readonly StretchRef[] = ["south", "east", "north", "west"].map(
  (wallId) => ({ wallId, side: "left", roomId: "room" }),
);
const BOTH_ROOMS = [...LIVING_STRETCHES, ...KITCHEN_STRETCHES];

/** O mesmo material sem os campos citados: ausente é o campo que não existe. */
const without = (paint: Paint, ...fields: (keyof Paint)[]): Paint =>
  Object.fromEntries(
    Object.entries(paint).filter(
      ([field]) => !fields.includes(field as keyof Paint),
    ),
  ) as unknown as Paint;

function report(
  material: Material,
  stretches: readonly StretchRef[],
  house: keyof typeof HOUSES = "houseF",
) {
  const project = HOUSES[house];
  const [result] = calculateBudget({
    project,
    analysis: analyzeProject(project),
    budget: {
      ...EMPTY_BUDGET,
      materials: [material],
      walls: stretches.map((stretch) => ({
        ...stretch,
        materialId: material.id,
      })),
    },
    objects: [],
  }).materials;
  if (!result) throw new Error("sem material");
  return result;
}

describe("A — pintura simples", () => {
  it("A1: por demão e por litro", () => {
    const result = report(paintA, SQUARE, "square");
    expect(result.status).toBe("calculated");
    expect(result.areaMm2).toBeCloseTo(CASE_A.a1.areaMm2, 3);
    expect(result.quantity?.unit).toBe("liter");
    expect(result.quantity?.consumed).toBeCloseTo(CASE_A.a1.consumedLiters, 6);
    expect(result.quantity?.needed).toBeCloseTo(CASE_A.a1.liters, 6);
    expect(result.quantity?.packages).toBe(CASE_A.a1.packages);
    expect(result.quantity?.purchased).toBeCloseTo(
      CASE_A.a1.purchasedLiters,
      6,
    );
    expect(result.quantity?.leftover).toBeCloseTo(CASE_A.a1.leftoverLiters, 6);
    expect(result.costCents).toBe(CASE_A.a1.costCents);
  });

  it("A2: margem zero é aceita", () => {
    const result = report({ ...paintA, marginPerMille: 0 }, SQUARE, "square");
    expect(result.quantity?.packages).toBe(CASE_A.a2.packages);
    expect(result.quantity?.leftover).toBeCloseTo(CASE_A.a2.leftoverLiters, 6);
  });

  it("A3: cozinha, 1 demão", () => {
    const result = report({ ...paintA, coats: 1 }, KITCHEN_STRETCHES);
    expect(result.quantity?.consumed).toBeCloseTo(CASE_A.a3.consumedLiters, 6);
    expect(result.quantity?.needed).toBeCloseTo(CASE_A.a3.liters, 6);
    expect(result.quantity?.packages).toBe(CASE_A.a3.packages);
    expect(result.quantity?.leftover).toBeCloseTo(CASE_A.a3.leftoverLiters, 6);
    expect(result.costCents).toBe(CASE_A.a3.costCents);
  });

  it("A4: acabada e por embalagem, sem volume, só embalagens e sem demãos", () => {
    const result = report({ ...paintByPackage, coats: 3 }, BOTH_ROOMS);
    expect(result.areaMm2).toBeCloseTo(CASE_A.a4.areaMm2, 3);
    expect(result.quantity?.unit).toBe("package");
    expect(result.quantity?.packages).toBe(CASE_A.a4.packages);
    expect(result.quantity?.needed).toBeCloseTo((62.22 / 35) * 1.1, 6);
  });

  it("A5: a mesma por demão, 2 demãos", () => {
    const result = report(
      { ...paintByPackage, yieldBasis: "coat", coats: 2 },
      BOTH_ROOMS,
    );
    expect(result.quantity?.packages).toBe(CASE_A.a5.packages);
  });

  it("rendimento por embalagem com volume também diz os litros", () => {
    const result = report({ ...paintByPackage, contentMl: 3_600 }, BOTH_ROOMS);
    expect(result.quantity?.unit).toBe("liter");
    expect(result.quantity?.packages).toBe(CASE_A.a4.packages);
    expect(result.quantity?.purchased).toBeCloseTo(7.2, 6);
  });
});

describe("o que falta", () => {
  it("A6: sem margem, nada é calculado", () => {
    const result = report(without(paintA, "marginPerMille"), SQUARE, "square");
    expect(result.status).toBe("missing");
    expect(result.missing).toEqual(["marginPerMille"]);
    expect(result.quantity).toBeNull();
    expect(result.costCents).toBeNull();
  });

  it("uma tinta só com nome pede o que a quantidade exige", () => {
    const bare: Paint = { id: "material-1", type: "paint", name: "Tinta" };
    expect(report(bare, SQUARE, "square").missing).toEqual([
      "yieldMm2",
      "yieldPer",
      "yieldBasis",
      "marginPerMille",
    ]);
  });

  it("por demão pede as demãos, e por litro pede o conteúdo", () => {
    expect(
      report(without(paintA, "coats", "contentMl"), SQUARE, "square").missing,
    ).toEqual(["coats", "contentMl"]);
  });

  it("sem preço há quantidade, e o custo fica fora", () => {
    const result = report(without(paintA, "priceCents"), SQUARE, "square");
    expect(result.status).toBe("calculated");
    expect(result.quantity?.packages).toBe(2);
    expect(result.costCents).toBeNull();
  });

  it("sem aplicação, o material não é usado", () => {
    const result = report(paintA, []);
    expect(result.status).toBe("unused");
    expect(result.quantity).toBeNull();
    expect(result.costCents).toBeNull();
  });

  it("acima do limite de embalagens, não há número", () => {
    const result = report(
      { ...paintA, yieldMm2: 10_000, contentMl: 10, coats: 10 },
      BOTH_ROOMS,
    );
    expect(result.status).toBe("too-many");
    expect(result.quantity).toBeNull();
    expect(result.costCents).toBeNull();
  });

  it("um tipo ainda não calculado é dito assim, e nunca custa zero", () => {
    const project = HOUSES.houseF;
    const [result] = calculateBudget({
      project,
      analysis: analyzeProject(project),
      budget: {
        ...EMPTY_BUDGET,
        materials: [
          {
            id: "material-1",
            type: "floor",
            name: "Piso",
            coverageMm2: 2_200_000,
            marginPerMille: 100,
            priceCents: 8_500,
          },
        ],
        rooms: [{ roomId: "living", materialId: "material-1" }],
      },
      objects: [],
    }).materials;
    expect(result?.status).toBe("not-yet");
    expect(result?.costCents).toBeNull();
  });
});
