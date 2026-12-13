import { describe, expect, it } from "vitest";
import { buildWall } from "../fixtures/build.ts";
import type { Wall } from "../project/types.ts";
import { deriveWallGeometry } from "./contours.ts";

const w = buildWall;
type Side = "left" | "right";

/** Comprimentos dos trechos de uma face, do início ao fim da parede. */
function faces(walls: readonly Wall[], wallId: string, side: Side): number[] {
  const wall = walls.find(({ id }) => id === wallId);
  if (!wall) throw new Error(`parede ${wallId} não existe`);
  const { start, end } = wall;
  const along = ({ x, y }: { x: number; y: number }) =>
    (x - start.value.x) * (end.value.x - start.value.x) +
    (y - start.value.y) * (end.value.y - start.value.y);
  return deriveWallGeometry(walls)
    .contours.flatMap(({ edges }) => edges)
    .filter(
      (edge) =>
        edge.kind === "face" && edge.wallId === wallId && edge.side === side,
    )
    .sort((a, b) => along(a.start) - along(b.start))
    .map(({ lengthMm }) => lengthMm);
}

const freeEnds = (walls: readonly Wall[]) =>
  deriveWallGeometry(walls)
    .contours.flatMap(({ edges }) => edges)
    .filter(({ kind }) => kind === "free-end")
    .map(({ wallId, lengthMm }) => [wallId, lengthMm])
    .sort();

function expectLengths(actual: number[], expected: number[]) {
  expect(actual).toHaveLength(expected.length);
  actual.forEach((length, index) => {
    expect(length).toBeCloseTo(expected[index] ?? NaN, 4);
  });
}

describe("comprimentos efetivos em cada encontro (EC-10, EC-11)", () => {
  it("L: a face interna perde meia espessura da outra, e a externa ganha", () => {
    const walls = [
      w("a", [0, 0], [1000, 0], 200),
      w("b", [0, 0], [0, 1000], 100),
    ];
    // a: 1000 ∓ 50 (metade de b). b: 1000 ∓ 100 (metade de a).
    expectLengths(faces(walls, "a", "left"), [950]);
    expectLengths(faces(walls, "a", "right"), [1050]);
    expectLengths(faces(walls, "b", "right"), [900]);
    expectLengths(faces(walls, "b", "left"), [1100]);
    expect(freeEnds(walls)).toEqual([
      ["a", 200],
      ["b", 100],
    ]);
    expect(deriveWallGeometry(walls).issues).toEqual([]);
  });

  it("T: só a face do lado do encontro é dividida", () => {
    const walls = [
      w("a", [0, 0], [2000, 0], 200),
      w("b", [1000, 0], [1000, 1000], 100),
    ];
    expectLengths(faces(walls, "a", "left"), [950, 950]);
    expectLengths(faces(walls, "a", "right"), [2000]);
    expectLengths(faces(walls, "b", "left"), [900]);
    expectLengths(faces(walls, "b", "right"), [900]);
    expect(deriveWallGeometry(walls).junctions).toEqual([
      { point: { x: 1000, y: 0 }, wallIds: ["a", "b"] },
    ]);
  });

  it("cruz: as quatro faces são divididas, e o encontro conta uma vez", () => {
    const walls = [
      w("a", [0, 0], [2000, 0], 200),
      w("b", [1000, -1000], [1000, 1000], 100),
    ];
    for (const side of ["left", "right"] as const) {
      expectLengths(faces(walls, "a", side), [950, 950]);
      expectLengths(faces(walls, "b", side), [900, 900]);
    }
    expect(deriveWallGeometry(walls).junctions).toHaveLength(1);
  });

  it("cruz formada por quatro pontas dá o mesmo resultado", () => {
    const walls = [
      w("a1", [0, 0], [1000, 0], 200),
      w("a2", [1000, 0], [2000, 0], 200),
      w("b1", [1000, -1000], [1000, 0], 100),
      w("b2", [1000, 0], [1000, 1000], 100),
    ];
    for (const side of ["left", "right"] as const) {
      expectLengths(faces(walls, "a1", side), [950]);
      expectLengths(faces(walls, "a2", side), [950]);
      expectLengths(faces(walls, "b1", side), [900]);
      expectLengths(faces(walls, "b2", side), [900]);
    }
  });

  it("continuação com a mesma espessura não cria canto", () => {
    const walls = [
      w("a", [0, 0], [1000, 0], 150),
      w("b", [1000, 0], [3000, 0], 150),
    ];
    expectLengths(faces(walls, "a", "left"), [1000]);
    expectLengths(faces(walls, "b", "right"), [2000]);
    expect(freeEnds(walls)).toEqual([
      ["a", 150],
      ["b", 150],
    ]);
  });

  it("degrau: a sobra é ponta livre da parede mais grossa, dos dois lados", () => {
    const walls = [
      w("thick", [0, 0], [1000, 0], 200),
      w("thin", [1000, 0], [3000, 0], 100),
    ];
    expectLengths(faces(walls, "thick", "left"), [1000]);
    expectLengths(faces(walls, "thin", "left"), [2000]);
    expect(freeEnds(walls)).toEqual([
      ["thick", 200],
      ["thick", 50],
      ["thick", 50],
      ["thin", 100],
    ]);
  });

  it("parede isolada: duas faces e duas pontas (EC-15)", () => {
    const walls = [w("a", [0, 0], [1000, 0], 100)];
    expectLengths(faces(walls, "a", "left"), [1000]);
    expectLengths(faces(walls, "a", "right"), [1000]);
    expect(freeEnds(walls)).toEqual([
      ["a", 100],
      ["a", 100],
    ]);
  });
});

describe("ângulos (EC-12)", () => {
  const at = (degrees: number, lengthMm = 2000): readonly [number, number] => [
    lengthMm * Math.cos((degrees * Math.PI) / 180),
    lengthMm * Math.sin((degrees * Math.PI) / 180),
  ];

  it.each([
    // Recuo do canto, com paredes de 100 mm: 50 ÷ tan(ângulo ÷ 2).
    [90, 50],
    [45, 120.71068],
    [15, 379.78771],
    [135, 20.71068],
  ])("%d°: o canto recua %d mm em cada face interna", (degrees, setback) => {
    const walls = [
      w("a", [0, 0], [2000, 0], 100),
      w("b", [0, 0], at(degrees), 100),
    ];
    expect(deriveWallGeometry(walls).issues).toEqual([]);
    expectLengths(faces(walls, "a", "left"), [2000 - setback]);
    expectLengths(faces(walls, "b", "right"), [2000 - setback]);
    expectLengths(faces(walls, "a", "right"), [2000 + setback]);
    expectLengths(faces(walls, "b", "left"), [2000 + setback]);
  });

  it("abaixo de 15° não é suportado", () => {
    expect(
      deriveWallGeometry([
        w("a", [0, 0], [2000, 0], 100),
        w("b", [0, 0], at(14.9), 100),
      ]).issues,
    ).toMatchObject([
      {
        code: "junction.angle_unsupported",
        category: "unsupported",
        entity: "wall",
        entityId: "a",
        details: { wallIds: ["a", "b"] },
      },
    ]);
  });

  it("quase alinhadas e de espessuras diferentes: canto distante demais", () => {
    // Distância do canto ≈ 100 ÷ sen(180° − ângulo): 1147 mm em 175° e 1911 mm em 177°. Limite: 1200 mm.
    const issuesAt = (degrees: number) =>
      deriveWallGeometry([
        w("a", [0, 0], [4000, 0], 100),
        w("b", [0, 0], at(degrees, 4000), 300),
      ]).issues.map(({ code }) => code);
    expect(issuesAt(175)).toEqual([]);
    expect(issuesAt(177)).toEqual(["junction.angle_unsupported"]);
  });
});

describe("tolerância do encontro", () => {
  const main = w("a", [0, 0], [2000, 0], 100);
  const branch = (y: number) => w("b", [1000, y], [1000, 1500], 100);

  it("a 1 mm do eixo é junção, sem mover as coordenadas (EC-04, FR-022)", () => {
    const walls = [main, branch(1)];
    const before = structuredClone(walls);
    const { junctions, issues } = deriveWallGeometry(walls);
    expect(junctions).toHaveLength(1);
    expect(issues).toEqual([]);
    expect(walls).toEqual(before);
    expectLengths(faces(walls, "a", "left"), [950, 950]);
  });

  it.each([
    ["não alcança o eixo", 30],
    ["só encosta na face", 50],
    ["passa do eixo sem sair do corpo", -30],
  ])("ponta que %s está desalinhada", (_, y) => {
    expect(deriveWallGeometry([main, branch(y)]).issues).toMatchObject([
      {
        code: "junction.misaligned",
        entityId: "b",
        details: { otherWallId: "a", distanceMm: Math.abs(y) },
      },
    ]);
  });

  it("ponta fora do corpo não é junção nem erro (EC-13)", () => {
    const { junctions, issues } = deriveWallGeometry([main, branch(80)]);
    expect(junctions).toEqual([]);
    expect(issues).toEqual([]);
  });

  it("passar do corpo inteiro é um cruzamento com ponta livre", () => {
    const walls = [main, branch(-200)];
    expect(deriveWallGeometry(walls).issues).toEqual([]);
    expectLengths(faces(walls, "b", "left"), [150, 1450]);
  });

  it("o ponto da junção é o menor em (x, y)", () => {
    const walls = [
      w("a", [0, 0], [1000.6, 0], 100),
      w("b", [1000, 0], [2000, 0], 100),
    ];
    expect(deriveWallGeometry(walls).junctions).toEqual([
      { point: { x: 1000, y: 0 }, wallIds: ["a", "b"] },
    ]);
  });

  it("continuação quase reta, com 1 mm de diferença, não desloca o canto", () => {
    // O encontro das retas das faces ficaria a mais de 300 mm da junção.
    const walls = [
      w("a", [0, 0], [4000, 0], 150),
      w("b", [4000, 1], [8000, 12], 150),
    ];
    expect(deriveWallGeometry(walls).issues).toEqual([]);
    for (const side of ["left", "right"] as const) {
      const [length] = faces(walls, "a", side);
      expect(Math.abs((length ?? NaN) - 4000)).toBeLessThan(1);
    }
  });

  it("pontas a até 1 mm do eixo, em lados opostos, são ambíguas", () => {
    expect(
      deriveWallGeometry([
        main,
        w("b", [1000, 0.9], [1000, 1500], 100),
        w("c", [1000, -0.9], [1000, -1500], 100),
      ]).issues,
    ).toMatchObject([
      { code: "junction.ambiguous", details: { wallIds: ["a", "b", "c"] } },
    ]);
  });

  it("pontas próximas em cadeia são ambíguas, em qualquer ordem", () => {
    const walls = [
      w("a", [0, 0], [-1000, 0], 100),
      w("b", [0.9, 0], [0.9, 1000], 100),
      w("c", [1.8, 0], [1000, 0], 100),
    ];
    const { issues } = deriveWallGeometry(walls);
    expect(issues).toMatchObject([
      {
        code: "junction.ambiguous",
        entityId: "a",
        details: { wallIds: ["a", "b", "c"] },
      },
    ]);
    expect(deriveWallGeometry(walls.toReversed()).issues).toEqual(issues);
  });
});

describe("limite de junções (SEC-003)", () => {
  const grid = (columns: number, rows: number) => [
    ...Array.from({ length: columns }, (_, i) =>
      w(`c${String(i)}`, [i * 500, -500], [i * 500, rows * 500], 100),
    ),
    ...Array.from({ length: rows }, (_, i) =>
      w(`r${String(i)}`, [-500, i * 500], [columns * 500, i * 500], 100),
    ),
  ];

  it("aceita 1.000 junções e para na seguinte", () => {
    const accepted = deriveWallGeometry(grid(40, 25));
    expect(accepted.junctions).toHaveLength(1000);
    expect(accepted.issues).toEqual([]);
    expect(deriveWallGeometry(grid(13, 77))).toMatchObject({
      junctions: [],
      contours: [],
      issues: [{ code: "limit.exceeded", details: { maximum: 1000 } }],
    });
  });

  it("muitas paredes quase no mesmo ponto terminam com erro, e não travam", () => {
    // Cada reta passa a até 0,4 mm do centro: são 19.900 cruzamentos diferentes.
    const star = Array.from({ length: 200 }, (_, i) => {
      const angle = (i * Math.PI) / 200;
      const shift = 0.4 * Math.sin(i * 7);
      const [x, y] = [9000 * Math.cos(angle), 9000 * Math.sin(angle)];
      const [dx, dy] = [-shift * Math.sin(angle), shift * Math.cos(angle)];
      return w(`s${String(i)}`, [dx - x, dy - y], [dx + x, dy + y], 100);
    });
    expect(deriveWallGeometry(star).issues.length).toBeGreaterThan(0);
  });
});
