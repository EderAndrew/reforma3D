import { type Analysis, analyzeProject } from "@repo/geometry/analysis";
import {
  integratedRooms,
  partitionedRoom,
} from "@repo/geometry/fixtures/integrated";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import {
  adjacentRooms,
  diagonalRoom,
  lShapedRoom,
  rectangularRoom,
} from "@repo/geometry/fixtures/rooms";
import type { Project } from "@repo/geometry/project";
import { classifyPointInPolygon } from "@repo/geometry/relations";
import { describe, expect, it } from "vitest";
import {
  areaOf,
  coplanarOverlaps,
  missingCorners,
  trianglesOf,
} from "../../tests/mesh-checks.ts";
import { sceneOriginOf, toProject, toScene } from "../coordinates.ts";
import { MAX_SCENE_TRIANGLES } from "../limits.ts";
import { buildFloorMesh } from "./floor.ts";
import { buildWallMeshes } from "./wall-solid.ts";

/** Pisos (FR-040 a FR-042, FR-050). Áreas feitas à mão, em m². */

const floorsOf = (project: Project) => {
  const analysis = analyzeProject(project);
  const origin = sceneOriginOf(analysis.bounds);
  const result = buildFloorMesh(analysis, origin, MAX_SCENE_TRIANGLES);
  if (!result.ok) throw new Error(result.reason);
  const { mesh } = result;
  const trianglesIn = (roomId: string) =>
    trianglesOf(
      mesh,
      (part) => part.role === "floor" && part.origin.roomId === roomId,
    );
  return { mesh, analysis, origin, trianglesIn };
};

const FIXTURES: readonly [string, Project, Record<string, number>][] = [
  ["A", rectangularRoom.project, { room: 20 }],
  ["B", adjacentRooms.project, { larger: 12, smaller: 10 }],
  ["C", lShapedRoom.project, { room: 16 }],
  ["D", diagonalRoom.project, { room: 24 }],
  ["H", integratedRooms.project, { living: 14, kitchen: 10 }],
  ["J", partitionedRoom.project, { room: 19.8 }],
  [
    "F",
    referenceHouse.project,
    { living: 22.3, kitchen: 13.57, bedroom: 14, bathroom: 5, laundry: 4.75 },
  ],
];

describe.each(FIXTURES)("%s", (_, project, areasM2) => {
  const { mesh, analysis, origin, trianglesIn } = floorsOf(project);

  it("um trecho por ambiente, em ordem de identificador, com a área da conta", () => {
    expect(
      mesh.parts.map((part) => part.role === "floor" && part.origin.roomId),
    ).toEqual(Object.keys(areasM2).sort());
    for (const [roomId, areaM2] of Object.entries(areasM2))
      expect(areaOf(trianglesIn(roomId))).toBeCloseTo(areaM2, 5);
  });

  it("na elevação zero, virado para cima e sem sobreposição", () => {
    const triangles = trianglesOf(mesh);

    expect(triangles.flat().every(([, y]) => y === 0)).toBe(true);
    expect(
      mesh.normals.every((value, i) => value === Number(i % 3 === 1)),
    ).toBe(true);
    expect(coplanarOverlaps(triangles)).toEqual([]);
  });

  it("todos os cantos do ambiente, e nenhum triângulo fora do polígono", () => {
    for (const room of analysis.rooms) {
      if (!room.available) throw new Error("Ambiente sem medidas");
      const triangles = trianglesIn(room.id);

      expect(
        missingCorners(
          triangles,
          room.polygon.map(({ x, y }) => toScene({ x, y, z: 0 }, origin)),
        ),
      ).toEqual([]);
      for (const [a, b, c] of triangles) {
        const center = toProject(
          [(a[0] + b[0] + c[0]) / 3, 0, (a[2] + b[2] + c[2]) / 3],
          origin,
        );
        expect(classifyPointInPolygon(center, room.polygon)).toEqual({
          ok: true,
          value: "inside",
        });
      }
    }
  });

  it("não passa por baixo de paredes (FR-041)", () => {
    const walls = buildWallMeshes(
      project,
      analysis,
      origin,
      MAX_SCENE_TRIANGLES,
    );
    if (!walls.ok) throw new Error(walls.reason);

    expect(
      coplanarOverlaps([
        ...trianglesOf(mesh),
        ...walls.walls.flatMap(({ footprint }) => trianglesOf(footprint)),
      ]),
    ).toEqual([]);
  });

  it("a ordem de paredes e ambientes não muda o piso", () => {
    const reversed = floorsOf({
      ...project,
      walls: project.walls.toReversed(),
      rooms: project.rooms.toReversed(),
    });

    expect(reversed.mesh).toEqual(mesh);
  });
});

describe("limites virtuais (FR-050, EC-24, SC-007)", () => {
  it("H: os dois pisos encostam em x = 3500, sem nada entre eles", () => {
    const { trianglesIn, origin } = floorsOf(integratedRooms.project);
    const edgeM = (3500 - origin.xMm) / 1000;
    const xs = (roomId: string) =>
      trianglesIn(roomId)
        .flat()
        .map(([x]) => x);

    expect(Math.max(...xs("living"))).toBeCloseTo(edgeM, 6);
    expect(Math.min(...xs("kitchen"))).toBeCloseTo(edgeM, 6);
  });

  it("que termina na ponta de uma divisória: pisos encostados e só as paredes em pé", () => {
    const [boundary] = integratedRooms.project.virtualBoundaries;
    const [room] = partitionedRoom.project.rooms;
    if (!boundary || !room) throw new Error("Fixtures H ou J mudaram");
    const at = (x: number, y: number) => ({
      ...boundary.start,
      value: { x, y },
    });
    const face = (wallId: string, side: "left" | "right" = "left") => ({
      wallId,
      side,
    });
    const project: Project = {
      ...partitionedRoom.project,
      rooms: [
        {
          ...room,
          id: "a",
          walls: [
            face("south"),
            face("partition"),
            face("north"),
            face("west"),
          ],
        },
        {
          ...room,
          id: "b",
          walls: [
            face("south"),
            face("east"),
            face("north"),
            face("partition", "right"),
          ],
        },
      ],
      virtualBoundaries: [
        {
          ...boundary,
          start: at(2500, 2000),
          end: at(2500, 4075),
          roomIds: ["a", "b"],
        },
      ],
    };
    const { mesh, analysis, trianglesIn, origin } = floorsOf(project);
    const walls = buildWallMeshes(
      project,
      analysis,
      origin,
      MAX_SCENE_TRIANGLES,
    );
    const without = buildWallMeshes(
      partitionedRoom.project,
      analyzeProject(partitionedRoom.project),
      origin,
      MAX_SCENE_TRIANGLES,
    );
    if (!walls.ok || !without.ok) throw new Error("Paredes não geradas");
    const wallArea = ({ walls: all }: typeof walls) =>
      areaOf(all.flatMap(({ solid }) => trianglesOf(solid)));

    expect(analysis.issues).toEqual([]);
    // 19,80 m² repartidos por igual: a divisória e o limite ficam no meio
    expect(areaOf(trianglesIn("a"))).toBeCloseTo(9.9, 5);
    expect(areaOf(trianglesIn("b"))).toBeCloseTo(9.9, 5);
    expect(coplanarOverlaps(trianglesOf(mesh))).toEqual([]);
    expect(wallArea(walls)).toBeCloseTo(wallArea(without), 4);
  });
});

describe("casos de borda", () => {
  it("parede com base elevada não sobe o piso (EC-21)", () => {
    const { project } = rectangularRoom;
    const { mesh } = floorsOf({
      ...project,
      walls: project.walls.map((wall) => ({
        ...wall,
        baseElevation: { ...wall.baseElevation, value: 500 },
      })),
    });

    expect(
      trianglesOf(mesh)
        .flat()
        .every(([, y]) => y === 0),
    ).toBe(true);
    expect(areaOf(trianglesOf(mesh))).toBeCloseTo(20, 5);
  });

  it("espaço fechado sem ambiente declarado fica sem piso (EC-11)", () => {
    const { mesh } = floorsOf({
      ...adjacentRooms.project,
      rooms: adjacentRooms.project.rooms.filter(({ id }) => id === "larger"),
    });

    expect(mesh.parts).toHaveLength(1);
    expect(areaOf(trianglesOf(mesh))).toBeCloseTo(12, 5);
  });

  it("sem ambientes, uma malha vazia", () => {
    const { mesh } = floorsOf({ ...rectangularRoom.project, rooms: [] });

    expect(mesh.parts).toEqual([]);
    expect(mesh.positions).toHaveLength(0);
  });

  it("vértices alinhados não mudam a área (EC-25)", () => {
    const analysis = withRoom({
      polygon: [
        { x: 0, y: 0 },
        { x: 1000, y: 0 },
        { x: 2500, y: 0 },
        { x: 4000, y: 0 },
        { x: 4000, y: 2000 },
        { x: 4000, y: 5000 },
        { x: 0, y: 5000 },
      ],
    });
    const result = buildFloorMesh(analysis, { xMm: 0, yMm: 0 }, 100);
    if (!result.ok) throw new Error(result.reason);

    expect(areaOf(trianglesOf(result.mesh))).toBeCloseTo(20, 5);
    expect(coplanarOverlaps(trianglesOf(result.mesh))).toEqual([]);
  });
});

/** Fixture A com o ambiente da análise trocado. */
const withRoom = (
  changes: Partial<Extract<Analysis["rooms"][number], { available: true }>>,
): Analysis => {
  const analysis = analyzeProject(rectangularRoom.project);
  return {
    ...analysis,
    rooms: analysis.rooms.map((room) =>
      room.available ? { ...room, ...changes } : room,
    ),
  };
};

describe("nunca uma casa sem um dos pisos, em silêncio (EC-26, SEC-002)", () => {
  const origin = { xMm: 0, yMm: 0 };
  const failure = { ok: false, reason: "generation-failed" };

  it("falha quando a área triangulada não é a informada pela análise", () => {
    // 20 m², com diferença de 1 mm² aceita e de 2 mm² recusada
    const floorWith = (usableAreaMm2: number) =>
      buildFloorMesh(withRoom({ usableAreaMm2 }), origin, 100);

    expect(floorWith(20_000_001).ok).toBe(true);
    expect(floorWith(20_000_002)).toEqual(failure);
  });

  it("falha com um polígono que se cruza", () => {
    const polygon = [
      { x: 0, y: 0 },
      { x: 4000, y: 5000 },
      { x: 4000, y: 0 },
      { x: 0, y: 5000 },
    ];

    expect(buildFloorMesh(withRoom({ polygon }), origin, 100)).toEqual(failure);
  });

  it("falha com um ambiente sem medidas, mesmo com os outros corretos", () => {
    const analysis = analyzeProject(adjacentRooms.project);
    const rooms = analysis.rooms.map((room) =>
      room.id === "smaller"
        ? ({ id: room.id, available: false, causes: [] } as const)
        : room,
    );

    expect(buildFloorMesh({ ...analysis, rooms }, origin, 100)).toEqual(
      failure,
    );
  });

  it("recusa acima do limite", () => {
    const analysis = analyzeProject(rectangularRoom.project);

    expect(buildFloorMesh(analysis, origin, 2).ok).toBe(true);
    expect(buildFloorMesh(analysis, origin, 1)).toEqual({
      ok: false,
      reason: "too-complex",
    });
  });
});
