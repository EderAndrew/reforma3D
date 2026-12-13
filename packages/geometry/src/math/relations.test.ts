import { describe, expect, it } from "vitest";
import type { Result } from "../issues.ts";
import { classifyPointInPolygon, classifySegments } from "./relations.ts";
import type { Point, Segment } from "./shapes.ts";

const p = (x: number, y: number): Point => ({ x, y });
const s = (x1: number, y1: number, x2: number, y2: number): Segment => ({
  start: p(x1, y1),
  end: p(x2, y2),
});
const reversed = ({ start, end }: Segment): Segment => ({
  start: end,
  end: start,
});

function codesOf(result: Result<unknown>) {
  return result.ok ? [] : result.issues.map(({ code, field }) => [code, field]);
}

const base = s(0, 0, 1000, 0);

describe("relação entre segmentos (FR-032, EC-07)", () => {
  it.each([
    ["sem interseção", s(0, 500, 1000, 600), { kind: "disjoint" }],
    ["paralelos", s(0, 500, 1000, 500), { kind: "disjoint" }],
    [
      "retas que se cruzam só fora dos segmentos",
      s(2000, -500, 2000, 500),
      { kind: "disjoint" },
    ],
    [
      "cruzamento",
      s(400, -500, 400, 500),
      { kind: "crossing", point: p(400, 0) },
    ],
    [
      "extremidade compartilhada",
      s(1000, 0, 1000, 800),
      { kind: "shared-endpoint", point: p(1000, 0) },
    ],
    [
      "continuação em linha reta",
      s(1000, 0, 2000, 0),
      { kind: "shared-endpoint", point: p(1000, 0) },
    ],
    [
      "extremidade no meio do outro",
      s(400, 0, 400, 500),
      { kind: "endpoint-on-segment", point: p(400, 0) },
    ],
    [
      "colineares separados",
      s(1500, 0, 2000, 0),
      { kind: "collinear-disjoint" },
    ],
    [
      "sobreposição parcial",
      s(600, 0, 1600, 0),
      { kind: "overlap", start: p(600, 0), end: p(1000, 0) },
    ],
    [
      "um contido no outro",
      s(200, 0, 700, 0),
      { kind: "overlap", start: p(200, 0), end: p(700, 0) },
    ],
    [
      "contido, com uma ponta em comum",
      s(0, 0, 700, 0),
      { kind: "overlap", start: p(0, 0), end: p(700, 0) },
    ],
    ["coincidência total", s(0, 0, 1000, 0), { kind: "coincident" }],
  ])("%s, em qualquer ordem e sentido", (_, other, expected) => {
    for (const [first, second] of [
      [base, other],
      [other, base],
      [reversed(base), other],
      [other, reversed(base)],
      [base, reversed(other)],
      [reversed(other), reversed(base)],
    ] as const) {
      expect(classifySegments(first, second)).toEqual({
        ok: true,
        value: expected,
      });
    }
  });

  it("perto de uma extremidade: toque até 1 mm e cruzamento além (EC-08)", () => {
    expect(classifySegments(base, s(400, -1, 400, 500))).toMatchObject({
      value: { kind: "endpoint-on-segment", point: p(400, -1) },
    });
    expect(classifySegments(base, s(400, -1.01, 400, 500))).toMatchObject({
      value: { kind: "crossing" },
    });
    expect(classifySegments(base, s(400, 1, 400, 500))).toMatchObject({
      value: { kind: "endpoint-on-segment" },
    });
    expect(classifySegments(base, s(400, 1.01, 400, 500))).toMatchObject({
      value: { kind: "disjoint" },
    });
  });

  it("o erro binário não muda a resposta em exatos 1 mm (EC-09)", () => {
    // Em ponto flutuante, 2.2 − 1.2 é maior que 1.
    expect(2.2 - 1.2).toBeGreaterThan(1);
    expect(
      classifySegments(s(0, 1.2, 1000, 1.2), s(400, 2.2, 400, 95_000)),
    ).toMatchObject({ value: { kind: "endpoint-on-segment" } });
  });

  it("canto com as duas pontas passando 0,9 mm não é sobreposição", () => {
    expect(
      classifySegments(s(0, 0, 1000.9, 0), s(1000, -0.9, 1000, 800)),
    ).toMatchObject({ value: { kind: "endpoint-on-segment" } });
  });

  it("quase colineares são classificados pela tolerância (EC-06)", () => {
    // Desvio de 1 mm na ponta, como o que o arredondamento de uma diagonal produz.
    expect(classifySegments(base, s(500, 0, 1500, 1))).toMatchObject({
      value: { kind: "overlap" },
    });
    expect(classifySegments(s(0, 0, 500, 1), s(250, 0, 750, 0))).toMatchObject({
      value: { kind: "overlap" },
    });
    expect(classifySegments(base, s(0, 1, 1000, 1))).toMatchObject({
      value: { kind: "coincident" },
    });
    expect(classifySegments(base, s(0, 2, 1000, 2))).toMatchObject({
      value: { kind: "disjoint" },
    });
  });

  it("segmentos muito longos que se cruzam em ângulo mínimo ainda se cruzam", () => {
    expect(
      classifySegments(s(-90_000, 0, 90_000, 0), s(-90_000, -20, 90_000, 20)),
    ).toEqual({ ok: true, value: { kind: "crossing", point: p(0, 0) } });
  });

  it("recusa segmento nulo e coordenada inválida", () => {
    expect(codesOf(classifySegments(base, s(5, 5, 5, 5)))).toEqual([
      ["segment.zero_length", "b"],
    ]);
    expect(codesOf(classifySegments(s(NaN, 0, 1, 1), base))).toEqual([
      ["number.not_finite", "a.start.x"],
    ]);
  });
});

describe("relação entre ponto e polígono", () => {
  // Polígonos das Fixtures C (em L) e D (canto cortado), com as medidas da spec.
  const fixtureC = [
    p(0, 0),
    p(5000, 0),
    p(5000, 2000),
    p(3000, 2000),
    p(3000, 4000),
    p(0, 4000),
  ];
  const fixtureD = [
    p(0, 0),
    p(5000, 0),
    p(5000, 2000),
    p(2000, 6000),
    p(0, 6000),
  ];

  it.each([
    ["C: braço inferior", fixtureC, p(4000, 1000), "inside"],
    ["C: braço superior", fixtureC, p(1000, 3000), "inside"],
    ["C: na altura de um vértice", fixtureC, p(1000, 2000), "inside"],
    ["C: canto recortado", fixtureC, p(4000, 3000), "outside"],
    [
      "C: à esquerda, na altura de um vértice",
      fixtureC,
      p(-500, 2000),
      "outside",
    ],
    ["C: à esquerda, na altura da base", fixtureC, p(-500, 0), "outside"],
    ["C: no lado interno", fixtureC, p(4000, 2000), "boundary"],
    ["C: no vértice interno", fixtureC, p(3000, 2000), "boundary"],
    ["D: dentro, perto da diagonal", fixtureD, p(3400, 3900), "inside"],
    ["D: no meio da diagonal", fixtureD, p(3500, 4000), "boundary"],
    ["D: no canto cortado", fixtureD, p(4500, 5000), "outside"],
  ])("%s", (_, polygon, point, expected) => {
    for (const points of [polygon, polygon.toReversed()]) {
      expect(classifyPointInPolygon(point, points)).toEqual({
        ok: true,
        value: expected,
      });
    }
  });

  it("o limite tem 1 mm para cada lado", () => {
    const classify = (y: number) =>
      classifyPointInPolygon(p(1000, y), fixtureC);
    expect(classify(1)).toMatchObject({ value: "boundary" });
    expect(classify(-1)).toMatchObject({ value: "boundary" });
    expect(classify(1.01)).toMatchObject({ value: "inside" });
    expect(classify(-1.01)).toMatchObject({ value: "outside" });
  });

  it("recusa polígono inválido e ponto inválido", () => {
    expect(
      codesOf(classifyPointInPolygon(p(0, 0), [p(0, 0), p(9, 9)])),
    ).toEqual([["polygon.too_few_points", "points"]]);
    expect(codesOf(classifyPointInPolygon(p(0, NaN), fixtureC))).toEqual([
      ["number.not_finite", "point.y"],
    ]);
  });
});
