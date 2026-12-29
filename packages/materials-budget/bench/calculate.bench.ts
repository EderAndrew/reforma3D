import { CATALOG } from "@repo/furniture/catalog";
import { analyzeProject } from "@repo/geometry/analysis";
import type { Project } from "@repo/geometry/project";
import { describe, expect, test } from "vitest";
import {
  checkBudget,
  type Budget,
  type Material,
  type StretchRef,
} from "../src/budget.ts";
import { calculateBudget, type BudgetInput } from "../src/calculate.ts";
import { HOUSES, paintA } from "../src/fixtures.ts";
import { grid, mesh } from "./houses.ts";

/**
 * Só o cálculo, da chamada ao retorno, com a análise da casa já pronta, sem tela (SPEC-007, SC-016). Cada amostra usa
 * casa e análise novas. A meta é conferida no registro, com três execuções na máquina de referência:
 * specs/007-materials-budget-engine/validation/performance.md.
 */

const TIMEOUT_MS = 600_000;

/** Todo lado de parede voltado para um ambiente ou para fora, uma vez cada. */
function stretchesOf(project: Project): StretchRef[] {
  const found = new Map<string, StretchRef>();
  for (const { wallId, side, space } of analyzeProject(project).surfaces) {
    if (side === null) continue;
    if (space.kind !== "room" && space.kind !== "exterior") continue;
    const roomId = space.kind === "room" ? space.roomId : null;
    found.set(JSON.stringify([wallId, side, roomId]), {
      wallId,
      side,
      roomId,
    });
  }
  return [...found.values()];
}

/** O que passa pela conferência, para a medida valer para um orçamento que o sistema aceita. */
function checked(
  project: Project,
  budget: Budget,
  objectIds: readonly string[] = [],
): Budget {
  const keys = new Set(
    stretchesOf(project).map(({ wallId, side, roomId }) =>
      JSON.stringify([wallId, side, roomId]),
    ),
  );
  const result = checkBudget(budget, {
    hasStretch: ({ wallId, side, roomId }) =>
      keys.has(JSON.stringify([wallId, side, roomId])),
    roomIds: new Set(project.rooms.map(({ id }) => id)),
    objectIds: new Set(objectIds),
  });
  if (!result.ok) throw new Error(JSON.stringify(result.problem));
  return result.budget;
}

const paint = (index: number): Material => ({
  ...paintA,
  id: `material-${String(index + 1)}`,
});

/** K1: Casa F, 200 objetos com preço, tinta em todo trecho e piso em todo ambiente. */
function commonHouse() {
  const project = HOUSES.houseF;
  const objects = Array.from({ length: 200 }, (_, i) => {
    const type = CATALOG[i % CATALOG.length];
    if (!type) throw new Error("Catálogo vazio.");
    return {
      id: `objeto-${String(i)}`,
      type: type.id,
      roomId: project.rooms[i % project.rooms.length]?.id ?? null,
    };
  });
  const budget = checked(
    project,
    {
      materials: [
        paint(0),
        {
          id: "material-2",
          type: "floor",
          name: "Piso",
          coverageMm2: 2_200_000,
          marginPerMille: 100,
          priceCents: 8_500,
        },
      ],
      walls: stretchesOf(project).map((stretch) => ({
        ...stretch,
        materialId: "material-1",
      })),
      rooms: project.rooms.map(({ id }) => ({
        roomId: id,
        materialId: "material-2",
      })),
      links: [],
      objectPrices: objects.map(({ id }) => ({
        objectId: id,
        priceCents: 10_000,
      })),
    },
    objects.map(({ id }) => id),
  );
  return { project, budget, objects };
}

/** K2 e K3: 100 materiais, metade tinta e metade revestimento, e um de cada em todo trecho. */
function heavyHouse(project: Project) {
  const materials = Array.from({ length: 100 }, (_, i): Material =>
    i < 50
      ? paint(i)
      : {
          id: `material-${String(i + 1)}`,
          type: "covering",
          name: "Revestimento",
          coverageMm2: 2_000_000,
          marginPerMille: 100,
          priceCents: 8_500,
        },
  );
  const stretches = stretchesOf(project);
  const budget = checked(project, {
    materials,
    walls: stretches.flatMap((stretch, i) => [
      { ...stretch, materialId: `material-${String((i % 50) + 1)}` },
      { ...stretch, materialId: `material-${String((i % 50) + 51)}` },
    ]),
    rooms: [],
    links: [],
    objectPrices: [],
  });
  return { project, budget, objects: [] as BudgetInput["objects"] };
}

const quantile = (ordered: readonly number[], q: number) =>
  ordered[Math.min(ordered.length - 1, Math.ceil(ordered.length * q) - 1)] ?? 0;

function measure(
  name: string,
  house: ReturnType<typeof heavyHouse>,
  { samples, warmup }: { samples: number; warmup: number },
) {
  const times: number[] = [];
  let total: number | null = null;
  for (let i = 0; i < warmup + samples; i += 1) {
    const project = structuredClone(house.project);
    const input = { ...house, project, analysis: analyzeProject(project) };
    const start = performance.now();
    total = calculateBudget(input).knownTotalCents;
    const end = performance.now();
    if (i >= warmup) times.push(end - start);
  }
  const ordered = times.toSorted((a, b) => a - b);
  const line = [0.5, 0.95, 1]
    .map((q) => quantile(ordered, q).toFixed(2))
    .join(" / ");
  console.log(
    `${name}: mediana / p95 / máximo ${line} ms; ${String(samples)} amostras, ${String(house.budget.walls.length)} aplicações em parede`,
  );
  return total;
}

describe("cálculo do orçamento", () => {
  test("K1, Casa F com 200 objetos", { timeout: TIMEOUT_MS }, () => {
    expect(
      measure("K1", commonHouse(), { samples: 200, warmup: 20 }),
    ).toBeGreaterThan(0);
  });

  test.each([
    ["K2, malha de 200 paredes", mesh()],
    ["K3, grade de 992 encontros", grid()],
  ] as const)("%s", { timeout: TIMEOUT_MS }, (name, project) => {
    expect(
      measure(name, heavyHouse(project), { samples: 100, warmup: 10 }),
    ).toBeGreaterThan(0);
  });
});
