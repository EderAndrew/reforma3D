import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { rectangularRoom } from "@repo/geometry/fixtures/rooms";
import type { Project } from "@repo/geometry/project";
import { buildHouseScene } from "@repo/renderer/house-scene";
import { openProject } from "@repo/renderer/open-project";
import { describe, expect, it } from "vitest";

import { viewpointsOf } from "../view-state";

import { labelPointsOf } from "./label-point";

function labelsOf(project: Project) {
  const house = openProject(project);
  if (house.kind !== "ready") throw new Error(house.kind);
  const result = buildHouseScene(house.project, house.analysis);
  if (!result.ok) throw new Error(result.reason);
  return labelPointsOf(house.project, viewpointsOf(house), result.scene);
}

describe("labelPointsOf", () => {
  it("dá um nome a cada ambiente da casa de referência", () => {
    const { project } = referenceHouse;
    expect(labelsOf(project).map(({ name }) => name)).toEqual(
      project.rooms.map(({ name }) => name),
    );
  });

  it("põe o nome no ponto mais interno do ambiente, sobre o piso", () => {
    // Fixture A: 4,00 × 5,00 m por dentro, com o centro na origem da cena.
    const [label] = labelsOf(rectangularRoom.project);
    expect(label?.name).toBe(rectangularRoom.project.rooms[0]?.name);
    const [x, y, z] = label?.position ?? [NaN, NaN, NaN];
    // Todo ponto a 2,00 m das paredes serve: o meio da largura, e até 0,50 m do meio do comprimento.
    expect(Math.abs(x)).toBeLessThanOrEqual(0.02);
    expect(y).toBe(0);
    expect(Math.abs(z)).toBeLessThanOrEqual(0.52);
  });

  it("num ambiente estreito demais, usa o centro do maior triângulo do piso", () => {
    // A mesma planta com a parede leste a 0,50 m da oeste: a folga é de 0,25 m, abaixo dos 0,30 m.
    const { project } = rectangularRoom;
    const west = Math.min(...project.walls.map((wall) => wall.start.value.x));
    const narrow = (x: number) => (x === west ? x : west + 650);
    const moved = {
      ...project,
      walls: project.walls.map((wall) => ({
        ...wall,
        start: {
          ...wall.start,
          value: { ...wall.start.value, x: narrow(wall.start.value.x) },
        },
        end: {
          ...wall.end,
          value: { ...wall.end.value, x: narrow(wall.end.value.x) },
        },
      })),
      dimensions: [],
    };
    const [x = NaN, y, z = NaN] = labelsOf(moved)[0]?.position ?? [];
    // O piso é um retângulo de 0,50 × 5,00 m, em dois triângulos: o centro fica a um sexto de cada lado do meio.
    expect(Math.abs(x)).toBeCloseTo(0.5 / 6, 5);
    expect(y).toBe(0);
    expect(Math.abs(z)).toBeCloseTo(5 / 6, 5);
  });
});
