import { analyzeProject } from "@repo/geometry/analysis";
import { doorAndWindow, passage } from "@repo/geometry/fixtures/openings";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import type { Project } from "@repo/geometry/project";
import { describe, expect, it } from "vitest";
import { sceneOriginOf, toScene } from "../src/coordinates.ts";
import { raisedWall, stackedOpenings } from "../src/fixtures.ts";
import { MAX_SCENE_TRIANGLES } from "../src/limits.ts";
import { buildWallMeshes } from "../src/mesh/wall-solid.ts";
import { rayHits, trianglesOf } from "./mesh-checks.ts";

/**
 * Vãos livres, provados por raios em grade (SC-009, R-13). Cada raio sai de um lado da parede e vai até o outro.
 * As posições vêm das entradas do projeto, e não da malha nem da análise. As esquadrias não contam.
 */

/** Em mm, para dentro e para fora da borda do vão. */
const MARGIN_MM = 1;
const STEPS = 12;

const grid = (from: number, to: number) =>
  Array.from(
    { length: STEPS + 1 },
    (_, index) => from + ((to - from) * index) / STEPS,
  );

describe.each<[string, Project]>([
  ["E", doorAndWindow.project],
  ["F", referenceHouse.project],
  ["K", passage.project],
  ["O", raisedWall.project],
  ["Q", stackedOpenings.project],
])("%s", (_, project) => {
  const analysis = analyzeProject(project);
  const origin = sceneOriginOf(analysis.bounds);
  const result = buildWallMeshes(
    project,
    analysis,
    origin,
    MAX_SCENE_TRIANGLES,
  );
  if (!result.ok) throw new Error(result.reason);
  const { walls } = result;

  it.each(project.openings.map((opening) => [opening.id, opening] as const))(
    "%s: livre por dentro, e com parede 1 mm ao lado",
    (_id, opening) => {
      const wall = project.walls.find(({ id }) => id === opening.wallId);
      const mesh = walls.find(({ wallId }) => wallId === opening.wallId);
      if (!wall || !mesh) throw new Error("Vão sem parede");
      const { x: x1, y: y1 } = wall.start.value;
      const { x: x2, y: y2 } = wall.end.value;
      const length = Math.hypot(x2 - x1, y2 - y1);
      const unit = { x: (x2 - x1) / length, y: (y2 - y1) / length };
      const triangles = trianglesOf(mesh.solid);
      const reachMm = wall.thickness.value / 2 + 50;
      /** Quantas superfícies da parede um raio perpendicular a ela atravessa, do início ao fim do alcance. */
      const crossed = (alongMm: number, elevationMm: number) => {
        const at = (side: number) =>
          toScene(
            {
              x: x1 + unit.x * alongMm - unit.y * side,
              y: y1 + unit.y * alongMm + unit.x * side,
              z: elevationMm,
            },
            origin,
          );
        const [a, b] = [at(reachMm), at(-reachMm)];
        const direction = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
        return rayHits(triangles, a, direction).filter((t) => t <= 1).length;
      };

      const left = opening.offset.value;
      const right = left + opening.width.value;
      const base = wall.baseElevation.value;
      const bottom = base + opening.elevation.value;
      const top = bottom + opening.height.value;
      const alongs = grid(left + MARGIN_MM, right - MARGIN_MM);
      const heights = grid(bottom + MARGIN_MM, top - MARGIN_MM);

      for (const along of alongs)
        for (const height of heights) expect(crossed(along, height)).toBe(0);

      for (const height of heights) {
        expect(crossed(left - MARGIN_MM, height)).toBe(2);
        expect(crossed(right + MARGIN_MM, height)).toBe(2);
      }
      for (const along of alongs) {
        if (top < base + wall.height.value)
          expect(crossed(along, top + MARGIN_MM)).toBe(2);
        if (bottom > base) expect(crossed(along, bottom - MARGIN_MM)).toBe(2);
      }
    },
  );
});
