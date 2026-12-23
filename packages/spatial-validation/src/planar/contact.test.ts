import type { Polygon } from "@repo/geometry/shapes";
import { describe, expect, it } from "vitest";
import { facesOf, isResting, type Surfaces } from "./contact.ts";
import { pieceOf } from "./piece.ts";

/** Um retângulo com o canto em `at`, girado em torno dele. */
const box = (
  [x, y]: readonly [number, number],
  [width, depth]: readonly [number, number],
  { rotation = 0, baseMm = 0, topMm = 850 } = {},
): Surfaces => {
  const angle = (rotation * Math.PI) / 180;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const polygon: Polygon = [
    [0, 0],
    [width, 0],
    [width, depth],
    [0, depth],
  ].map(([u = 0, v = 0]) => ({
    x: x + u * cos - v * sin,
    y: y + u * sin + v * cos,
  }));
  const piece = pieceOf(polygon, { baseMm, topMm });
  return { pieces: [piece], faces: facesOf(piece) };
};

/** O muro ocupa de y = −150 a 0: a face fica em y = 0. */
const wall = box([-2000, -150], [6000, 150], { topMm: 2700 });
const cabinet = box([0, 0], [800, 550]);

const both = (a: Surfaces, b: Surfaces) => {
  expect(isResting(b, a)).toBe(isResting(a, b));
  return isResting(a, b);
};

describe("encostado (FR-023, FR-024, R-07)", () => {
  it.each([
    [-0.9, true],
    [0, true],
    [0.9, true],
    [1.1, false],
  ])("lateral, com folga de %s mm: %s (EC-86)", (gap, expected) => {
    expect(both(cabinet, box([800 + gap, 0], [800, 550]))).toBe(expected);
    const rotation = 30;
    const step = 800 + gap;
    const angle = (rotation * Math.PI) / 180;
    expect(
      both(
        box([0, 0], [800, 550], { rotation }),
        box([step * Math.cos(angle), step * Math.sin(angle)], [800, 550], {
          rotation,
        }),
      ),
    ).toBe(expected);
  });

  it("vertical: um sobre o outro", () => {
    const above = (baseMm: number) =>
      box([0, 0], [800, 550], { baseMm, topMm: baseMm + 300 });
    expect(both(cabinet, above(850))).toBe(true);
    expect(both(cabinet, above(850.9))).toBe(true);
    expect(both(cabinet, above(851.1))).toBe(false);
  });

  it("um quadro com o fundo na face da parede está encostado (EC-17)", () => {
    const frame = box([0, 0], [600, 30], { baseMm: 1400, topMm: 1800 });
    expect(both(wall, frame)).toBe(true);
  });

  it("um canto na face não é encostado (EC-84)", () => {
    // Girado 45°, o canto de origem é o ponto mais baixo.
    expect(both(wall, box([1000, 0], [600, 600], { rotation: 45 }))).toBe(
      false,
    );
  });

  it("com uma ponta a 10 mm não é encostado (EC-85)", () => {
    expect(both(wall, box([0, 0], [600, 600], { rotation: 1 }))).toBe(false);
    expect(both(wall, box([0, 0], [600, 600]))).toBe(true);
  });

  it("só por um canto ou uma aresta não é encostado (EC-78)", () => {
    expect(both(cabinet, box([800, 550], [800, 550]))).toBe(false);
    expect(
      both(cabinet, box([800, 0], [800, 550], { baseMm: 850, topMm: 900 })),
    ).toBe(false);
  });

  it("dois tapetes lado a lado estão em contato (EC-87)", () => {
    const rug = (x: number) => box([x, 0], [1000, 700], { topMm: 10 });
    expect(both(rug(0), rug(1000))).toBe(true);
  });

  it("um lado que não está em `faces` não conta", () => {
    const hidden: Surfaces = { pieces: cabinet.pieces, faces: [] };
    expect(both(hidden, box([800, 0], [800, 550]))).toBe(false);
  });
});
