import { describe, expect, it } from "vitest";
import {
  buildProject,
  buildRoom,
  buildVirtualBoundary,
  buildWall,
} from "../fixtures/build.ts";
import { integratedRooms } from "../fixtures/integrated.ts";
import { rectangularRoom } from "../fixtures/rooms.ts";
import { analyzeProject } from "../measurement/analyze.ts";
import type { Room, VirtualBoundary, Wall } from "../project/types.ts";

const { walls, rooms } = rectangularRoom.project;
const OUTER = ["south", "east", "north", "west"];

const analyze = (
  extra: readonly Wall[],
  declared: readonly Room[] = rooms,
  boundaries: readonly VirtualBoundary[] = [],
) =>
  analyzeProject(
    buildProject("p", "Teste", [...walls, ...extra], declared, boundaries),
  );

/** Quadrado fechado pelos eixos, com o interior à esquerda. */
const square = (prefix: string, x: number, y: number, sizeMm: number) => [
  buildWall(`${prefix}1`, [x, y], [x + sizeMm, y], 100),
  buildWall(`${prefix}2`, [x + sizeMm, y], [x + sizeMm, y + sizeMm], 100),
  buildWall(`${prefix}3`, [x + sizeMm, y + sizeMm], [x, y + sizeMm], 100),
  buildWall(`${prefix}4`, [x, y + sizeMm], [x, y], 100),
];

describe("vazio interno (EC-20, FR-058, SC-020)", () => {
  it.each<[string, readonly Wall[], readonly string[]]>([
    [
      "parede isolada",
      [buildWall("island", [1000, 2000], [3000, 2000], 100)],
      ["island"],
    ],
    [
      "grupo de paredes em L",
      [
        buildWall("a", [1000, 1000], [2000, 1000], 100),
        buildWall("b", [2000, 1000], [2000, 2000], 100),
      ],
      ["a", "b"],
    ],
    [
      "pilar, representado por uma parede curta",
      [buildWall("pillar", [1900, 2000], [2100, 2000], 200)],
      ["pillar"],
    ],
    [
      "pilar oco, de quatro paredes",
      square("p", 1500, 1500, 400),
      ["p1", "p2", "p3", "p4"],
    ],
    [
      "parede encostada por fora do eixo, sem junção",
      [buildWall("shelf", [1000, 50], [2000, 50], 100)],
      ["shelf"],
    ],
  ])("%s: informa a parede e o ambiente, sem área", (_, extra, wallIds) => {
    const analysis = analyze(extra);
    expect(analysis.issues).toMatchObject([
      {
        code: "room.hole_unsupported",
        category: "unsupported",
        entity: "room",
        entityId: "room",
        details: { wallIds },
      },
    ]);
    expect(analysis.rooms).toEqual([
      { id: "room", available: false, causes: analysis.issues },
    ]);
  });

  it("um grupo com erro próprio já explica o ambiente, sem outro erro", () => {
    const analysis = analyze([
      buildWall("island", [1000, 2000], [3000, 2000], 100),
      buildWall("copy", [3000, 2000], [1000, 2000], 100),
    ]);
    expect(analysis.issues).toMatchObject([
      { code: "wall.duplicate", details: { wallIds: ["copy", "island"] } },
    ]);
    expect(analysis.rooms).toEqual([
      { id: "room", available: false, causes: analysis.issues },
    ]);
  });

  it("citar as faces do pilar no ambiente não muda a resposta", () => {
    const analysis = analyze(
      [buildWall("pillar", [1900, 2000], [2100, 2000], 200)],
      [
        buildRoom("room", "Sala", {
          left: [...OUTER, "pillar"],
          right: ["pillar"],
        }),
      ],
    );
    expect(analysis.issues).toMatchObject([
      { code: "room.hole_unsupported", details: { wallIds: ["pillar"] } },
    ]);
  });

  it("ambiente dentro de outro: só o de fora perde a área", () => {
    // Por dentro, o menor tem 1,40 × 1,40 m.
    const analysis = analyze(square("c", 1000, 1000, 1500), [
      ...rooms,
      buildRoom("closet", "Depósito", { left: ["c1", "c2", "c3", "c4"] }),
    ]);
    expect(analysis.issues).toMatchObject([
      { code: "room.hole_unsupported", entityId: "room" },
    ]);
    expect(analysis.rooms).toMatchObject([
      { id: "room", available: false },
      { id: "closet", available: true, usableAreaMm2: 1_960_000 },
    ]);
  });

  it("um erro para cada grupo, ligado ao menor ambiente que o contém", () => {
    const analysis = analyze(
      [
        ...square("c", 1000, 1000, 1500),
        buildWall("inner", [1500, 1700], [1800, 1700], 100),
        buildWall("outer", [1000, 4000], [2000, 4000], 100),
      ],
      [
        ...rooms,
        buildRoom("closet", "Depósito", { left: ["c1", "c2", "c3", "c4"] }),
      ],
    );
    expect(
      analysis.issues.map(({ entityId, details }) => [
        entityId,
        details.wallIds,
      ]),
    ).toEqual([
      ["closet", ["inner"]],
      ["room", ["c1", "c2", "c3", "c4"]],
      ["room", ["outer"]],
    ]);
  });

  it("os trechos da parede isolada dão para o ambiente, e não para o exterior", () => {
    const island = analyze([
      buildWall("island", [1000, 2000], [3000, 2000], 100),
    ]).walls.at(-1);
    if (!island?.available) throw new Error("parede sem trechos");
    for (const { space } of [...island.faces, ...island.freeEnds])
      expect(space).toEqual({ kind: "room", roomId: "room" });
  });
});

describe("o que continua aceito", () => {
  it("parede isolada fora de qualquer ambiente (EC-15)", () => {
    const analysis = analyze([buildWall("garden", [8000, 0], [9000, 0], 150)]);
    expect(analysis.issues).toEqual([]);
    expect(analysis.rooms).toMatchObject([{ usableAreaMm2: 20_000_000 }]);
  });

  it("dentro de um espaço que nenhum ambiente declara", () => {
    expect(
      analyze([buildWall("island", [1000, 2000], [3000, 2000], 100)], [])
        .issues,
    ).toEqual([]);
  });
});

describe("com limites virtuais", () => {
  const house = integratedRooms.project;

  it("só o ambiente que contém a parede perde a área", () => {
    const analysis = analyzeProject({
      ...house,
      walls: [
        ...house.walls,
        buildWall("island", [4500, 2000], [5000, 2000], 100),
      ],
    });
    expect(analysis.issues).toMatchObject([
      { code: "room.hole_unsupported", entityId: "kitchen" },
    ]);
    expect(analysis.rooms).toMatchObject([
      { id: "living", available: true, usableAreaMm2: 14_000_000 },
      { id: "kitchen", available: false },
    ]);
  });

  it("um pilar ligado às paredes pelos limites já não é um vazio", () => {
    // Pilar de 0,10 × 1,00 m, metade em cada ambiente.
    // Sala: 14,00 − 0,05 = 13,95 m². Paredes 11,00 + 0,05 + 1,00 + 0,05 = 12,10 m. Virtual 1,50 + 1,50.
    const analysis = analyzeProject({
      ...house,
      walls: [
        ...house.walls,
        buildWall("pillar", [3500, 1500], [3500, 2500], 100),
      ],
      rooms: [
        buildRoom("living", "Sala", {
          left: ["south", "north", "west", "pillar"],
        }),
        buildRoom("kitchen", "Cozinha", {
          left: ["south", "east", "north"],
          right: ["pillar"],
        }),
      ],
      virtualBoundaries: [
        buildVirtualBoundary(
          "low",
          [3500, -75],
          [3500, 1500],
          ["living", "kitchen"],
        ),
        buildVirtualBoundary(
          "high",
          [3500, 2500],
          [3500, 4075],
          ["living", "kitchen"],
        ),
      ],
    });
    expect(analysis.issues).toEqual([]);
    expect(analysis.rooms).toMatchObject([
      {
        usableAreaMm2: 13_950_000,
        wallPerimeterMm: 12_100,
        virtualPerimeterMm: 3000,
      },
      {
        usableAreaMm2: 9_950_000,
        wallPerimeterMm: 10_100,
        virtualPerimeterMm: 3000,
      },
    ]);
  });

  it("um ambiente fechado só por limites virtuais, no meio de outro", () => {
    const roomIds = ["room", "rug"] as const;
    const analysis = analyze(
      [],
      [...rooms, buildRoom("rug", "Área", {})],
      [
        buildVirtualBoundary("v1", [1000, 1000], [2000, 1000], roomIds),
        buildVirtualBoundary("v2", [2000, 1000], [2000, 2000], roomIds),
        buildVirtualBoundary("v3", [2000, 2000], [1000, 1000], roomIds),
      ],
    );
    expect(analysis.issues).toMatchObject([
      {
        code: "room.hole_unsupported",
        entityId: "room",
        details: { wallIds: [], virtualBoundaryIds: ["v1", "v2", "v3"] },
      },
    ]);
    expect(analysis.rooms).toMatchObject([
      { id: "room", available: false },
      { id: "rug", available: true, usableAreaMm2: 500_000 },
    ]);
  });
});
