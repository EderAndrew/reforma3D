import { describe, expect, it } from "vitest";
import {
  adjacentRooms,
  diagonalRoom,
  lShapedRoom,
  rectangularRoom,
} from "../fixtures/rooms.ts";
import { analyzeProject } from "../measurement/analyze.ts";
import { reverseWall } from "./reverse-wall.ts";
import type { Project } from "./types.ts";

function reversed(project: Project, wallId: string): Project {
  const result = reverseWall(project, wallId);
  if (!result.ok) throw new Error(`${wallId} não existe`);
  return result.value;
}

describe("reverseWall (EC-14)", () => {
  const { project } = adjacentRooms;

  it("troca os pontos da parede e os lados citados, e mais nada", () => {
    const result = reversed(project, "shared");
    const before = project.walls.find(({ id }) => id === "shared");
    const after = result.walls.find(({ id }) => id === "shared");
    expect(after).toEqual({
      ...before,
      start: before?.end,
      end: before?.start,
    });
    expect(result.rooms.map(({ walls }) => walls)).toEqual([
      [
        { wallId: "south", side: "left" },
        { wallId: "shared", side: "right" },
        { wallId: "north", side: "left" },
        { wallId: "west", side: "left" },
      ],
      [
        { wallId: "south", side: "left" },
        { wallId: "east", side: "left" },
        { wallId: "north", side: "left" },
        { wallId: "shared", side: "left" },
      ],
    ]);
    expect({ ...result, walls: [], rooms: [] }).toEqual({
      ...project,
      walls: [],
      rooms: [],
    });
  });

  it("não altera a entrada, e inverter duas vezes volta ao início (FR-121)", () => {
    const copy = structuredClone(project);
    expect(reversed(reversed(project, "shared"), "shared")).toEqual(copy);
    expect(project).toEqual(copy);
  });

  it.each([
    ["A", rectangularRoom],
    ["B", adjacentRooms],
    ["C", lShapedRoom],
    ["D", diagonalRoom],
  ])("Fixture %s: as medidas não mudam", (_, { project, expected }) => {
    for (const { id } of project.walls) {
      const { issues, rooms } = analyzeProject(reversed(project, id));
      expect(issues).toEqual([]);
      for (const room of rooms) {
        if (!room.available) throw new Error("ambiente sem medidas");
        expect(room.usableAreaMm2).toBeCloseTo(
          expected[room.id]?.areaMm2 ?? NaN,
          3,
        );
        expect(room.perimeterMm).toBeCloseTo(
          expected[room.id]?.perimeterMm ?? NaN,
          6,
        );
      }
    }
  });

  it("informa uma parede inexistente", () => {
    expect(reverseWall(project, "ghost")).toMatchObject({
      ok: false,
      issues: [
        { code: "reference.not_found", entity: "wall", entityId: "ghost" },
      ],
    });
  });
});
