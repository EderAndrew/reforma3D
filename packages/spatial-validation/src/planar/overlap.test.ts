import { describe, expect, it } from "vitest";
import {
  horizontalOverlap,
  intersectionPoint,
  overlapsBeyond,
  verticalOverlap,
} from "./overlap.ts";
import { type Piece, pieceOf } from "./piece.ts";

/** Retângulo de `width × depth`, com o centro em (x, y), girado `deg` no sentido anti-horário. */
function rectangle(
  [x, y]: readonly [number, number],
  [width, depth]: readonly [number, number],
  deg = 0,
  [baseMm, topMm]: readonly [number, number] = [0, 100],
): Piece {
  const angle = (deg * Math.PI) / 180;
  // Exatos em 0° e 90°, como em `frameOf`.
  const cos = deg === 90 ? 0 : Math.cos(angle);
  const sin = deg === 0 ? 0 : Math.sin(angle);
  const at = (u: number, v: number) => ({
    x: x + u * cos - v * sin,
    y: y + u * sin + v * cos,
  });
  const [hx, hy] = [width / 2, depth / 2];
  return pieceOf([at(-hx, -hy), at(hx, -hy), at(hx, hy), at(-hx, hy)], {
    baseMm,
    topMm,
  });
}

describe("deslocamento horizontal que separa dois corpos (FR-020)", () => {
  it.each([
    [1.1, -1.1],
    [1, -1],
    [0.9, -0.9],
    [0.5, -0.5],
    [0, 0],
    [-0.5, 0.5],
    [-0.9, 0.9],
    [-1, 1],
    [-1.1, 1.1],
    [-300, 300],
  ])("folga de %d mm, em 0°, 45°, 90° e 359°", (gap, expected) => {
    for (const deg of [0, 45, 90, 359]) {
      const angle = (deg * Math.PI) / 180;
      const step = 800 + gap;
      const a = rectangle([2500, 1900], [800, 550], deg);
      const b = rectangle(
        [2500 + step * Math.cos(angle), 1900 + step * Math.sin(angle)],
        [800, 550],
        deg,
      );
      expect(horizontalOverlap(a, b)).toBeCloseTo(expected, 8);
      expect(horizontalOverlap(b, a)).toBe(horizontalOverlap(a, b));
    }
  });

  it("1 mm exato em 0° e 90° não vira sobreposição por arredondamento (SC-002)", () => {
    const wide = rectangle([2500, 1900], [800, 550]);
    expect(horizontalOverlap(wide, rectangle([3299, 1900], [800, 550]))).toBe(
      1,
    );
    const tall = rectangle([2500, 1900], [800, 550], 90);
    expect(
      horizontalOverlap(tall, rectangle([2500, 2699], [800, 550], 90)),
    ).toBe(1);
  });

  it("entre dois cantos, a distância é a real, e não a de um eixo", () => {
    const a = rectangle([0, 0], [200, 200]);
    const b = rectangle([230, 240], [200, 200]);
    // Cantos em (100, 100) e (130, 140): 30 e 40, distância 50.
    expect(horizontalOverlap(a, b)).toBeCloseTo(-50, 10);
  });

  it("duas cômodas a 45° com caixas que se cruzam estão a 50 mm (EC-06)", () => {
    const step = 500 / Math.SQRT2;
    const a = rectangle([0, 0], [1000, 450], 45);
    const b = rectangle([-step, step], [1000, 450], 45);
    expect(a.box.maxX).toBeGreaterThan(b.box.minX);
    expect(a.box.maxY).toBeGreaterThan(b.box.minY);
    expect(horizontalOverlap(a, b)).toBeCloseTo(-50, 8);
  });

  it("um corpo dentro do outro sai pelo lado mais perto", () => {
    const big = rectangle([0, 0], [1000, 1000]);
    // Centro a 300 do meio: faltam 200 até a borda, mais a metade de 100.
    expect(horizontalOverlap(big, rectangle([300, 0], [100, 100]))).toBe(250);
  });

  it("só a ponta de um canto dentro do outro conta pela menor saída", () => {
    const a = rectangle([0, 0], [200, 200]);
    expect(horizontalOverlap(a, rectangle([190, 170], [200, 200]))).toBe(10);
  });
});

describe("mais que um limite", () => {
  it("diz o mesmo que a medida, inclusive no valor exato", () => {
    const a = rectangle([0, 0], [200, 200]);
    for (const x of [198, 199, 200, 201, 400, -198.9, -199]) {
      const b = rectangle([x, 0], [200, 200]);
      expect(overlapsBeyond(a, b, 1)).toBe(horizontalOverlap(a, b) > 1);
    }
  });
});

describe("altura em comum (FR-020)", () => {
  it.each([
    [[0, 850], [850, 1700], 0],
    [[0, 850], [849, 1699], 1],
    [[0, 850], [851, 1701], -1],
    [[0, 850], [100, 200], 100],
  ] as const)("%j e %j: %d", (a, b, expected) => {
    const one = rectangle([0, 0], [10, 10], 0, a);
    const two = rectangle([0, 0], [10, 10], 0, b);
    expect(verticalOverlap(one, two)).toBe(expected);
    expect(verticalOverlap(two, one)).toBe(expected);
  });
});

describe("ponto do trecho comum", () => {
  it("fica dentro dos dois, mesmo com tamanhos muito diferentes", () => {
    const rug = rectangle([0, 0], [4000, 2000]);
    const plant = rectangle([1900, 900], [200, 200]);
    expect(intersectionPoint(rug, plant)).toEqual({ x: 1900, y: 900 });
    expect(intersectionPoint(plant, rug)).toEqual({ x: 1900, y: 900 });
  });
});
