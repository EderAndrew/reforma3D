import { analyzeProject } from "@repo/geometry/analysis";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { MAX_COORDINATE_MM } from "@repo/geometry/limits";
import type { Bounds } from "@repo/geometry/shapes";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  type ProjectPoint,
  type ScenePoint,
  sceneOriginOf,
  toProject,
  toScene,
} from "./coordinates.ts";

/**
 * Transformação do Geometry Core para a cena (FR-020 a FR-023, NFR-001, R-04, ADR-0004):
 * `(x, y, z) → (x − cx, z, −(y − cy)) ÷ 1000`. Planta em mm, com Y para cima e Z como elevação. Cena em metros,
 * com Y para cima.
 */

/** Teto do NFR-001, em mm. Não é tolerância do domínio: é comparação de desenho. */
const MAX_ERROR_MM = 0.1;

const ORIGIN = { xMm: 0, yMm: 0 };

/** Como a GPU recebe: cada coordenada em precisão simples. */
const toFloat32 = ([x, y, z]: ScenePoint): ScenePoint => [
  Math.fround(x),
  Math.fround(y),
  Math.fround(z),
];

const errorMm = (a: ProjectPoint, b: ProjectPoint): number =>
  Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

const bounds = (
  [minX, minY]: readonly [number, number],
  [maxX, maxY]: readonly [number, number],
): Bounds => ({ min: { x: minX, y: minY }, max: { x: maxX, y: maxY } });

const subtract = (a: ScenePoint, b: ScenePoint): ScenePoint => [
  a[0] - b[0],
  a[1] - b[1],
  a[2] - b[2],
];

const cross = (a: ScenePoint, b: ScenePoint): ScenePoint => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

const dot = (a: ScenePoint, b: ScenePoint): number =>
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const coordinate = fc.double({
  min: -MAX_COORDINATE_MM,
  max: MAX_COORDINATE_MM,
  noNaN: true,
  noDefaultInfinity: true,
});
const elevation = fc.double({ min: 0, max: 20_000, noNaN: true });
const point = fc.record({ x: coordinate, y: coordinate, z: elevation });

describe("toScene: eixos", () => {
  it.each<[string, ProjectPoint, ScenePoint]>([
    ["origem", { x: 0, y: 0, z: 0 }, [0, 0, 0]],
    ["X da planta vira X da cena", { x: 1000, y: 0, z: 0 }, [1, 0, 0]],
    ["Y da planta vira −Z da cena", { x: 0, y: 1000, z: 0 }, [0, 0, -1]],
    ["elevação vira Y da cena", { x: 0, y: 0, z: 1000 }, [0, 1, 0]],
    ["negativos", { x: -2500, y: -400, z: 2700 }, [-2.5, 2.7, 0.4]],
  ])("%s", (_, input, expected) => {
    const result = toScene(input, ORIGIN);

    expect(result.map((value) => value + 0)).toEqual(expected);
  });

  it("subtrai o centro só em planta, e não na elevação", () => {
    const result = toScene(
      { x: 5000, y: 3000, z: 500 },
      { xMm: 5000, yMm: 3000 },
    );

    expect(result.map((value) => value + 0)).toEqual([0, 0.5, 0]);
  });
});

describe("sceneOriginOf", () => {
  it("é o centro dos limites", () => {
    expect(sceneOriginOf(bounds([-75, -75], [4075, 5075]))).toEqual({
      xMm: 2000,
      yMm: 2500,
    });
  });

  it("sem limites, a origem fica no zero", () => {
    expect(sceneOriginOf(null)).toEqual({ xMm: 0, yMm: 0 });
  });

  it("na casa de referência, centraliza os limites da análise", () => {
    const { bounds: houseBounds } = analyzeProject(referenceHouse.project);
    if (houseBounds === null) throw new Error("Fixture F sem limites");
    const origin = sceneOriginOf(houseBounds);
    const [minX, , maxZ] = toScene({ ...houseBounds.min, z: 0 }, origin);
    const [maxX, , minZ] = toScene({ ...houseBounds.max, z: 0 }, origin);

    expect(minX).toBeCloseTo(-maxX, 12);
    expect(minZ).toBeCloseTo(-maxZ, 12);
  });
});

describe("ida e volta (FR-021, NFR-001)", () => {
  it("toProject desfaz toScene em precisão dupla", () => {
    fc.assert(
      fc.property(point, coordinate, coordinate, (input, cx, cy) => {
        const origin = { xMm: cx, yMm: cy };
        const back = toProject(toScene(input, origin), origin);

        expect(errorMm(back, input)).toBeLessThan(1e-6);
      }),
      { seed: 3001, numRuns: 2000 },
    );
  });

  it.each<[string, ProjectPoint]>([
    ["canto (+100 m, +100 m)", { x: 100_000, y: 100_000, z: 0 }],
    ["canto (−100 m, −100 m)", { x: -100_000, y: -100_000, z: 0 }],
    ["canto (+100 m, −100 m)", { x: 100_000, y: -100_000, z: 10_000 }],
    ["canto (−100 m, +100 m)", { x: -100_000, y: 100_000, z: 20_000 }],
  ])(
    "%s em precisão simples, com a origem no zero, erra até 0,1 mm",
    (_, input) => {
      const back = toProject(toFloat32(toScene(input, ORIGIN)), ORIGIN);

      expect(errorMm(back, input)).toBeLessThanOrEqual(MAX_ERROR_MM);
    },
  );

  it("qualquer ponto da faixa, em precisão simples, erra até 0,1 mm", () => {
    fc.assert(
      fc.property(point, coordinate, coordinate, (input, cx, cy) => {
        // O projeto cabe em ±100 m, então o centro também, e a distância local não passa de 200 m.
        const origin = { xMm: cx, yMm: cy };
        const back = toProject(toFloat32(toScene(input, origin)), origin);

        expect(errorMm(back, input)).toBeLessThanOrEqual(MAX_ERROR_MM);
      }),
      { seed: 3002, numRuns: 5000 },
    );
  });
});

describe("preserva a forma (FR-020, FR-021, FR-023)", () => {
  it("distâncias, divididas por 1000", () => {
    fc.assert(
      fc.property(point, point, coordinate, coordinate, (a, b, cx, cy) => {
        const origin = { xMm: cx, yMm: cy };
        const [sa, sb] = [toScene(a, origin), toScene(b, origin)];
        const sceneMeters = Math.hypot(...subtract(sa, sb));

        expect(sceneMeters * 1000).toBeCloseTo(errorMm(a, b), 4);
      }),
      { seed: 3003, numRuns: 2000 },
    );
  });

  it("ângulos entre direções", () => {
    fc.assert(
      fc.property(point, point, point, (a, b, c) => {
        const [sa, sb, sc] = [a, b, c].map((item) => toScene(item, ORIGIN));
        if (sa === undefined || sb === undefined || sc === undefined) return;
        const plan = (from: ProjectPoint, to: ProjectPoint): ScenePoint => [
          to.x - from.x,
          to.y - from.y,
          to.z - from.z,
        ];
        const [u, v] = [plan(a, b), plan(a, c)];
        // Direção de vetor quase nulo não é definida: o cosseno ficaria só com o erro de arredondamento.
        fc.pre(Math.hypot(...u) >= 1 && Math.hypot(...v) >= 1);
        const [su, sv] = [subtract(sb, sa), subtract(sc, sa)];
        const cosine = (p: ScenePoint, q: ScenePoint): number =>
          dot(p, q) / (Math.hypot(...p) * Math.hypot(...q));

        expect(cosine(su, sv)).toBeCloseTo(cosine(u, v), 9);
      }),
      { seed: 3004, numRuns: 2000 },
    );
  });

  it("é rotação, sem espelhar: os eixos da planta formam base direita na cena", () => {
    const at = (x: number, y: number, z: number) =>
      toScene({ x, y, z }, ORIGIN);
    const [ex, ey, ez] = [at(1000, 0, 0), at(0, 1000, 0), at(0, 0, 1000)];

    expect(dot(cross(ex, ey), ez) + 0).toBe(1);
  });

  it("um contorno anti-horário em planta continua anti-horário visto de cima", () => {
    // Vista de cima na cena: olhando para −Y, com X à direita e −Z para cima na tela, como a planta.
    const square = [
      { x: 0, y: 0, z: 0 },
      { x: 1000, y: 0, z: 0 },
      { x: 1000, y: 1000, z: 0 },
      { x: 0, y: 1000, z: 0 },
    ].map((item) => toScene(item, ORIGIN));
    const area = square.reduce((sum, [x1, , z1], index) => {
      const next = square[(index + 1) % square.length];
      if (next === undefined) return sum;
      const [x2, , z2] = next;
      return sum + (x1 * -z2 - x2 * -z1) / 2;
    }, 0);

    expect(area).toBeCloseTo(1, 12);
  });

  it("o lado de cada face é mantido: a esquerda de uma parede continua à esquerda", () => {
    // Parede de (0, 0) a (1000, 0): a esquerda, olhando do início para o fim, é +Y na planta (ADR-0005).
    const [start, end, left] = [
      toScene({ x: 0, y: 0, z: 0 }, ORIGIN),
      toScene({ x: 1000, y: 0, z: 0 }, ORIGIN),
      toScene({ x: 500, y: 100, z: 0 }, ORIGIN),
    ];
    const up: ScenePoint = [0, 1, 0];
    const side = dot(cross(subtract(end, start), subtract(left, start)), up);

    expect(side).toBeGreaterThan(0);
  });
});

describe("centralização (FR-022, EC-12, EC-13)", () => {
  const house = [
    { x: 0, y: 0, z: 0 },
    { x: 10_300, y: 0, z: 2700 },
    { x: 10_300, y: 6400, z: 0 },
    { x: 1234.5, y: 4321.25, z: 1100 },
  ];
  const houseBounds = bounds([0, 0], [10_300, 6400]);

  const sceneOf = (dx: number, dy: number) => {
    const moved = house.map(({ x, y, z }) => ({ x: x + dx, y: y + dy, z }));
    const origin = sceneOriginOf(bounds([dx, dy], [10_300 + dx, 6400 + dy]));
    return moved.map((item) => toFloat32(toScene(item, origin)));
  };

  const reference = sceneOf(0, 0);

  it.each([
    ["em coordenadas negativas", -20_000, -15_000],
    ["a 100 m da origem", MAX_COORDINATE_MM - 10_300, MAX_COORDINATE_MM - 6400],
    ["no canto negativo da faixa", -MAX_COORDINATE_MM, -MAX_COORDINATE_MM],
  ])("a casa %s fica igual à casa na origem", (_, dx, dy) => {
    const scene = sceneOf(dx, dy);

    scene.forEach((item, index) => {
      const expected = reference[index];
      if (expected === undefined) throw new Error("ponto ausente");
      const differenceMm = Math.hypot(...subtract(item, expected)) * 1000;
      expect(differenceMm).toBeLessThanOrEqual(MAX_ERROR_MM);
    });
  });

  it("é reversível: a volta devolve a posição no projeto", () => {
    const origin = sceneOriginOf(houseBounds);

    house.forEach((item) => {
      expect(
        errorMm(toProject(toScene(item, origin), origin), item),
      ).toBeLessThan(1e-9);
    });
  });
});

describe("determinismo e entrada", () => {
  it("não altera o ponto nem a origem", () => {
    const input = Object.freeze({ x: 1, y: 2, z: 3 });
    const origin = Object.freeze({ xMm: 4, yMm: 5 });

    expect(() => toScene(input, origin)).not.toThrow();
    expect(() =>
      toProject(Object.freeze([1, 2, 3] as const), origin),
    ).not.toThrow();
  });

  it("não arredonda: frações de milímetro passam inteiras", () => {
    expect(toScene({ x: 0.1, y: 0, z: 0 }, ORIGIN)[0]).toBe(0.1 / 1000);
  });
});
