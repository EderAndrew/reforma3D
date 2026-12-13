import { analyzeProject } from "@repo/geometry/analysis";
import type { Project, Wall } from "@repo/geometry/project";
import { validateProject } from "@repo/geometry/validation";
import fc from "fast-check";
import { expect, it } from "vitest";
import { sceneOriginOf } from "../src/coordinates.ts";
import { MAX_SCENE_TRIANGLES } from "../src/limits.ts";
import { buildWallMeshes } from "../src/mesh/wall-solid.ts";
import {
  areaOf,
  coplanarOverlaps,
  enclosedVolume,
  openingResidual,
  trianglesOf,
} from "./mesh-checks.ts";

/** Paredes em plantas geradas, com semente fixa, alturas e bases variadas (FR-172, NFR-002, R-13). */

const OPTIONS = { seed: 33, numRuns: 400 };

const confirmed = <Value>(value: Value) =>
  ({ value, source: "user", status: "confirmed" }) as const;

/** Malhas que produzem L, T, cruz, continuações e diagonais, e pontos quaisquer. */
const coordinate = fc.oneof(
  fc.integer({ min: 0, max: 3 }).map((step) => step * 1500),
  fc.integer({ min: 0, max: 5000 }),
);
const wall = fc.record({
  start: fc.record({ x: coordinate, y: coordinate }),
  end: fc.record({ x: coordinate, y: coordinate }),
  thickness: fc.constantFrom(80, 100, 150, 200),
  height: fc.constantFrom(800, 1000, 2100, 2700),
  baseElevation: fc.constantFrom(0, 0, 0, 500, 1000),
});

const projectOf = (walls: readonly Wall[]): Project => ({
  schemaVersion: 1,
  kind: "project",
  id: "plan",
  name: "Planta",
  unit: "mm",
  walls,
  rooms: [],
  openings: [],
  virtualBoundaries: [],
  dimensions: [],
});

const plan = fc
  .array(wall, { minLength: 2, maxLength: 7 })
  .map((walls) =>
    projectOf(
      walls.map((item, index) => ({
        id: `w${String(index)}`,
        start: confirmed(item.start),
        end: confirmed(item.end),
        thickness: confirmed(item.thickness),
        height: confirmed(item.height),
        baseElevation: confirmed(item.baseElevation),
      })),
    ),
  )
  .filter((project) => validateProject(project).ok);

const build = (project: Project) => {
  const analysis = analyzeProject(project);
  const result = buildWallMeshes(
    project,
    analysis,
    sceneOriginOf(analysis.bounds),
    MAX_SCENE_TRIANGLES,
  );
  if (!result.ok) throw new Error(result.reason);
  return { walls: result.walls, analysis };
};

it("volume da conta, encontros fechados e nenhuma superfície repetida", () => {
  fc.assert(
    fc.property(plan, (project) => {
      const { walls, analysis } = build(project);
      const triangles = walls.flatMap(({ solid }) => trianglesOf(solid));
      const heights = new Map(
        project.walls.map(({ id, height, baseElevation }) => [
          id,
          { height: height.value, base: baseElevation.value },
        ]),
      );
      let volumeM3 = 0;
      let onFloorM2 = 0;
      for (const { wallId, outline } of analysis.wallBodies) {
        const areaMm2 = outline.reduce(
          (sum, { start, end }) =>
            sum + (start.x * end.y - end.x * start.y) / 2,
          0,
        );
        const { height, base } = heights.get(wallId) ?? { height: 0, base: 0 };
        volumeM3 += (areaMm2 * height) / 1e9;
        if (base === 0) onFloorM2 += areaMm2 / 1e6;
      }

      expect(enclosedVolume(triangles)).toBeCloseTo(volumeM3, 4);
      // Só a superfície de baixo das paredes que tocam o piso não é desenhada.
      expect(openingResidual(triangles)).toBeCloseTo(onFloorM2, 4);
      // Em diagonais, a precisão simples desloca as arestas em até 1 µm: sobreposição real é bem maior.
      expect(
        coplanarOverlaps(triangles, { planeToleranceM: 1e-5, minAreaM2: 1e-5 }),
      ).toEqual([]);
    }),
    OPTIONS,
  );
}, 60_000);

it("cada parede, com os seus contatos, é fechada sozinha", () => {
  fc.assert(
    fc.property(plan, (project) => {
      for (const { solid, contacts, footprint } of build(project).walls) {
        const isRaised = solid.parts.some(({ role }) => role === "bottom");
        const triangles = [solid, ...contacts].flatMap((mesh) =>
          trianglesOf(mesh),
        );
        expect(openingResidual(triangles)).toBeCloseTo(
          isRaised ? 0 : areaOf(trianglesOf(footprint)),
          4,
        );
      }
    }),
    OPTIONS,
  );
}, 60_000);

it("a ordem das paredes não muda a cena", () => {
  fc.assert(
    fc.property(plan, (project) => {
      const reversed = { ...project, walls: project.walls.toReversed() };

      expect(build(reversed).walls).toEqual(build(project).walls);
    }),
    OPTIONS,
  );
}, 60_000);

it("não altera o projeto nem a análise", () => {
  fc.assert(
    fc.property(plan, (project) => {
      const analysis = analyzeProject(project);
      const before = JSON.stringify([project, analysis]);
      buildWallMeshes(project, analysis, { xMm: 0, yMm: 0 }, 10_000);

      expect(JSON.stringify([project, analysis])).toBe(before);
    }),
    OPTIONS,
  );
}, 60_000);
