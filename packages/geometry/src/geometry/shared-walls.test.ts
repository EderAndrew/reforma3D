import { describe, expect, it } from "vitest";
import { buildRoom, buildWall } from "../fixtures/build.ts";
import { adjacentRooms, rectangularRoom } from "../fixtures/rooms.ts";
import type { Project } from "../project/types.ts";
import { reverseWall } from "../project/reverse-wall.ts";
import { deriveWallGeometry } from "./contours.ts";
import { measureRooms } from "./rooms.ts";
import { linkFaces } from "./walls.ts";

/** `lado, para onde dá, comprimento` de cada trecho da parede, em ordem. */
function facesOf({ walls, rooms }: Pick<Project, "walls" | "rooms">) {
  const geometry = deriveWallGeometry(walls);
  const { rooms: measured, issues } = measureRooms(rooms, walls, geometry);
  expect(issues).toEqual([]);
  const faces = linkFaces(geometry.contours, measured);
  return (wallId: string) =>
    (faces.get(wallId)?.faces ?? [])
      .map(
        ({ side, space, lengthMm }) =>
          `${side} ${space.kind === "room" ? space.roomId : space.kind} ${String(lengthMm)}`,
      )
      .sort();
}

describe("Fixture B (SC-005)", () => {
  const { project } = adjacentRooms;

  it("a parede aparece uma vez, e os dois ambientes a citam", () => {
    expect(project.walls.filter(({ id }) => id === "shared")).toHaveLength(1);
    expect(
      project.rooms.map(({ walls }) =>
        walls.filter(({ wallId }) => wallId === "shared"),
      ),
    ).toEqual([
      [{ wallId: "shared", side: "left" }],
      [{ wallId: "shared", side: "right" }],
    ]);
  });

  it("cada face dá para um ambiente (FR-052)", () => {
    expect(facesOf(project)("shared")).toEqual([
      "left larger 4000",
      "right smaller 4000",
    ]);
  });

  it("um lado da parede sul dá para dois ambientes, e o outro para fora", () => {
    expect(facesOf(project)("south")).toEqual([
      "left larger 3000",
      "left smaller 2500",
      "right exterior 5900",
    ]);
  });

  it("inverter a parede compartilhada troca só os lados (EC-14)", () => {
    const reversed = reverseWall(project, "shared");
    if (!reversed.ok) throw new Error("a parede existe");
    expect(facesOf(reversed.value)("shared")).toEqual([
      "left smaller 4000",
      "right larger 4000",
    ]);
    expect(facesOf(reversed.value)("south")).toEqual(facesOf(project)("south"));
  });
});

describe("espaços sem ambiente", () => {
  it("um espaço fechado e não declarado não é o exterior", () => {
    const { walls, rooms } = adjacentRooms.project;
    const faces = facesOf({ walls, rooms: rooms.slice(0, 1) });
    expect(faces("shared")).toEqual([
      "left larger 4000",
      "right unassigned 4000",
    ]);
  });

  it("uma divisória tem os dois lados no mesmo ambiente e uma ponta livre", () => {
    const walls = [
      ...rectangularRoom.project.walls,
      buildWall("partition", [2000, -75], [2000, 2000], 100),
    ];
    const rooms = [
      buildRoom("room", "Sala", {
        left: ["south", "east", "north", "west", "partition"],
        right: ["partition"],
      }),
    ];
    expect(facesOf({ walls, rooms })("partition")).toEqual([
      "left room 2000",
      "right room 2000",
    ]);

    const geometry = deriveWallGeometry(walls);
    const { rooms: measured } = measureRooms(rooms, walls, geometry);
    expect(
      linkFaces(geometry.contours, measured).get("partition")?.freeEnds,
    ).toMatchObject([
      { lengthMm: 100, space: { kind: "room", roomId: "room" } },
    ]);
  });
});
