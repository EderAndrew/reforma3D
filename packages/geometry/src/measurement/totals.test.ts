import { describe, expect, it } from "vitest";
import { buildProject, buildRoom } from "../fixtures/build.ts";
import { integratedRooms, partitionedRoom } from "../fixtures/integrated.ts";
import { doorAndWindow } from "../fixtures/openings.ts";
import { adjacentRooms, rectangularRoom } from "../fixtures/rooms.ts";
import type { Project } from "../project/types.ts";
import { analyzeProject } from "./analyze.ts";

const totalOf = (project: Project) => analyzeProject(project).totalUsableArea;

describe("área útil total (FR-083)", () => {
  it.each([
    ["B", adjacentRooms, 22_000_000],
    ["H", integratedRooms, 24_000_000],
    ["J", partitionedRoom, 19_800_000],
  ])("Fixture %s: soma cada ambiente uma vez", (_, { project }, areaMm2) => {
    expect(totalOf(project)).toEqual({
      complete: true,
      usableAreaMm2: areaMm2,
    });
  });

  it("projeto vazio: zero, por ser vazio e não por desconhecimento (EC-35)", () => {
    expect(totalOf(buildProject("p", "Vazio", []))).toEqual({
      complete: true,
      usableAreaMm2: 0,
    });
  });

  it("um total parcial tem outro nome e diz quem ficou de fora", () => {
    const { project } = adjacentRooms;
    const total = totalOf({
      ...project,
      rooms: [
        ...project.rooms,
        buildRoom("ghost", "Fantasma", { left: ["nowhere"] }),
      ],
    });
    expect(total).toEqual({
      complete: false,
      partialUsableAreaMm2: 22_000_000,
      excludedRoomIds: ["ghost"],
    });
    expect(total).not.toHaveProperty("usableAreaMm2");
  });

  it("sem nenhum ambiente medido, o total é desconhecido, e não zero", () => {
    expect(
      totalOf({
        ...rectangularRoom.project,
        rooms: [buildRoom("ghost", "Fantasma", { left: ["nowhere"] })],
      }),
    ).toEqual({
      complete: false,
      partialUsableAreaMm2: null,
      excludedRoomIds: ["ghost"],
    });
  });

  it("dois ambientes no mesmo contorno não somam duas vezes", () => {
    const { project } = rectangularRoom;
    expect(
      totalOf({
        ...project,
        rooms: project.rooms.flatMap((room) => [
          { ...room, id: "b" },
          { ...room, id: "a" },
        ]),
      }),
    ).toEqual({
      complete: false,
      partialUsableAreaMm2: null,
      excludedRoomIds: ["b", "a"],
    });
  });
});

describe("nomes das áreas (FR-084 a FR-086)", () => {
  it("toda área tem tipo e unidade no nome, e nenhuma é a construída ou a ocupada", () => {
    const names = new Set<string>();
    JSON.stringify(analyzeProject(doorAndWindow.project), (key, value) => {
      if (/area/i.test(key)) names.add(key);
      return value as unknown;
    });
    // `areaMm2` é a do vão de uma abertura ou a parte dela em um trecho.
    expect([...names].sort()).toEqual([
      "areaMm2",
      "grossAreaMm2",
      "netAreaMm2",
      "openingAreaMm2",
      "totalUsableArea",
      "usableAreaMm2",
    ]);
  });
});
