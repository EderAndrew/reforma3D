import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import type { Project } from "@repo/geometry/project";
import { describe, expect, it } from "vitest";
import { undeclaredChanges } from "./intent.ts";

const { project } = referenceHouse;
const height = { entity: "wall", id: "middle", field: "height" } as const;

const withWall = (id: string, changes: object): Project => ({
  ...project,
  walls: project.walls.map((wall) =>
    wall.id === id ? { ...wall, ...changes } : wall,
  ),
});
const tall = { value: 3000, source: "user", status: "unconfirmed" };

describe("undeclaredChanges", () => {
  it("vazio quando nada muda, ou só o que foi declarado", () => {
    expect(undeclaredChanges(project, project, [])).toEqual([]);
    expect(
      undeclaredChanges(project, withWall("middle", { height: tall }), [
        height,
      ]),
    ).toEqual([]);
  });

  it("a ordem das listas não é mudança", () => {
    expect(
      undeclaredChanges(
        project,
        {
          ...project,
          walls: project.walls.toReversed(),
          rooms: project.rooms.map((room) => ({
            ...room,
            walls: room.walls.toReversed(),
          })),
        },
        [],
      ),
    ).toEqual([]);
  });

  it.each<[string, Project]>([
    ["outra parede", withWall("south", { height: tall })],
    ["outro campo", withWall("middle", { thickness: tall })],
    [
      "só a origem",
      withWall("south", {
        height: { value: 2700, source: "plan", status: "confirmed" },
      }),
    ],
    [
      "só a confirmação",
      withWall("south", {
        height: { value: 2700, source: "user", status: "unconfirmed" },
      }),
    ],
    ["parede a menos", { ...project, walls: project.walls.slice(1) }],
    [
      "parede a mais",
      {
        ...project,
        walls: project.walls.flatMap((wall, index) =>
          index === 0 ? [wall, { ...wall, id: "extra" }] : wall,
        ),
      },
    ],
    [
      "tipo de abertura",
      {
        ...project,
        openings: project.openings.map((opening) => ({
          ...opening,
          type: "passage",
        })),
      },
    ],
    [
      "nome de ambiente",
      {
        ...project,
        rooms: project.rooms.map((room) => ({ ...room, name: "Outro" })),
      },
    ],
    [
      "paredes de um ambiente",
      {
        ...project,
        rooms: project.rooms.map((room) => ({
          ...room,
          walls: room.walls.slice(1),
        })),
      },
    ],
    [
      "valor de cota",
      {
        ...project,
        dimensions: project.dimensions.map((item) => ({ ...item, value: 1 })),
      },
    ],
    ["nome do projeto", { ...project, name: "Outra casa" }],
    [
      "ponto de limite virtual",
      {
        ...project,
        virtualBoundaries: project.virtualBoundaries.map((item) => ({
          ...item,
          end: { ...item.end, value: { x: 5950, y: 3801 } },
        })),
      },
    ],
  ])("acusa %s", (_, after) => {
    expect(undeclaredChanges(project, after, [height])).not.toEqual([]);
  });
});
