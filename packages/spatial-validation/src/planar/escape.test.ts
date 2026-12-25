import type { Point, Polygon } from "@repo/geometry/shapes";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { escapeMm, escapeVector, type Stretch } from "./escape.ts";
import { horizontalOverlap } from "./overlap.ts";
import { pieceOf } from "./piece.ts";

const rectangle = (x0: number, y0: number, x1: number, y1: number): Polygon => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
];

/** Um muro de 3.000 × 150 ao longo de x. */
const WALL = rectangle(0, 0, 3000, 150);
const AXIS = { origin: { x: 0, y: 0 }, dx: 1, dy: 0 };
const stretch = (
  fromMm: number,
  toMm: number,
  core: Polygon = WALL,
): Stretch => ({ core, axis: AXIS, fromMm, toMm });
const whole = [stretch(-Infinity, Infinity)];
/** Com um vão de 800, de 500 a 1.300. */
const withDoor = [stretch(-Infinity, 500), stretch(1300, Infinity)];
/** Um móvel de 800 × 550, que atravessa o muro e morde 150 do batente. */
const bitten = rectangle(350, -200, 1150, 350);

describe("quanto afastar (FR-050, R-05)", () => {
  it("sem vão, é sair pela face mais próxima", () => {
    expect(escapeMm(bitten, whole)).toBeCloseTo(350, 6);
  });

  it("junto a um vão, é só o que morde o batente", () => {
    expect(escapeMm(bitten, withDoor)).toBeCloseTo(150, 6);
  });

  it("é zero sem sobreposição e no contato", () => {
    expect(escapeMm(rectangle(0, 400, 800, 950), whole)).toBe(0);
    expect(escapeMm(rectangle(0, 150, 800, 700), whole)).toBe(0);
    expect(escapeMm(rectangle(500, -200, 1300, 350), withDoor)).toBe(0);
    expect(escapeMm(bitten, [])).toBe(0);
  });

  it("trechos vizinhos sem folga valem como um só", () => {
    const split = [
      stretch(-Infinity, 900),
      stretch(900, 1000),
      stretch(1000, Infinity),
    ];
    // Sai pela face de cima (250), e não por uma emenda.
    expect(escapeMm(rectangle(850, -100, 1050, 300), split)).toBeCloseTo(
      250,
      5,
    );
  });

  it("corpo não convexo: sai dos dois braços de uma vez", () => {
    // Um L de braços com 100, dividido em dois retângulos e em quatro triângulos.
    const arms = [
      rectangle(0, 0, 1000, 100),
      rectangle(0, 100, 100, 1000),
    ].flatMap((arm) => {
      const [a, b, c, d] = arm as [Point, Point, Point, Point];
      return [
        [a, b, c],
        [a, c, d],
      ];
    });
    const footprint = rectangle(50, 50, 250, 250);
    const found = escapeMm(
      footprint,
      arms.map((core) => stretch(-Infinity, Infinity, core)),
    );
    expect(found).toBeCloseTo(50 * Math.SQRT2, 5);
  });

  it("com a saída a mais de um raio de busca, vale a mesma medida, e os trechos distantes também", () => {
    // Um bloco de 6 m de largura por 8 m de fundo sobre um muro comprido, com um segundo trecho a 90 m.
    const block = rectangle(0, -100, 6000, 7900);
    const stretches = [
      stretch(-5000, 9000, rectangle(-5000, 0, 9000, 150)),
      stretch(90_000, 91_000, rectangle(90_000, 0, 91_000, 150)),
    ];
    expect(escapeMm(block, stretches)).toBeCloseTo(150 + 100, 6);
    expect(escapeMm(rectangle(0, -4000, 6000, 4000), stretches)).toBeCloseTo(
      4000,
      6,
    );
  });

  it("a medida separa, e 0,1 mm a menos não separa (D-03)", () => {
    const obstacles = withDoor.map(({ fromMm, toMm }) =>
      pieceOf(rectangle(Math.max(fromMm, 0), 0, Math.min(toMm, 3000), 150), {
        baseMm: 0,
        topMm: 1,
      }),
    );
    const deepest = (footprint: Polygon, dx: number, dy: number) => {
      const moved = pieceOf(
        footprint.map(({ x, y }) => ({ x: x + dx, y: y + dy })),
        { baseMm: 0, topMm: 1 },
      );
      return Math.max(...obstacles.map((one) => horizontalOverlap(moved, one)));
    };
    fc.assert(
      fc.property(
        fc.integer({ min: -300, max: 2000 }),
        fc.integer({ min: -400, max: 300 }),
        fc.integer({ min: 0, max: 359 }),
        (x, y, rotation) => {
          const angle = (rotation * Math.PI) / 180;
          const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
          const footprint = rectangle(-300, -150, 300, 150).map((p) => ({
            x: x + p.x * cos - p.y * sin,
            y: y + p.x * sin + p.y * cos,
          }));
          const vector = escapeVector(footprint, withDoor);
          expect(deepest(footprint, vector.x, vector.y)).toBeLessThan(1e-6);
          const shorter = Math.hypot(vector.x, vector.y) - 0.1;
          if (shorter <= 0) return;
          for (let degree = 0; degree < 360; degree += 1) {
            const turn = (degree * Math.PI) / 180;
            expect(
              deepest(
                footprint,
                shorter * Math.cos(turn),
                shorter * Math.sin(turn),
              ),
            ).toBeGreaterThan(0);
          }
        },
      ),
      { seed: 6, numRuns: 100 },
    );
  });
});
