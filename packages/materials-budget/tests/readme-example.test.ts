import { analyzeProject } from "@repo/geometry/analysis";
import {
  EMPTY_BUDGET,
  checkMaterial,
  nextMaterialId,
} from "@repo/materials-budget/budget";
import { calculateBudget } from "@repo/materials-budget/calculate";
import {
  HOUSES,
  KITCHEN_STRETCHES,
  LIVING_STRETCHES,
} from "@repo/materials-budget/fixtures";
import { parsePrice } from "@repo/materials-budget/input";
import { expect, it } from "vitest";

it("uma tinta na sala e na cozinha da Casa F", () => {
  // O preço digitado vira centavos inteiros.
  const price = parsePrice("R$ 95,00");
  if (!price.ok) throw new Error(price.reason);

  const checked = checkMaterial({
    id: nextMaterialId([]),
    type: "paint",
    name: "Tinta branca",
    yieldMm2: 10_000_000, // 10 m² por litro
    yieldPer: "liter",
    yieldBasis: "coat",
    coats: 2,
    contentMl: 3_600,
    marginPerMille: 100, // 10%
    priceCents: price.value,
  });
  if (!checked.ok) throw new Error(checked.problem.kind);
  const { material } = checked;

  const project = HOUSES.houseF;
  const report = calculateBudget({
    project,
    analysis: analyzeProject(project),
    budget: {
      ...EMPTY_BUDGET,
      materials: [material],
      walls: [...LIVING_STRETCHES, ...KITCHEN_STRETCHES].map((stretch) => ({
        ...stretch,
        materialId: material.id,
      })),
    },
    objects: [],
  });

  // Uma só compra para os dois ambientes, dividida na proporção das áreas.
  expect(report.materials[0]?.quantity?.packages).toBe(4);
  expect(report.knownTotalCents).toBe(38_000);
  expect(report.places.map((place) => [place.roomId, place.costCents])).toEqual(
    [
      ["kitchen", 15_427],
      ["living", 22_573],
    ],
  );
  expect(report.state).toBe("priced");
});
