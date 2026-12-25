import { CATALOG } from "@repo/furniture/catalog";
import { analyzeProject } from "@repo/geometry/analysis";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { describe, expect, test } from "vitest";
import { analyzeSpace } from "../src/analyze.ts";
import { objectAt } from "../src/fixtures.ts";
import { grid, longWall, mesh } from "./houses.ts";

/**
 * Só a análise, da chamada ao retorno, sem desenho nem tela (SPEC-006, SC-014, G-11, G-12). Cada amostra usa casa e
 * objetos novos, porque as peças ficam guardadas por referência (R-10). O tempo com as peças guardadas sai à parte.
 * A meta é conferida no registro, com três execuções na máquina de referência:
 * specs/006-spatial-validation/validation/performance.md.
 */

const TIMEOUT_MS = 300_000;

/** K1: 200 objetos dentro da Casa F, em grade de 20 × 10, dos vinte tipos e com giros variados. */
const inGrid = () =>
  Array.from({ length: 200 }, (_, i) => {
    const type = CATALOG[i % CATALOG.length];
    if (!type) throw new Error("Catálogo vazio.");
    return objectAt({
      id: `objeto-${String(i)}`,
      type: type.id,
      at: [250 + (i % 20) * 500, 305 + Math.floor(i / 20) * 610],
      rotation: (i * 37) % 360,
      elevation: type.defaultElevationMm,
    });
  });

/** K2 a K5: 200 sofás no mesmo ponto. No K2, sobre a parede do meio da Casa F. */
const coincidentAt = (at: readonly [number, number]) => () =>
  Array.from({ length: 200 }, (_, i) =>
    objectAt({ id: `objeto-${String(i)}`, type: "sofa", at }),
  );

const coincident = coincidentAt([5950, 2000]);

const quantile = (ordered: readonly number[], q: number) =>
  ordered[Math.min(ordered.length - 1, Math.ceil(ordered.length * q) - 1)] ?? 0;

function measure(
  name: string,
  objects: () => ReturnType<typeof inGrid>,
  { samples, warmup }: { samples: number; warmup: number },
  house = () => referenceHouse.project,
) {
  const cold: number[] = [];
  const warm: number[] = [];
  let findings = 0;
  for (let i = 0; i < warmup + samples; i += 1) {
    const project = structuredClone(house());
    const input = {
      project,
      analysis: analyzeProject(project),
      objects: objects(),
    };
    const start = performance.now();
    findings = analyzeSpace(input).findings.length;
    const middle = performance.now();
    analyzeSpace(input);
    const end = performance.now();
    if (i < warmup) continue;
    cold.push(middle - start);
    warm.push(end - middle);
  }
  const line = (values: readonly number[]) => {
    const ordered = values.toSorted((a, b) => a - b);
    return [0.5, 0.95, 1]
      .map((q) => quantile(ordered, q).toFixed(2))
      .join(" / ");
  };
  console.log(
    `${name}: mediana / p95 / máximo ${line(cold)} ms; com as peças guardadas ${line(warm)} ms; ${String(samples)} amostras, ${String(findings)} resultados`,
  );
  return findings;
}

describe("análise da Casa F com 200 objetos", () => {
  test("K1, em grade", { timeout: TIMEOUT_MS }, () => {
    expect(measure("K1", inGrid, { samples: 200, warmup: 20 })).toBeGreaterThan(
      0,
    );
  });

  test("K2, coincidentes", { timeout: TIMEOUT_MS }, () => {
    // Um K-01 por par, e um K-04 por sofá, com a parede do meio.
    expect(measure("K2", coincident, { samples: 100, warmup: 10 })).toBe(
      19_900 + 200,
    );
  });
});

describe("análise das casas pesadas, com 200 objetos coincidentes", () => {
  const SAMPLES = { samples: 100, warmup: 10 };
  test.each([
    ["K3, malha de 200 paredes com 200 vãos", mesh(), [15_000, 12_000]],
    ["K4, muro com 200 vãos", longWall(), [0, 0]],
    ["K5, grade de 992 junções", grid(), [15_000, 15_000]],
  ] as const)("%s", { timeout: TIMEOUT_MS }, (name, project, at) => {
    const findings = measure(name, coincidentAt(at), SAMPLES, () => project);
    // Ao menos um K-01 por par: nenhuma parte da análise ficou de fora.
    expect(findings).toBeGreaterThanOrEqual(19_900);
  });
});
