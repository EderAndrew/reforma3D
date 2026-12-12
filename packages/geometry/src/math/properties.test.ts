import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { Result } from "../issues.ts";
import {
  distance,
  polygonArea,
  polygonOrientation,
  polygonPerimeter,
} from "./primitives.ts";
import { classifyPointInPolygon, classifySegments } from "./relations.ts";
import type { Point, Segment } from "./shapes.ts";

/** Semente fixa: a mesma sequência em toda execução (FR-142). */
const RUN = { seed: 20_261_212, numRuns: 500 };

/** Muito acima do erro binário e muito abaixo do NFR-001 (1 mm e 1.000 mm²). */
const LENGTH_ERROR_MM = 1e-6;
const AREA_ERROR_MM2 = 1e-1;

function valueOf<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(result.issues.map((i) => i.code).join());
  return result.value;
}

const coordinate = fc.double({ min: -30_000, max: 30_000, noNaN: true });
const point = fc.record({ x: coordinate, y: coordinate });
const angle = fc.double({ min: -Math.PI, max: Math.PI, noNaN: true });

/** Vértices em ângulos iguais e raios variados ao redor da origem: sempre um polígono simples. */
const polygon = fc
  .array(fc.double({ min: 1000, max: 20_000, noNaN: true }), {
    minLength: 3,
    maxLength: 12,
  })
  .map((radii) =>
    radii.map((radius, index): Point => {
      const turn = (2 * Math.PI * index) / radii.length;
      return { x: radius * Math.cos(turn), y: radius * Math.sin(turn) };
    }),
  );

const translate = (by: Point) => (at: Point) => ({
  x: at.x + by.x,
  y: at.y + by.y,
});
const rotate = (by: number) => (at: Point) => ({
  x: at.x * Math.cos(by) - at.y * Math.sin(by),
  y: at.x * Math.sin(by) + at.y * Math.cos(by),
});

describe("propriedades", () => {
  it("a distância é simétrica e não muda com translação e rotação", () => {
    fc.assert(
      fc.property(point, point, point, angle, (a, b, by, turn) => {
        const expected = valueOf(distance(a, b));
        expect(valueOf(distance(b, a))).toBe(expected);
        for (const move of [translate(by), rotate(turn)]) {
          const moved = valueOf(distance(move(a), move(b)));
          expect(Math.abs(moved - expected)).toBeLessThan(LENGTH_ERROR_MM);
        }
      }),
      RUN,
    );
  });

  it("área e perímetro não mudam com translação, rotação, sentido nem ponto inicial", () => {
    fc.assert(
      fc.property(polygon, point, angle, fc.nat(11), (points, by, turn, n) => {
        const area = valueOf(polygonArea(points));
        const perimeter = valueOf(polygonPerimeter(points));
        const first = n % points.length;
        for (const other of [
          points.map(translate(by)),
          points.map(rotate(turn)),
          points.toReversed(),
          [...points.slice(first), ...points.slice(0, first)],
        ]) {
          expect(Math.abs(valueOf(polygonArea(other)) - area)).toBeLessThan(
            AREA_ERROR_MM2,
          );
          expect(
            Math.abs(valueOf(polygonPerimeter(other)) - perimeter),
          ).toBeLessThan(LENGTH_ERROR_MM);
        }
        expect(valueOf(polygonOrientation(points))).toBe("counterclockwise");
        expect(valueOf(polygonOrientation(points.toReversed()))).toBe(
          "clockwise",
        );
      }),
      RUN,
    );
  });

  it("a relação entre segmentos não depende da ordem nem do sentido", () => {
    // Uma grade pequena com desvios próximos da tolerância gera muitos toques e sobreposições.
    const near = fc
      .tuple(fc.integer({ min: 0, max: 3 }), fc.integer({ min: -12, max: 12 }))
      .map(([cell, tenth]) => cell * 100 + tenth / 10);
    const nearPoint = fc.record({ x: near, y: near });
    const segment = fc
      .record({ start: nearPoint, end: nearPoint })
      .filter(({ start, end }) => valueOf(distance(start, end)) > 1);
    const reversed = ({ start, end }: Segment) => ({ start: end, end: start });
    const kinds = new Set<string>();

    fc.assert(
      fc.property(segment, segment, (a, b) => {
        const expected = valueOf(classifySegments(a, b));
        kinds.add(expected.kind);
        expect(valueOf(classifySegments(b, a))).toEqual(expected);
        expect(valueOf(classifySegments(reversed(a), b))).toEqual(expected);
        expect(valueOf(classifySegments(b, reversed(a)))).toEqual(expected);
      }),
      { ...RUN, numRuns: 5000 },
    );
    // A amostra precisa passar pelos sete casos, ou a propriedade provaria pouco.
    expect(kinds.size).toBe(7);
  });

  it("nenhuma operação altera a entrada, e repetir dá o mesmo resultado", () => {
    fc.assert(
      fc.property(polygon, point, (points, at) => {
        const frozen = Object.freeze(points.map((item) => Object.freeze(item)));
        Object.freeze(at);
        const before = structuredClone(frozen);
        const run = () => [
          polygonArea(frozen),
          polygonPerimeter(frozen),
          polygonOrientation(frozen),
          classifyPointInPolygon(at, frozen),
        ];
        expect(run()).toEqual(run());
        expect(frozen).toEqual(before);
      }),
      RUN,
    );
  });
});
