import { describe, expect, it } from "vitest";
import {
  buildOpening,
  buildProject,
  buildVirtualBoundary,
  buildWall,
} from "../fixtures/build.ts";
import { integratedRooms, partitionedRoom } from "../fixtures/integrated.ts";
import { referenceHouse } from "../fixtures/reference-house.ts";
import {
  adjacentRooms,
  diagonalRoom,
  lShapedRoom,
  rectangularRoom,
} from "../fixtures/rooms.ts";
import { analyzeProject } from "../measurement/analyze.ts";
import type { Project } from "../project/types.ts";
import { validateProject } from "../serialization/validate.ts";
import { moveWall, wallMoveOf, type WallMoveRequest } from "./move-wall.ts";

/** Valores feitos à mão em specs/004-interactive-residential-editor/contracts/fixtures.md, E1 a E5 e E7. */

const { project: house } = referenceHouse;

const move = (
  wallId: string,
  side: WallMoveRequest["side"],
  distanceMm: number,
  project: Project = house,
) => moveWall(project, { wallId, side, distanceMm });

/** O candidato, que precisa ser um projeto válido. */
function moved(...args: Parameters<typeof move>): Project {
  const result = move(...args);
  if (!result.ok) throw new Error(`Recusado: ${result.reason}`);
  const validated = validateProject(result.project);
  if (!validated.ok) throw new Error("O candidato não é válido.");
  return validated.value;
}

const areasOf = (project: Project) =>
  Object.fromEntries(
    analyzeProject(project).rooms.map((room) => [
      room.id,
      room.available ? expect.closeTo(room.usableAreaMm2, 2) : null,
    ]),
  );
const perimetersOf = (project: Project) =>
  Object.fromEntries(
    analyzeProject(project).rooms.map((room) => [
      room.id,
      room.available ? expect.closeTo(room.perimeterMm, 2) : null,
    ]),
  );

/** Cada medida de entrada, escrita como `parede.campo`, com o que se compara. */
const measuresOf = ({ walls, openings, virtualBoundaries }: Project) =>
  new Map<string, unknown>([
    ...walls.flatMap(({ id, start, end, thickness, height, baseElevation }) =>
      Object.entries({ start, end, thickness, height, baseElevation }).map(
        ([field, item]) => [`wall:${id}.${field}`, item] as const,
      ),
    ),
    ...openings.flatMap(({ id, offset, width, height, elevation }) =>
      Object.entries({ offset, width, height, elevation }).map(
        ([field, item]) => [`opening:${id}.${field}`, item] as const,
      ),
    ),
    ...virtualBoundaries.flatMap(({ id, start, end }) =>
      Object.entries({ start, end }).map(
        ([field, item]) => [`virtualBoundary:${id}.${field}`, item] as const,
      ),
    ),
  ]);

describe("E1: parede central, 0,10 m para o quarto", () => {
  const result = moved("middle", "right", 100);

  it("áreas e perímetros", () => {
    expect({
      living: 22_680_000,
      kitchen: 13_800_000,
      bedroom: 13_650_000,
      bathroom: 5_000_000,
      laundry: 4_500_000,
    }).toEqual(areasOf(result));
    expect({
      living: 22_000,
      kitchen: 16_600,
      bedroom: 14_800,
      bathroom: 9000,
      laundry: 8600,
    }).toEqual(perimetersOf(result));
  });

  it("só muda o que acompanha, com origem própria e sem confirmação (FR-070, FR-072)", () => {
    const before = measuresOf(house);
    const after = measuresOf(result);
    const changed = Object.fromEntries(
      [...after].filter(
        ([name, item]) =>
          JSON.stringify(item) !== JSON.stringify(before.get(name)),
      ),
    );
    const at = (value: unknown, source: string) => ({
      value,
      source,
      status: "unconfirmed",
    });
    expect(changed).toEqual({
      "wall:middle.start": at({ x: 6050, y: -75 }, "user"),
      "wall:middle.end": at({ x: 6050, y: 6175 }, "user"),
      "wall:bedroom-north.start": at({ x: 6050, y: 3550 }, "derived"),
      "virtualBoundary:living-kitchen.end": at({ x: 6050, y: 3800 }, "derived"),
      "opening:bath-door.offset": at(2450, "derived"),
    });
  });

  it("informa o que mudou, em ordem fixa", () => {
    const answer = move("middle", "right", 100);
    expect(
      answer.ok &&
        answer.changed.map(
          ({ entity, id, field }) => `${entity}:${id}.${field}`,
        ),
    ).toEqual([
      "wall:middle.start",
      "wall:middle.end",
      "wall:bedroom-north.start",
      "virtualBoundary:living-kitchen.end",
      "opening:bath-door.offset",
    ]);
  });

  it("cotas, ambientes e identidades não mudam (FR-054, FR-073)", () => {
    expect(result.dimensions).toEqual(house.dimensions);
    expect(result.rooms).toEqual(house.rooms);
    const [dimension] = analyzeProject(result).dimensions;
    expect(dimension).toMatchObject({
      declaredMm: 4000,
      calculatedMm: expect.closeTo(3900, 6) as unknown,
      classification: "divergent",
    });
  });
});

describe("E2 e E3", () => {
  it("E2: parede sul, 0,20 m para fora, com a divisória esticada", () => {
    const result = moved("south", "right", 200);
    expect({
      living: 23_460_000,
      kitchen: 13_570_000,
      bedroom: 14_800_000,
      bathroom: 5_000_000,
      laundry: 4_750_000,
    }).toEqual(areasOf(result));
    expect(
      Object.fromEntries(
        result.openings.map(({ id, offset }) => [
          id,
          [offset.value, offset.source, offset.status],
        ]),
      ),
    ).toMatchObject({
      "bedroom-door": [775, "derived", "unconfirmed"],
      "laundry-passage": [4275, "derived", "unconfirmed"],
      "bedroom-window": [1275, "derived", "unconfirmed"],
      "bath-window": [4775, "derived", "unconfirmed"],
      // Em `west` só o fim anda, e as de `south` vão com a parede (P-21).
      "kitchen-window": [475, "user", "confirmed"],
      "front-door": [375, "user", "confirmed"],
      "living-window": [3075, "user", "confirmed"],
    });
  });

  it("E3: a parede do banheiro desliza sobre as vizinhas, e só ela muda", () => {
    const answer = move("bath-west", "right", 100);
    expect(answer.ok && answer.changed).toHaveLength(2);
    expect(areasOf(moved("bath-west", "right", 100))).toMatchObject({
      bathroom: expect.closeTo(4_750_000, 2) as unknown,
      laundry: expect.closeTo(5_000_000, 2) as unknown,
    });
  });
});

describe("E4: válidos que contrariam a intenção (SC-019)", () => {
  it.each([
    ["bath-west", "right", 1500, "bath-door"],
    ["bath-west", "left", 1600, "service-door"],
    ["middle", "right", 1600, "service-door"],
    ["bedroom-north", "right", 3200, "bedroom-window"],
  ] as const)("%s, %s, %d mm: cita %s", (wallId, side, distanceMm, opening) => {
    expect(move(wallId, side, distanceMm)).toEqual({
      ok: false,
      reason: "blocked",
      by: { entity: "opening", id: opening },
    });
  });

  it("encostar no vão é aceito, e meio milímetro além, não", () => {
    expect(areasOf(moved("middle", "right", 500))).toMatchObject({
      bedroom: expect.closeTo(3500 * 3500, 2) as unknown,
    });
    expect(move("middle", "right", 500.5)).toMatchObject({
      reason: "blocked",
      by: { id: "service-door" },
    });
  });
});

describe("E5 e demais recusas", () => {
  const fixed = [
    [house, "partition", "free-end", null],
    [partitionedRoom.project, "partition", "free-end", null],
    [diagonalRoom.project, "diagonal", "not-orthogonal", null],
    [diagonalRoom.project, "east", "not-perpendicular", "diagonal"],
    [diagonalRoom.project, "north", "not-perpendicular", "diagonal"],
  ] as const;

  it.each(fixed)("%#: nos dois lados", (project, wallId, reason, by) => {
    const refusal = { reason, by: by && { entity: "wall", id: by } };
    expect(wallMoveOf(project, wallId)).toEqual({
      available: false,
      ...refusal,
    });
    for (const side of ["left", "right"] as const)
      expect(move(wallId, side, 50, project)).toEqual({
        ok: false,
        ...refusal,
      });
  });

  /** Duas paredes paralelas, ligadas por `host`, com o que cada caso acrescenta. */
  const frame = (extra: Partial<Project> = {}): Project => ({
    ...buildProject("frame", "Quadro", [
      buildWall("low", [0, 0], [6000, 0], 100),
      buildWall("high", [0, 3000], [6000, 3000], 100),
      buildWall("post", [2000, 0], [2000, 3000], 100),
    ]),
    ...extra,
  });

  it("parede que continua em linha reta", () => {
    const base = frame();
    const project = {
      ...base,
      walls: [
        ...base.walls,
        buildWall("post-up", [2000, 3000], [2000, 5000], 100),
      ],
    };
    expect(move("post", "left", 100, project)).toMatchObject({
      reason: "not-perpendicular",
      by: { id: "post-up" },
    });
  });

  it("limite virtual ligado em diagonal", () => {
    const project = frame({
      virtualBoundaries: [
        buildVirtualBoundary("slope", [2000, 1500], [6000, 2500], ["a", "b"]),
      ],
    });
    expect(move("post", "left", 100, project)).toEqual({
      ok: false,
      reason: "boundary-not-perpendicular",
      by: { entity: "virtualBoundary", id: "slope" },
    });
  });

  it("outra parede, encontro do outro lado e limite virtual no caminho", () => {
    const base = frame();
    const withWall = (wall: Project["walls"][number]) => ({
      ...base,
      walls: [...base.walls, wall],
    });
    // Para a direita, X cresce.
    const loose = withWall(buildWall("loose", [3000, 1000], [3000, 2000], 100));
    expect(move("post", "right", 999, loose)).toMatchObject({
      reason: "blocked",
      by: { entity: "wall", id: "loose" },
    });
    expect(move("post", "right", 900, loose).ok).toBe(true);
    const outside = withWall(
      buildWall("outside", [3000, 3000], [3000, 5000], 100),
    );
    expect(move("post", "right", 1200, outside)).toMatchObject({
      by: { entity: "wall", id: "outside" },
    });
    const parallel = {
      ...base,
      virtualBoundaries: [
        buildVirtualBoundary("line", [3000, 0], [3000, 3000], ["a", "b"]),
      ],
    };
    expect(move("post", "right", 1200, parallel)).toMatchObject({
      by: { entity: "virtualBoundary", id: "line" },
    });
    expect(move("post", "left", 1200, parallel).ok).toBe(true);
  });

  it("cita o primeiro obstáculo e, em empate, o menor identificador", () => {
    const opening = (id: string, wallId: string, offsetMm: number) =>
      buildOpening(id, "door", wallId, {
        offsetMm,
        widthMm: 800,
        heightMm: 2100,
      });
    const project = (...openings: Project["openings"]) => frame({ openings });
    expect(
      move(
        "post",
        "right",
        3000,
        project(opening("far", "low", 4000), opening("near", "high", 3000)),
      ),
    ).toMatchObject({ by: { id: "near" } });
    expect(
      move(
        "post",
        "right",
        3000,
        project(opening("b", "low", 3000), opening("a", "high", 3000)),
      ),
    ).toMatchObject({ by: { id: "a" } });
  });

  it("parede ligada que sumiria ou se inverteria (EC-57)", () => {
    // A divisória da Fixture F tem 1.275 mm de eixo e uma ponta solta.
    for (const distanceMm of [1266, 1275, 2000])
      expect(move("south", "left", distanceMm)).toMatchObject({ ok: false });
    expect(
      move("south", "left", 1270, {
        ...house,
        openings: [],
      }),
    ).toEqual({
      ok: false,
      reason: "linked-wall-consumed",
      by: { entity: "wall", id: "partition" },
    });
  });

  it("a ponta sairia da parede que a sustenta", () => {
    const base = frame();
    const project = {
      ...base,
      walls: [
        buildWall("low", [0, 0], [2500, 0], 100),
        ...base.walls.filter(({ id }) => id !== "low"),
      ],
    };
    expect(move("post", "right", 400, project).ok).toBe(true);
    expect(move("post", "right", 600, project)).toEqual({
      ok: false,
      reason: "support-lost",
      by: { entity: "wall", id: "low" },
    });
  });

  it.each([0, -1, Number.NaN, Infinity, -Infinity])(
    "distância %d",
    (distanceMm) => {
      expect(move("middle", "left", distanceMm)).toEqual({
        ok: false,
        reason: "invalid-distance",
        by: null,
      });
    },
  );

  it("distância enorme é recusada, sem exceção", () => {
    for (const distanceMm of [1e9, Number.MAX_VALUE])
      expect(move("middle", "left", distanceMm).ok).toBe(false);
  });

  it("parede inexistente", () => {
    const refusal = {
      reason: "wall-not-found",
      by: { entity: "wall", id: "nowhere" },
    };
    expect(move("nowhere", "left", 10)).toEqual({ ok: false, ...refusal });
    expect(wallMoveOf(house, "nowhere")).toEqual({
      available: false,
      ...refusal,
    });
  });
});

describe("E7: outras casas, 0,20 m", () => {
  it.each([
    [rectangularRoom.project, "east", { room: 21_000_000 }],
    [
      adjacentRooms.project,
      "shared",
      { larger: 12_800_000, smaller: 9_200_000 },
    ],
    [lShapedRoom.project, "inner-east", { room: 16_400_000 }],
    [diagonalRoom.project, "south", { room: 25_000_000 }],
    [
      integratedRooms.project,
      "south",
      { living: 14_700_000, kitchen: 10_500_000 },
    ],
  ] as const)("%#", (project, wallId, areas) => {
    expect(areas).toEqual(areasOf(moved(wallId, "right", 200, project)));
  });
});

describe("wallMoveOf", () => {
  it("os dois lados, com os ambientes que encolhem (FR-088)", () => {
    expect(wallMoveOf(house, "middle")).toEqual({
      available: true,
      sides: [
        { side: "left", roomIds: ["kitchen", "living"] },
        { side: "right", roomIds: ["bedroom", "laundry"] },
      ],
    });
    expect(wallMoveOf(house, "east")).toEqual({
      available: true,
      sides: [
        { side: "left", roomIds: ["bathroom", "bedroom"] },
        { side: "right", roomIds: [] },
      ],
    });
  });
});

it("a entrada não é alterada, e o que não muda é o mesmo objeto", () => {
  const frozen = structuredClone(house);
  const snapshot = JSON.stringify(frozen);
  const result = move("middle", "right", 100, frozen);
  expect(JSON.stringify(frozen)).toBe(snapshot);
  expect(result.ok && result.project.rooms).toBe(frozen.rooms);
  expect(
    result.ok && result.project.walls.find(({ id }) => id === "south"),
  ).toBe(frozen.walls.find(({ id }) => id === "south"));
});
