import type { FurnitureObject } from "@repo/furniture/object";
import { describe, expect, it } from "vitest";

import { objectHighlightOf } from "./object-highlight-geometry";

/**
 * Valores calculados à mão. Objeto de 600 × 400 × 800 mm em (1000, 2000), sem giro nem elevação, e a origem da cena em
 * (0, 0). A frente olha para `−Y` do projeto, e por isso os cantos da frente estão em `y = 1800`.
 */
const object = {
  id: "objeto-1",
  type: "wardrobe",
  typeVersion: 1,
  name: "Guarda-roupa",
  widthMm: 600,
  depthMm: 400,
  heightMm: 800,
  sizeOrigin: { width: "user", depth: "user", height: "user" },
  position: { xMm: 1000, yMm: 2000 },
  rotationDeg: 0,
  elevationMm: 0,
} satisfies FurnitureObject;
const ORIGIN = { xMm: 0, yMm: 0 };

const pointsOf = (segments: Float32Array): number[][] =>
  Array.from({ length: segments.length / 3 }, (_, i) => [
    segments[i * 3] ?? NaN,
    segments[i * 3 + 1] ?? NaN,
    segments[i * 3 + 2] ?? NaN,
  ]);
const expectClose = (actual: number[] | undefined, expected: number[]) => {
  expect(actual).toHaveLength(3);
  expected.forEach((value, i) => {
    expect(actual?.[i]).toBeCloseTo(value, 5);
  });
};

describe("objectHighlightOf", () => {
  it("tem as 12 arestas do volume, de dois pontos cada", () => {
    const { edges } = objectHighlightOf(object, ORIGIN);
    expect(edges).toHaveLength(12 * 2 * 3);
  });

  it("a primeira aresta é a da frente da base, em metros e nos eixos da cena", () => {
    const [from, to] = pointsOf(objectHighlightOf(object, ORIGIN).edges);
    expectClose(from, [0.7, 0, -1.8]);
    expectClose(to, [1.3, 0, -1.8]);
  });

  it("os quatro cantos de cima ficam na altura da elevação mais a altura", () => {
    const raised = objectHighlightOf({ ...object, elevationMm: 1500 }, ORIGIN);
    const heights = new Set(pointsOf(raised.edges).map(([, y]) => y));
    const [low, high, ...others] = [...heights].sort();
    expect(others).toEqual([]);
    expect(low).toBeCloseTo(1.5, 5);
    expect(high).toBeCloseTo(2.3, 5);
  });

  it("a seta sai do meio da frente, no chão, e aponta para onde a frente olha", () => {
    const arrow = pointsOf(objectHighlightOf(object, ORIGIN).arrow);
    expect(arrow).toHaveLength(6);
    // Haste: do meio da aresta da frente até a ponta, 300 mm adiante.
    expectClose(arrow[0], [1, 0, -1.8]);
    expectClose(arrow[1], [1, 0, -1.5]);
    // As duas asas partem da ponta e voltam 100 mm, 60 mm para cada lado.
    expectClose(arrow[2], [1, 0, -1.5]);
    expectClose(arrow[3], [0.94, 0, -1.6]);
    expectClose(arrow[4], [1, 0, -1.5]);
    expectClose(arrow[5], [1.06, 0, -1.6]);
  });

  it("a seta fica no chão mesmo com o objeto elevado", () => {
    const arrow = pointsOf(
      objectHighlightOf({ ...object, elevationMm: 1500 }, ORIGIN).arrow,
    );
    expect(new Set(arrow.map(([, y]) => y))).toEqual(new Set([0]));
  });

  it("girar o objeto a 90° leva a seta para o lado em que a frente passa a olhar", () => {
    // Em 90°, a frente olha para `+X`: a haste sai de x = 1200 e vai a 1500.
    const arrow = pointsOf(
      objectHighlightOf({ ...object, rotationDeg: 90 }, ORIGIN).arrow,
    );
    expectClose(arrow[0], [1.2, 0, -2]);
    expectClose(arrow[1], [1.5, 0, -2]);
  });

  it("a origem da cena desloca tudo, e nada mais muda", () => {
    const shifted = objectHighlightOf(object, { xMm: 500, yMm: 500 });
    const [from] = pointsOf(shifted.edges);
    expectClose(from, [0.2, 0, -1.3]);
  });
});
