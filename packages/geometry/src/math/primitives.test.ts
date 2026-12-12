import { describe, expect, it } from "vitest";
import type { IssueCode, Result } from "../issues.ts";
import { MAX_COORDINATE_MM, MAX_POLYGON_VERTICES } from "../limits.ts";
import {
  angleBetween,
  areCollinear,
  boundsOf,
  direction,
  distance,
  midpoint,
  normalize,
  polygonArea,
  polygonOrientation,
  polygonPerimeter,
  projectPointOnSegment,
  validatePolygon,
} from "./primitives.ts";
import type { Point, Polygon, Segment } from "./shapes.ts";

const p = (x: number, y: number): Point => ({ x, y });
const s = (x1: number, y1: number, x2: number, y2: number): Segment => ({
  start: p(x1, y1),
  end: p(x2, y2),
});

function valueOf<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(result.issues.map((i) => i.code).join());
  return result.value;
}

function codesOf(result: Result<unknown>): IssueCode[] {
  return result.ok ? [] : result.issues.map(({ code }) => code);
}

const square = [p(0, 0), p(1000, 0), p(1000, 1000), p(0, 1000)];

describe("distância e ponto médio", () => {
  it("3-4-5, nos dois sentidos", () => {
    expect(distance(p(0, 0), p(3000, 4000))).toEqual({ ok: true, value: 5000 });
    expect(distance(p(3000, 4000), p(0, 0))).toEqual({ ok: true, value: 5000 });
  });

  it("aceita coordenadas negativas e pontos coincidentes (EC-02, EC-04)", () => {
    expect(valueOf(distance(p(-1000, -1000), p(2000, 3000)))).toBe(5000);
    expect(valueOf(distance(p(7, 7), p(7, 7)))).toBe(0);
    expect(valueOf(distance(p(0, 0), p(0.5, 0)))).toBe(0.5);
  });

  it("aceita coordenadas até o limite e recusa a seguinte (EC-03)", () => {
    const max = MAX_COORDINATE_MM;
    expect(valueOf(distance(p(-max, 0), p(max, 0)))).toBe(200_000);
    expect(distance(p(0, 0), p(0, max + 0.001))).toMatchObject({
      ok: false,
      issues: [{ code: "limit.exceeded", category: "limit", field: "b.y" }],
    });
  });

  it("ponto médio", () => {
    expect(midpoint(p(-1000, 0), p(2000, 500))).toEqual({
      ok: true,
      value: p(500, 250),
    });
  });
});

describe("direção e normalização", () => {
  it("devolve um vetor de tamanho 1", () => {
    expect(direction(s(1000, 1000, 4000, 5000))).toEqual({
      ok: true,
      value: p(0.6, 0.8),
    });
    expect(normalize(p(0, -20))).toEqual({ ok: true, value: p(0, -1) });
    expect(normalize(p(0.6, 0.8))).toEqual({ ok: true, value: p(0.6, 0.8) });
  });

  it("segmento nulo ou menor que a coincidência não tem direção (EC-05)", () => {
    for (const segment of [s(5, 5, 5, 5), s(5, 5, 6, 5)]) {
      expect(codesOf(direction(segment))).toEqual(["segment.zero_length"]);
    }
    expect(codesOf(direction(s(5, 5, 6.01, 5)))).toEqual([]);
    expect(codesOf(normalize(p(0, 0)))).toEqual(["segment.zero_length"]);
  });

  it("recusa vetores que nenhum par de pontos aceitos produz", () => {
    expect(codesOf(normalize(p(1e308, 1e308)))).toEqual([
      "limit.exceeded",
      "limit.exceeded",
    ]);
  });
});

describe("ângulo entre segmentos", () => {
  const right = s(0, 0, 1000, 0);
  const up = s(500, 500, 500, 900);
  const left = s(0, 0, -1000, 0);

  it("é positivo no sentido anti-horário, em radianos", () => {
    expect(valueOf(angleBetween(right, up))).toBeCloseTo(Math.PI / 2, 12);
    expect(valueOf(angleBetween(up, right))).toBeCloseTo(-Math.PI / 2, 12);
    expect(valueOf(angleBetween(right, s(0, 0, 100, 100)))).toBeCloseTo(
      Math.PI / 4,
      12,
    );
  });

  it("sentidos opostos dão π nas duas ordens, nunca −π", () => {
    expect(valueOf(angleBetween(right, left))).toBe(Math.PI);
    expect(valueOf(angleBetween(left, right))).toBe(Math.PI);
    expect(valueOf(angleBetween(right, right))).toBe(0);
    expect(valueOf(angleBetween(left, left))).toBe(0);
  });

  it("aponta qual dos segmentos é nulo (EC-05)", () => {
    expect(angleBetween(right, s(1, 1, 1, 1))).toMatchObject({
      ok: false,
      issues: [{ code: "segment.zero_length", field: "b" }],
    });
  });
});

describe("projeção de ponto sobre segmento", () => {
  const wall = s(1000, 1000, 5000, 1000);

  it.each([
    ["dentro", p(2000, 1300), p(2000, 1000), 1000, 300, true],
    ["depois do fim", p(6000, 700), p(6000, 1000), 5000, 300, false],
    ["antes do início", p(0, 1000), p(0, 1000), -1000, 0, false],
    ["a 1 mm do fim", p(5001, 1000), p(5001, 1000), 4001, 0, true],
  ])("%s", (_, point, projected, offsetMm, distanceMm, isOnSegment) => {
    expect(projectPointOnSegment(point, wall)).toEqual({
      ok: true,
      value: { point: projected, offsetMm, distanceMm, isOnSegment },
    });
  });

  it("recusa segmento nulo", () => {
    expect(codesOf(projectPointOnSegment(p(0, 0), s(1, 1, 1, 1)))).toEqual([
      "segment.zero_length",
    ]);
  });
});

describe("colinearidade", () => {
  const base = s(0, 0, 1000, 0);

  it.each([
    ["na mesma reta, separados", s(2000, 0, 3000, 0), true],
    ["em sentido oposto", s(3000, 0, 2000, 0), true],
    ["a 1 mm de distância", s(2000, 1, 3000, 1), true],
    ["paralelo a 2 mm", s(2000, 2, 3000, 2), false],
    ["inclinado", s(1000, 0, 2000, 100), false],
    ["perpendicular", s(1000, 0, 1000, 500), false],
  ])("%s", (_, other, expected) => {
    expect(valueOf(areCollinear(base, other))).toBe(expected);
    expect(valueOf(areCollinear(other, base))).toBe(expected);
  });
});

describe("polígonos", () => {
  const shapes: [string, Polygon, number, number][] = [
    ["quadrado", square, 1_000_000, 4000],
    [
      "L da Fixture C",
      [
        p(0, 0),
        p(5000, 0),
        p(5000, 2000),
        p(3000, 2000),
        p(3000, 4000),
        p(0, 4000),
      ],
      16_000_000,
      18_000,
    ],
    [
      "canto cortado da Fixture D",
      [p(0, 0), p(5000, 0), p(5000, 2000), p(2000, 6000), p(0, 6000)],
      24_000_000,
      20_000,
    ],
    ["triângulo 3-4-5", [p(0, 0), p(4000, 0), p(0, 3000)], 6_000_000, 12_000],
    [
      "vértice no meio de um lado reto",
      [p(0, 0), p(500, 0), p(1000, 0), p(1000, 1000), p(0, 1000)],
      1_000_000,
      4000,
    ],
  ];

  it.each(shapes)("%s: área e perímetro", (_, polygon, area, perimeter) => {
    expect(polygonArea(polygon)).toEqual({ ok: true, value: area });
    expect(polygonPerimeter(polygon)).toEqual({ ok: true, value: perimeter });
  });

  it("orientação invertida tem as mesmas medidas (EC-17)", () => {
    const clockwise = square.toReversed();
    expect(valueOf(polygonOrientation(square))).toBe("counterclockwise");
    expect(valueOf(polygonOrientation(clockwise))).toBe("clockwise");
    expect(valueOf(polygonArea(clockwise))).toBe(1_000_000);
    expect(valueOf(polygonPerimeter(clockwise))).toBe(4000);
  });

  it("mantém a precisão no limite das coordenadas (EC-03)", () => {
    const max = MAX_COORDINATE_MM;
    const corner = [
      p(max - 0.3, max - 0.3 - 10),
      p(max - 0.3, max - 0.3),
      p(max - 10.3, max - 0.3),
      p(max - 10.3, max - 10.3),
    ];
    expect(valueOf(polygonArea(corner))).toBeCloseTo(100, 8);
  });

  it.each<[string, Polygon, IssueCode]>([
    ["dois pontos", [p(0, 0), p(9, 9)], "polygon.too_few_points"],
    [
      "ponto consecutivo repetido",
      [p(0, 0), p(1000, 0), p(1000, 0.9), p(0, 1000)],
      "polygon.repeated_points",
    ],
    [
      "primeiro ponto repetido no fim",
      [...square, p(0, 0)],
      "polygon.repeated_points",
    ],
    [
      "contorno que passa duas vezes no mesmo ponto",
      [
        p(0, 0),
        p(500, 500),
        p(1000, 0),
        p(1000, 1000),
        p(500, 500),
        p(0, 1000),
      ],
      "polygon.repeated_points",
    ],
    [
      "gravata, com soma das áreas igual a zero",
      [p(0, 0), p(1000, 1000), p(1000, 0), p(0, 1000)],
      "polygon.self_intersecting",
    ],
    [
      "vértice encostado em outro lado",
      [p(0, 0), p(1000, 0), p(1000, 1000), p(500, 0), p(0, 1000)],
      "polygon.self_intersecting",
    ],
    [
      "lado que volta sobre o anterior",
      [p(0, 0), p(1000, 0), p(500, 0), p(500, 1000)],
      "polygon.self_intersecting",
    ],
    [
      "todos os pontos na mesma reta",
      [p(0, 0), p(1000, 1000), p(400, 400)],
      "polygon.zero_area",
    ],
    [
      "faixa mais fina que a coincidência",
      [p(0, 0), p(1000, 0), p(500, 0.9)],
      "polygon.zero_area",
    ],
  ])("%s é identificado e não tem medidas (EC-18)", (_, polygon, code) => {
    for (const operation of [
      validatePolygon,
      polygonArea,
      polygonPerimeter,
      polygonOrientation,
    ]) {
      expect(codesOf(operation(polygon))).toEqual([code]);
    }
  });

  it("validatePolygon devolve os mesmos pontos, sem corrigir nada", () => {
    const clockwise = square.toReversed();
    expect(valueOf(validatePolygon(clockwise))).toBe(clockwise);
  });

  it("limita a quantidade de vértices antes de comparar lados", () => {
    const ring = (count: number) =>
      Array.from({ length: count }, (_, index) => {
        const angle = (2 * Math.PI * index) / count;
        return p(50_000 * Math.cos(angle), 50_000 * Math.sin(angle));
      });
    expect(codesOf(validatePolygon(ring(MAX_POLYGON_VERTICES)))).toEqual([]);
    expect(validatePolygon(ring(MAX_POLYGON_VERTICES + 1))).toMatchObject({
      ok: false,
      issues: [{ code: "limit.exceeded", details: { count: 1001 } }],
    });
  });
});

describe("limites espaciais", () => {
  it("envolve todos os pontos", () => {
    expect(boundsOf([p(5, -3), p(-2, 8), p(0, 0)])).toEqual({
      ok: true,
      value: { min: p(-2, -3), max: p(5, 8) },
    });
  });

  it("não existem sem pontos", () => {
    expect(boundsOf([])).toEqual({ ok: true, value: null });
  });
});

describe("coordenadas inválidas (EC-01)", () => {
  it.each([NaN, Infinity, -Infinity])(
    "%d é recusado por toda operação",
    (bad) => {
      const point = p(0, bad);
      const segment = { start: p(0, 0), end: point };
      const good = s(0, 0, 1000, 0);
      const results: Result<unknown>[] = [
        distance(p(0, 0), point),
        midpoint(point, p(0, 0)),
        direction(segment),
        normalize(point),
        angleBetween(good, segment),
        projectPointOnSegment(point, good),
        projectPointOnSegment(p(0, 0), segment),
        areCollinear(segment, good),
        validatePolygon([...square, point]),
        polygonArea([...square, point]),
        polygonPerimeter([...square, point]),
        polygonOrientation([...square, point]),
        boundsOf([point]),
      ];
      for (const result of results) {
        expect(codesOf(result)).toEqual(["number.not_finite"]);
      }
    },
  );

  it("informa todos os campos com problema", () => {
    expect(distance(p(NaN, 1), p(0, 1e9))).toMatchObject({
      ok: false,
      issues: [{ field: "b.y" }, { field: "a.x" }],
    });
  });
});
