import { describe, expect, it } from "vitest";
import { typeOf } from "../src/catalog.ts";
import { dimensionCases } from "../src/dimension-cases.ts";
import { MAX_OBJECT_TRIANGLES } from "../src/limits.ts";
import type { FurnitureObject } from "../src/object.ts";
import { extentsOf, shapeOf } from "../src/shapes.ts";

/**
 * Fidelidade (V-03, R-07): para todos os casos de `dimensionCases`, a forma ocupa exatamente o volume local do objeto,
 * sem primitiva vazia nem fora dele. Os valores esperados são regras, e não números a acompanhar a saída do código.
 */
function objectOf(c: (typeof dimensionCases)[number]): FurnitureObject {
  const t = typeOf(c.type);
  return {
    id: "objeto-1",
    type: c.type,
    typeVersion: t.version,
    name: t.name,
    widthMm: c.widthMm,
    depthMm: c.depthMm,
    heightMm: c.heightMm,
    sizeOrigin: { width: "catalog", depth: "catalog", height: "catalog" },
    position: { xMm: 0, yMm: 0 },
    rotationDeg: 0,
    elevationMm: 0,
  };
}

describe("dimensionCases", () => {
  it("cobre os 20 tipos, com as 27 combinações de cada um, e nenhum caso fora da faixa", () => {
    const types = new Set(dimensionCases.map((c) => c.type));
    expect(types.size).toBe(20);
    for (const type of types) {
      const t = typeOf(type);
      const own = dimensionCases.filter((c) => c.type === type);
      expect(own.filter((c) => c.kind === "combination")).toHaveLength(27);
      for (const c of own) {
        expect(c.widthMm).toBeGreaterThanOrEqual(t.width.minMm);
        expect(c.widthMm).toBeLessThanOrEqual(t.width.maxMm);
        expect(c.depthMm).toBeGreaterThanOrEqual(t.depth.minMm);
        expect(c.depthMm).toBeLessThanOrEqual(t.depth.maxMm);
        expect(c.heightMm).toBeGreaterThanOrEqual(t.height.minMm);
        expect(c.heightMm).toBeLessThanOrEqual(t.height.maxMm);
      }
    }
  });

  it("tem 1 mm antes, no ponto e 1 mm depois de cada corte conhecido", () => {
    const widths = dimensionCases
      .filter((c) => c.type === "sofa")
      .map((c) => c.widthMm);
    for (const w of [1099, 1100, 1101]) expect(widths).toContain(w);
    const heights = dimensionCases
      .filter((c) => c.type === "bed")
      .map((c) => c.heightMm);
    for (const a of [599, 600, 601]) expect(heights).toContain(a);
  });
});

describe("fidelidade das formas", () => {
  it.each(
    dimensionCases.map(
      (c) =>
        [
          `${c.type} ${[c.widthMm, c.depthMm, c.heightMm].join("×")} (${c.kind})`,
          c,
        ] as const,
    ),
  )("%s", (_label, c) => {
    const object = objectOf(c);
    const before = JSON.stringify(object);
    const shape = shapeOf(object);
    const extents = extentsOf(shape);

    expect(extents.min).toEqual([-c.widthMm / 2, -c.depthMm / 2, 0]);
    expect(extents.max).toEqual([c.widthMm / 2, c.depthMm / 2, c.heightMm]);
    expect(JSON.stringify(object)).toBe(before);
    expect(shape.length).toBeGreaterThan(0);
    for (const p of shape) {
      for (let axis = 0; axis < 3; axis += 1) {
        expect(p.max[axis] ?? 0).toBeGreaterThan(p.min[axis] ?? 0);
        expect(p.min[axis] ?? 0).toBeGreaterThanOrEqual(extents.min[axis] ?? 0);
        expect(p.max[axis] ?? 0).toBeLessThanOrEqual(extents.max[axis] ?? 0);
      }
    }
    // Sem triângulos aqui: só um teto folgado de primitivas, a contagem real está na T098.
    expect(shape.length * 12).toBeLessThanOrEqual(MAX_OBJECT_TRIANGLES * 4);
  });
});
