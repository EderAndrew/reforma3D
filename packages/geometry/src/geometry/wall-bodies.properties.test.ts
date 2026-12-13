import fc from "fast-check";
import { expect, it, vi } from "vitest";
import { buildProject, buildWall } from "../fixtures/build.ts";
import { analyzeProject } from "../measurement/analyze.ts";
import type { WallBody } from "../measurement/wall-bodies.ts";
import { signedArea } from "../math/planar.ts";
import type { Point } from "../math/shapes.ts";
import type { Project, Wall } from "../project/types.ts";
import { deriveWallGeometry } from "./contours.ts";
import { checkWalls } from "./walls.ts";

/** Corpos das paredes em plantas geradas, com semente fixa (SPEC-003, contrato E1). */

const OPTIONS = { seed: 13, numRuns: 1500 };

// Menos de 1 s num computador comum, mas até 5 s na CI, que é o limite padrão do Vitest.
vi.setConfig({ testTimeout: 30_000 });

/** Malhas que produzem L, T, cruz, continuações e diagonais, e pontos quaisquer. */
const coordinate = fc.oneof(
  fc.integer({ min: 0, max: 3 }).map((step) => step * 1500),
  fc.integer({ min: 0, max: 5000 }),
);
const wall = fc.tuple(
  fc.tuple(coordinate, coordinate),
  fc.tuple(coordinate, coordinate),
  fc.constantFrom(80, 100, 150, 200),
);
const plan = fc
  .array(wall, { minLength: 2, maxLength: 7 })
  .map((walls) =>
    walls.map(([start, end, thickness], index) =>
      buildWall(`w${String(index)}`, start, end, thickness),
    ),
  )
  .filter(
    (walls) =>
      checkWalls(walls).length === 0 &&
      deriveWallGeometry(walls).issues.length === 0,
  );

const project = (walls: readonly Wall[]): Project =>
  buildProject("plan", "Planta", walls);

const polygonOf = ({ outline }: WallBody): Point[] =>
  outline.map(({ start }) => start);

/** Região das paredes, pela soma das superfícies, que deixam o espaço livre à esquerda. */
function regionMm2(walls: readonly Wall[]): number {
  return -analyzeProject(project(walls)).surfaces.reduce(
    (sum, { start, end }) => sum + (start.x * end.y - end.x * start.y) / 2,
    0,
  );
}

/** Área dos corpos de cada parede, em ordem. */
const areasOf = (walls: readonly Wall[]) =>
  analyzeProject(project(walls))
    .wallBodies.map((body) => ({
      wallId: body.wallId,
      areaMm2: signedArea(polygonOf(body)),
    }))
    .sort((a, b) =>
      a.wallId < b.wallId
        ? -1
        : a.wallId > b.wallId
          ? 1
          : a.areaMm2 - b.areaMm2,
    );

const sumOf = (walls: readonly Wall[]) =>
  areasOf(walls).reduce((sum, { areaMm2 }) => sum + areaMm2, 0);

const moved = (walls: readonly Wall[], move: (point: Point) => Point): Wall[] =>
  walls.map((item) => ({
    ...item,
    start: { ...item.start, value: move(item.start.value) },
    end: { ...item.end, value: move(item.end.value) },
  }));

it("a soma dos corpos é a região das paredes, cada superfície aparece uma vez e cada corpo é positivo", () => {
  fc.assert(
    fc.property(plan, (walls) => {
      const analysis = analyzeProject(project(walls));
      expect(analysis.wallBodies.length).toBeGreaterThanOrEqual(walls.length);
      expect(sumOf(walls)).toBeCloseTo(regionMm2(walls), 3);
      const uses = new Map(analysis.surfaces.map((surface) => [surface, 0]));
      for (const { outline } of analysis.wallBodies)
        for (const edge of outline)
          if (edge.kind === "surface")
            uses.set(edge.surface, (uses.get(edge.surface) ?? 0) + 1);
      expect([...uses.values()].every((count) => count === 1)).toBe(true);
      for (const body of analysis.wallBodies)
        expect(signedArea(polygonOf(body))).toBeGreaterThan(0);
    }),
    OPTIONS,
  );
});

it("não depende da ordem nem do sentido das paredes", () => {
  fc.assert(
    fc.property(plan, (walls) => {
      const reversed = walls
        .toReversed()
        .map((item, index) =>
          index % 2 === 0
            ? { ...item, start: item.end, end: item.start }
            : item,
        );
      const expected = areasOf(walls);
      const actual = areasOf(reversed);
      expect(actual.map(({ wallId }) => wallId)).toEqual(
        expected.map(({ wallId }) => wallId),
      );
      actual.forEach(({ areaMm2 }, index) => {
        expect(areaMm2).toBeCloseTo(expected[index]?.areaMm2 ?? Number.NaN, 3);
      });
    }),
    OPTIONS,
  );
});

it("não muda com translação nem com rotação", () => {
  fc.assert(
    fc.property(
      plan,
      fc.integer({ min: -40_000, max: 40_000 }),
      fc.double({ min: 0, max: 2 * Math.PI, noNaN: true }),
      (walls, shift, angle) => {
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
        const expected = sumOf(walls);
        expect(
          sumOf(moved(walls, ({ x, y }) => ({ x: x + shift, y: y - shift }))),
        ).toBeCloseTo(expected, 3);
        const rotated = moved(walls, ({ x, y }) => ({
          x: x * cos - y * sin,
          y: x * sin + y * cos,
        }));
        // A rotação pode criar ou desfazer um encontro no limite da tolerância.
        if (deriveWallGeometry(rotated).issues.length === 0)
          expect(sumOf(rotated)).toBeCloseTo(expected, 0);
      },
    ),
    OPTIONS,
  );
});
