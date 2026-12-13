import { describe, expect, it } from "vitest";
import { buildWall } from "../fixtures/build.ts";
import {
  adjacentRooms,
  diagonalRoom,
  lShapedRoom,
  rectangularRoom,
  type RoomsFixture,
} from "../fixtures/rooms.ts";
import { locatePoint, signedArea } from "../math/planar.ts";
import type { Point } from "../math/shapes.ts";
import type { Project } from "../project/types.ts";
import { deriveWallGeometry } from "./contours.ts";
import { measureRooms } from "./rooms.ts";

const measure = ({ walls, rooms }: Pick<Project, "walls" | "rooms">) =>
  measureRooms(rooms, walls, deriveWallGeometry(walls));

/** Medidas do ambiente. Falha se ele não tiver. */
function measuresOf({ project }: RoomsFixture, roomId: string) {
  const room = measure(project).rooms.find((item) => item.roomId === roomId);
  if (!room?.measures.available) throw new Error(`${roomId} sem medidas`);
  return room.measures;
}

describe.each([
  ["A", rectangularRoom],
  ["B", adjacentRooms],
  ["C", lShapedRoom],
  ["D", diagonalRoom],
])("Fixture %s", (_, fixture) => {
  it("tem a área e o perímetro feitos à mão (FR-060, FR-061)", () => {
    expect(measure(fixture.project).issues).toEqual([]);
    for (const [roomId, expected] of Object.entries(fixture.expected)) {
      const { usableAreaMm2, perimeterMm } = measuresOf(fixture, roomId);
      expect(usableAreaMm2).toBeCloseTo(expected.areaMm2, 3);
      expect(perimeterMm).toBeCloseTo(expected.perimeterMm, 6);
    }
  });

  it("o polígono é anti-horário e corresponde às medidas (FR-081)", () => {
    for (const roomId of Object.keys(fixture.expected)) {
      const { polygon, usableAreaMm2 } = measuresOf(fixture, roomId);
      expect(signedArea(polygon)).toBe(usableAreaMm2);
    }
  });

  it("não depende da ordem das paredes, dos ambientes nem das faces (FR-120)", () => {
    const { walls, rooms } = fixture.project;
    const shuffled = measure({
      walls: walls.toReversed(),
      rooms: rooms
        .map((room) => ({ ...room, walls: room.walls.toReversed() }))
        .toReversed(),
    });
    expect(shuffled.rooms.toReversed()).toEqual(
      measure({ walls, rooms }).rooms,
    );
  });
});

describe("pontos do ambiente", () => {
  it.each<[string, RoomsFixture, Point, string]>([
    ["A, centro", rectangularRoom, { x: 2000, y: 2500 }, "inside"],
    ["A, na face", rectangularRoom, { x: 0, y: 2500 }, "boundary"],
    ["A, dentro da parede", rectangularRoom, { x: -75, y: 2500 }, "outside"],
    ["C, na perna do L", lShapedRoom, { x: 4000, y: 1000 }, "inside"],
    ["C, no canto que falta", lShapedRoom, { x: 4000, y: 3000 }, "outside"],
    ["C, na quina interna", lShapedRoom, { x: 3000, y: 2000 }, "boundary"],
    // A face da diagonal é 4x + 3y = 26000.
    ["D, antes da diagonal", diagonalRoom, { x: 3400, y: 4000 }, "inside"],
    ["D, na diagonal", diagonalRoom, { x: 3500, y: 4000 }, "boundary"],
    ["D, depois da diagonal", diagonalRoom, { x: 3600, y: 4000 }, "outside"],
  ])("%s", (_, fixture, point, location) => {
    expect(locatePoint(point, measuresOf(fixture, "room").polygon)).toBe(
      location,
    );
  });
});

describe("o ambiente acompanha as paredes", () => {
  it("mover uma parede muda as medidas, sem outro dado a atualizar", () => {
    const { walls, rooms } = rectangularRoom.project;
    const [south, , , west] = walls;
    if (!south || !west) throw new Error("fixture incompleta");
    const wider = [
      buildWall("south", [-75, -75], [5075, -75], 150),
      buildWall("east", [5075, -75], [5075, 5075], 150),
      buildWall("north", [5075, 5075], [-75, 5075], 150),
      west,
    ];
    expect(measure({ walls: wider, rooms }).rooms).toMatchObject([
      { measures: { usableAreaMm2: 25_000_000, perimeterMm: 20_000 } },
    ]);
  });

  it("nenhum ambiente é criado sem declaração (FR-065)", () => {
    const { walls } = adjacentRooms.project;
    const { rooms, issues } = measure({ walls, rooms: [] });
    expect({ rooms, issues }).toEqual({ rooms: [], issues: [] });
  });
});
