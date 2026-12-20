import { describe, expect, it } from "vitest";
import { typeOf } from "./catalog.ts";
import {
  copyPositionOf,
  frameOf,
  moveBy,
  resized,
  restoredSize,
} from "./frame.ts";
import type { FurnitureObject } from "./object.ts";

/** O1 do contrato de fixtures: sofá padrão na Fixture A, centro (2000, 2500). */
const sofa = (patch: Partial<FurnitureObject> = {}): FurnitureObject => ({
  id: "objeto-1",
  type: "sofa",
  typeVersion: 1,
  name: "Sofá",
  widthMm: 2000,
  depthMm: 900,
  heightMm: 850,
  sizeOrigin: { width: "catalog", depth: "catalog", height: "catalog" },
  position: { xMm: 2000, yMm: 2500 },
  rotationDeg: 0,
  elevationMm: 0,
  ...patch,
});

type Pt = readonly [number, number];
const near = (
  a: readonly number[],
  b: readonly number[],
  tol: number,
): void => {
  expect(a).toHaveLength(b.length);
  a.forEach((v, i) => {
    expect(Math.abs(v - (b[i] ?? 0))).toBeLessThanOrEqual(tol);
  });
};

describe("frameOf, O1 (cantos por giro)", () => {
  const exact: readonly (readonly [number, Pt, Pt[]])[] = [
    [
      0,
      [0, -1],
      [
        [1000, 2050],
        [3000, 2050],
        [3000, 2950],
        [1000, 2950],
      ],
    ],
    [
      90,
      [1, 0],
      [
        [2450, 1500],
        [2450, 3500],
        [1550, 3500],
        [1550, 1500],
      ],
    ],
    [
      180,
      [0, 1],
      [
        [3000, 2950],
        [1000, 2950],
        [1000, 2050],
        [3000, 2050],
      ],
    ],
    [
      270,
      [-1, 0],
      [
        [1550, 3500],
        [1550, 1500],
        [2450, 1500],
        [2450, 3500],
      ],
    ],
  ];
  it.each(exact)("giro %d°, tolerância 0", (deg, front, corners) => {
    const frame = frameOf(sofa({ rotationDeg: deg }));
    expect(frame.front.map((v) => v + 0)).toEqual(front);
    expect(frame.corners.map((c) => c.map((v) => v + 0))).toEqual(corners);
    expect(frame.baseMm).toBe(0);
    expect(frame.topMm).toBe(850);
  });

  it("giro 45°, tolerância 1e-6 mm", () => {
    const frame = frameOf(sofa({ rotationDeg: 45 }));
    near(frame.front, [0.707107, -0.707107], 1e-6);
    const expected: Pt[] = [
      [1611.09127, 1474.695167],
      [3025.304833, 2888.90873],
      [2388.90873, 3525.304833],
      [974.695167, 2111.09127],
    ];
    frame.corners.forEach((c, i) => {
      near(c, expected[i] ?? [], 1e-6);
    });
  });

  it("o volume vai da base ao topo, com a elevação", () => {
    const tv = frameOf(sofa({ elevationMm: 550, heightMm: 720 }));
    expect(tv.baseMm).toBe(550);
    expect(tv.topMm).toBe(1270);
    expect(tv.box.min).toEqual([1000, 2050, 550]);
    expect(tv.box.max).toEqual([3000, 2950, 1270]);
  });
});

describe("moveBy, mover (P-09)", () => {
  const cases: readonly (readonly [
    number,
    "front" | "back" | "right" | "left",
    number,
    Pt,
  ])[] = [
    [0, "front", 100, [2000, 2400]],
    [0, "back", 100, [2000, 2600]],
    [0, "right", 10, [2010, 2500]],
    [0, "left", 10, [1990, 2500]],
    [90, "front", 100, [2100, 2500]],
    [90, "right", 100, [2000, 2600]],
    [270, "right", 100, [2000, 2400]],
  ];
  it.each(cases)("giro %d°, %s %d", (deg, direction, distance, center) => {
    const moved = moveBy(sofa({ rotationDeg: deg }), direction, distance);
    expect([moved.xMm + 0, moved.yMm + 0]).toEqual(center);
  });
});

describe("resized e restoredSize, P-08", () => {
  it("largura 2000 → 2400 mantém o centro", () => {
    const next = resized(sofa(), "width", 2400);
    expect(next.widthMm).toBe(2400);
    expect(next.position).toEqual({ xMm: 2000, yMm: 2500 });
    expect(next.sizeOrigin.width).toBe("user");
  });

  it.each([
    [0, [2000, 2450]],
    [90, [2050, 2500]],
  ] as const)("profundidade 900 → 1000 no giro %d°", (deg, center) => {
    const next = resized(sofa({ rotationDeg: deg }), "depth", 1000);
    expect([next.position.xMm + 0, next.position.yMm + 0]).toEqual(center);
    expect(next.sizeOrigin.depth).toBe("user");
  });

  it("profundidade a 45°, 1e-6 mm", () => {
    const next = resized(sofa({ rotationDeg: 45 }), "depth", 1000);
    near(
      [next.position.xMm, next.position.yMm],
      [2035.355339, 2464.644661],
      1e-6,
    );
  });

  it("a face de trás fica parada ao mudar a profundidade", () => {
    for (const deg of [0, 90, 180, 270, 45, 359]) {
      const before = sofa({ rotationDeg: deg });
      const after = resized(before, "depth", 1300);
      const back = (o: FurnitureObject): number[] => {
        const f = frameOf(o).front;
        return [
          o.position.xMm - (f[0] * o.depthMm) / 2,
          o.position.yMm - (f[1] * o.depthMm) / 2,
        ];
      };
      near(back(after), back(before), 1e-6);
    }
  });

  it("altura 850 → 1000 mantém centro e base, e topo vai a 1000", () => {
    const next = resized(sofa(), "height", 1000);
    expect(next.position).toEqual({ xMm: 2000, yMm: 2500 });
    expect(frameOf(next).baseMm).toBe(0);
    expect(frameOf(next).topMm).toBe(1000);
  });

  it("restaurar volta às medidas e origens do catálogo e ao centro", () => {
    const edited = sofa({
      widthMm: 2400,
      depthMm: 1000,
      heightMm: 1000,
      position: { xMm: 2000, yMm: 2450 },
      sizeOrigin: { width: "user", depth: "user", height: "user" },
    });
    const back = restoredSize(edited);
    expect(back.widthMm).toBe(2000);
    expect(back.depthMm).toBe(900);
    expect(back.heightMm).toBe(850);
    expect(back.position).toEqual({ xMm: 2000, yMm: 2500 });
    expect(back.sizeOrigin).toEqual({
      width: "catalog",
      depth: "catalog",
      height: "catalog",
    });
  });

  it("largura igual à atual com origem do catálogo vira informada (EC-56)", () => {
    const next = resized(sofa(), "width", 2000);
    expect(next.widthMm).toBe(2000);
    expect(next.sizeOrigin.width).toBe("user");
    expect(next.position).toEqual({ xMm: 2000, yMm: 2500 });
  });

  it("não muda o objeto recebido", () => {
    const original = sofa();
    const snapshot = JSON.stringify(original);
    resized(original, "depth", 1000);
    restoredSize(original);
    expect(JSON.stringify(original)).toBe(snapshot);
  });
});

describe("copyPositionOf, P-13", () => {
  it.each([
    [0, [4100, 2500]],
    [90, [2000, 4600]],
    [180, [-100, 2500]],
    [270, [2000, 400]],
  ] as const)("giro %d°", (deg, center) => {
    const p = copyPositionOf(sofa({ rotationDeg: deg }));
    expect([p.xMm + 0, p.yMm + 0]).toEqual(center);
  });

  it("giro 45°, 1e-6 mm", () => {
    const p = copyPositionOf(sofa({ rotationDeg: 45 }));
    near([p.xMm, p.yMm], [3484.92424, 3984.92424], 1e-5);
  });
});

describe("a mesa mais funda que larga mantém a frente (EC-59, SC-029)", () => {
  it("frente em (0, −1) no giro 0° e cópia à direita, em +x", () => {
    const table = sofa({
      type: "table",
      name: "Mesa",
      widthMm: 1200,
      depthMm: 1500,
      heightMm: 750,
    });
    expect(typeOf("table").isSymmetric).toBe(true);
    expect(frameOf(table).front.map((v) => v + 0)).toEqual([0, -1]);
    const copy = copyPositionOf(table);
    expect(copy.xMm).toBe(2000 + 1200 + 100);
    expect(copy.yMm).toBe(2500);
  });
});
