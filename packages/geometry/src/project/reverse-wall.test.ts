import { describe, expect, it } from "vitest";
import { dimensionedRoom } from "../fixtures/dimensions.ts";
import {
  adjacentRooms,
  diagonalRoom,
  lShapedRoom,
  rectangularRoom,
} from "../fixtures/rooms.ts";
import { doorAndWindow, passage } from "../fixtures/openings.ts";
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
    expect({ ...result, walls: [], rooms: [], openings: [] }).toEqual({
      ...project,
      walls: [],
      rooms: [],
      openings: [],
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

  describe("aberturas (FR-071, US-005 cenário 6)", () => {
    /** Onde a abertura fica de fato, em x, já que `south` é horizontal. */
    const occupiedX = (project: Project) =>
      project.openings.map(({ id, wallId, offset, width }) => {
        const wall = project.walls.find(({ id }) => id === wallId);
        if (!wall) throw new Error(`${wallId} não existe`);
        const { x: startX } = wall.start.value;
        const direction = Math.sign(wall.end.value.x - startX);
        const edges = [
          startX + direction * offset.value,
          startX + direction * (offset.value + width.value),
        ];
        return { id, fromX: Math.min(...edges), toX: Math.max(...edges) };
      });

    it("a posição vira comprimento − posição − largura, e o resto fica igual", () => {
      const result = reversed(doorAndWindow.project, "south");
      expect(result.openings).toEqual([
        {
          ...doorAndWindow.project.openings[0],
          offset: {
            value: 4150 - 575 - 800,
            source: "user",
            status: "confirmed",
          },
        },
        {
          ...doorAndWindow.project.openings[1],
          offset: {
            value: 4150 - 2275 - 1200,
            source: "user",
            status: "confirmed",
          },
        },
      ]);
    });

    it.each([
      ["E", doorAndWindow.project],
      ["K", passage.project],
    ])(
      "Fixture %s: as aberturas ocupam o mesmo lugar e continuam válidas",
      (_, project) => {
        const result = reversed(project, "south");
        expect(occupiedX(result)).toEqual(occupiedX(project));
        expect(analyzeProject(result).issues).toEqual([]);
      },
    );

    it("não mexe nas aberturas das outras paredes", () => {
      const result = reversed(doorAndWindow.project, "west");
      expect(result.openings).toEqual(doorAndWindow.project.openings);
    });

    it("inverter duas vezes volta ao início", () => {
      const { project } = doorAndWindow;
      expect(reversed(reversed(project, "south"), "south")).toEqual(project);
    });
  });

  describe("cotas (EC-14, EC-47)", () => {
    const { project } = dimensionedRoom;

    it("troca o lado nas duas pontas que citam a parede, e mais nada", () => {
      const [width, length] = project.dimensions;
      expect(reversed(project, "west").dimensions).toEqual([
        { ...width, from: { wallId: "west", side: "right" } },
        length,
      ]);
      expect(reversed(project, "north").dimensions).toEqual([
        width,
        { ...length, to: { wallId: "north", side: "right" } },
      ]);
    });

    it("as cotas continuam com a mesma medida e a mesma divergência", () => {
      const measuresOf = (project: Project) =>
        analyzeProject(project).dimensions.map((item) => ({
          ...item,
          from: null,
          to: null,
        }));
      for (const { id } of project.walls) {
        const result = reversed(project, id);
        expect(measuresOf(result)).toEqual(measuresOf(project));
        expect(reversed(result, id)).toEqual(project);
      }
    });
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
