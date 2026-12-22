import type { Polygon } from "@repo/geometry/shapes";
import { describe, expect, it } from "vitest";
import { convexPieces } from "./pieces.ts";

const points = (...pairs: readonly (readonly [number, number])[]): Polygon =>
  pairs.map(([x, y]) => ({ x, y }));

const polygonArea = (polygon: Polygon) =>
  polygon.reduce((sum, a, i) => {
    const b = polygon[(i + 1) % polygon.length];
    return b ? sum + (a.x * b.y - b.x * a.y) / 2 : sum;
  }, 0);

const total = (pieces: readonly Polygon[]) =>
  pieces.reduce((sum, piece) => sum + polygonArea(piece), 0);

const isConvex = (polygon: Polygon) =>
  polygon.every((b, i) => {
    const a = polygon.at(i - 1);
    const c = polygon[(i + 1) % polygon.length];
    if (!a || !c) return false;
    return (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x) >= -1e-6;
  });

describe("divisão em peças convexas (R-03)", () => {
  it("um contorno convexo é uma peça só", () => {
    const square = points([0, 0], [100, 0], [100, 100], [0, 100]);
    expect(convexPieces(square)).toEqual([square]);
  });

  it("um ponto no meio de um lado não divide a peça", () => {
    const square = points([0, 0], [50, 0], [100, 0], [100, 100], [0, 100]);
    expect(convexPieces(square)).toHaveLength(1);
  });

  it("o sentido horário vira anti-horário", () => {
    const [piece] =
      convexPieces(points([0, 100], [100, 100], [100, 0], [0, 0])) ?? [];
    expect(piece && isConvex(piece)).toBe(true);
  });

  it.each([
    [
      "em L",
      points(
        [0, 0],
        [4000, 0],
        [4000, 2000],
        [2000, 2000],
        [2000, 4000],
        [0, 4000],
      ),
      12_000_000,
    ],
    [
      "em U, com reentrância funda",
      points(
        [0, 0],
        [300, 0],
        [300, 300],
        [200, 300],
        [200, 10],
        [100, 10],
        [100, 300],
        [0, 300],
      ),
      61_000,
    ],
  ])("%s: peças convexas com a mesma área", (_name, polygon, area) => {
    const pieces = convexPieces(polygon) ?? [];
    expect(pieces.length).toBeGreaterThan(1);
    expect(pieces.every(isConvex)).toBe(true);
    expect(total(pieces)).toBeCloseTo(area, 3);
  });

  it("400 vértices em pente", () => {
    // 100 dentes de 10 × 90 sobre uma base de 1990 × 10.
    const teeth = Array.from({ length: 100 }, (_, i) => {
      const x = 1980 - i * 20;
      return [
        [x + 10, 100],
        [x, 100],
        [x, 10],
        [x - 10, 10],
      ] as const;
    }).flat();
    const comb = points([0, 0], [1990, 0], ...teeth.slice(0, -2), [0, 10]);
    expect(comb.length).toBeGreaterThanOrEqual(400);
    const pieces = convexPieces(comb) ?? [];
    expect(pieces.every(isConvex)).toBe(true);
    expect(total(pieces)).toBeCloseTo(1990 * 10 + 100 * 10 * 90, 3);
  });

  it.each([
    ["laço em oito", points([0, 0], [100, 100], [100, 0], [0, 100])],
    ["sem área", points([0, 0], [100, 0], [200, 0])],
    ["menos de três pontos", points([0, 0], [100, 0])],
    ["número não finito", points([0, 0], [Number.NaN, 0], [0, 100])],
  ])("%s: falha explícita, e não uma divisão errada", (_name, polygon) => {
    expect(convexPieces(polygon)).toBeNull();
  });
});
