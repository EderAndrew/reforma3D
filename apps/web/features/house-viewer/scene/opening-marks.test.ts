import { analyzeProject } from "@repo/geometry/analysis";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { rectangularRoom } from "@repo/geometry/fixtures/rooms";
import type { Project } from "@repo/geometry/project";
import { stackedOpenings } from "@repo/renderer/fixtures";
import { buildHouseScene } from "@repo/renderer/house-scene";
import { Triangle, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { openingMarksOf } from "./opening-marks";

function marksOf(project: Project) {
  const result = buildHouseScene(project, analyzeProject(project));
  if (!result.ok) throw new Error(result.reason);
  return { scene: result.scene, marks: openingMarksOf(result.scene) };
}

describe("openingMarksOf", () => {
  it("marca cada vão da casa de referência, do tamanho dele em planta", () => {
    const { project } = referenceHouse;
    const { marks } = marksOf(project);
    const thickness = new Map(
      project.walls.map((wall) => [wall.id, wall.thickness.value]),
    );

    expect(marks.parts).toHaveLength(project.openings.length);
    for (const { id, type, width, wallId } of project.openings) {
      const part = marks.parts.find(
        ({ origin }) => "openingId" in origin && origin.openingId === id,
      );
      if (!part) throw new Error(`Sem marca: ${id}`);
      expect(part.origin).toMatchObject({ openingType: type });
      let area = 0;
      for (let at = part.start; at < part.start + part.count; at += 3)
        area += triangleAt(marks.positions, at).getArea();
      expect(area).toBeCloseTo(
        (width.value * (thickness.get(wallId) ?? NaN)) / 1e6,
        5,
      );
    }
  });

  it("fica virada para cima e acima de toda a casa", () => {
    for (const project of [referenceHouse.project, stackedOpenings.project]) {
      const { scene, marks } = marksOf(project);
      expect(marks.parts.length).toBeGreaterThan(0);
      for (let at = 0; at < marks.positions.length / 3; at += 3) {
        const triangle = triangleAt(marks.positions, at);
        expect(triangle.getNormal(new Vector3()).y).toBeCloseTo(1, 6);
        for (const { y } of [triangle.a, triangle.b, triangle.c]) {
          expect(y).toBeGreaterThan(scene.bounds.max[1]);
          // Abaixo da câmera da vista superior, com folga.
          expect(y).toBeLessThan(scene.bounds.max[1] + 0.3);
        }
      }
    }
  });

  it("sem vãos, não há marca", () => {
    expect(marksOf(rectangularRoom.project).marks.parts).toEqual([]);
  });
});

const triangleAt = (positions: Float32Array, at: number) =>
  new Triangle(
    new Vector3().fromArray(positions, at * 3),
    new Vector3().fromArray(positions, at * 3 + 3),
    new Vector3().fromArray(positions, at * 3 + 6),
  );
