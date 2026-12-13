import { describe, expect, it } from "vitest";
import { areaOf } from "../../tests/mesh-checks.ts";
import type { ScenePoint } from "../coordinates.ts";
import type { Triangle } from "./part-mesh.ts";
import { skippedVertices, splitAtPoints } from "./seams.ts";

const A: ScenePoint = [0, 0, 0];
const B: ScenePoint = [4, 0, 0];
const C: ScenePoint = [0, 0, -3];
const TRIANGLE: Triangle = [A, B, C];

describe("splitAtPoints", () => {
  it.each<[string, ScenePoint]>([
    ["primeira borda", [1, 0, 0]],
    ["segunda", [2, 0, -1.5]],
    ["terceira", [0, 0, -1]],
  ])("divide na %s, com a mesma área e o mesmo lado", (_, point) => {
    const split = splitAtPoints([TRIANGLE], [point]);

    expect(split).toHaveLength(2);
    expect(areaOf(split)).toBeCloseTo(6, 12);
    for (const triangle of split) {
      expect(triangle).toContain(point);
      const [a, b, c] = triangle;
      // Sentido do produto vetorial em Y: virado para cima, como o original.
      expect(
        (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]),
      ).toBeGreaterThan(0);
    }
  });

  it("vários pontos em várias bordas: um triângulo a mais por ponto", () => {
    const points: ScenePoint[] = [
      [3, 0, 0],
      [1, 0, 0],
      [2, 0, -1.5],
      [0, 0, -1],
    ];
    const split = splitAtPoints([TRIANGLE], points);

    expect(splitAtPoints([TRIANGLE], points.toReversed())).toEqual(split);
    expect(split).toHaveLength(5);
    expect(areaOf(split)).toBeCloseTo(6, 12);
  });

  it.each<[string, ScenePoint]>([
    ["vértice", B],
    ["dentro", [1, 0, -1]],
    ["fora, na mesma reta", [5, 0, 0]],
    ["em outra elevação", [1, 2.7, 0]],
  ])("ignora ponto %s", (_, point) => {
    expect(splitAtPoints([TRIANGLE], [point])).toEqual([TRIANGLE]);
  });
});

it("skippedVertices: só os que nenhum triângulo usa", () => {
  const [a, b, c, aligned] = [
    { x: 0, y: 0 },
    { x: 4, y: 0 },
    { x: 0, y: 3 },
    { x: 2, y: 0 },
  ];
  expect(skippedVertices([a, aligned, b, c], [[a, b, c]])).toEqual([aligned]);
});
