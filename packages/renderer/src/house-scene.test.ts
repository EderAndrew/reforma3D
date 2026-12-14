import { type Analysis, analyzeProject } from "@repo/geometry/analysis";
import {
  integratedRooms,
  partitionedRoom,
} from "@repo/geometry/fixtures/integrated";
import { doorAndWindow, passage } from "@repo/geometry/fixtures/openings";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import {
  adjacentRooms,
  diagonalRoom,
  lShapedRoom,
  rectangularRoom,
} from "@repo/geometry/fixtures/rooms";
import type { Project, Wall } from "@repo/geometry/project";
import { describe, expect, it } from "vitest";
import {
  areaOf,
  coplanarOverlaps,
  enclosedVolume,
  looseVertices,
  type MeshTriangle,
  trianglesOf,
} from "../tests/mesh-checks.ts";
import {
  crossingWalls,
  lowHostTallBranch,
  raisedWall,
  stackedOpenings,
  tallHostLowBranch,
  unconfirmedRoom,
} from "./fixtures.ts";
import { sceneOriginOf } from "./coordinates.ts";
import { buildHouseScene, type HouseScene } from "./house-scene.ts";
import type { PartMesh } from "./mesh/part-mesh.ts";
import { openProject } from "./open-project.ts";

/**
 * Cena inteira (US-010, FR-170, SC-014). Valores feitos à mão em contracts/fixtures.md, da SPEC-002 e da SPEC-003.
 */

const FAILED = { ok: false, reason: "generation-failed" };

function sceneOf(
  project: Project,
  analysis = analyzeProject(project),
): HouseScene {
  const result = buildHouseScene(project, analysis);
  if (!result.ok) throw new Error(result.reason);
  return result.scene;
}

/** Tudo o que aparece com a casa inteira visível, sem molduras nem vidros. */
const solids = ({ walls }: HouseScene): MeshTriangle[] =>
  walls.flatMap(({ solid }) => trianglesOf(solid));

const wallOf = ({ walls }: HouseScene, id: string) => {
  const wall = walls.find(({ wallId }) => wallId === id);
  if (!wall) throw new Error(`Sem a parede ${id}`);
  return wall;
};

const externalsOf = ({ walls }: HouseScene) =>
  walls.filter(({ isExternal }) => isExternal).map(({ wallId }) => wallId);

/** Todas as malhas, inclusive as que só aparecem com uma parede oculta. */
const meshesOf = ({ walls, floors, thresholds }: HouseScene): PartMesh[] => [
  ...walls.flatMap(({ solid, contacts, footprint, frames, glass }) => [
    solid,
    ...contacts,
    footprint,
    ...(frames ? [frames] : []),
    ...(glass ? [glass] : []),
  ]),
  floors,
  thresholds,
];

const boxOf = (triangles: readonly MeshTriangle[]) =>
  ([0, 1, 2] as const).map((axis) => {
    const values = triangles.flat().map((point) => point[axis]);
    return [Math.min(...values), Math.max(...values)] as const;
  });

function deepFreeze<Value>(value: Value): Value {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}

describe("Fixture F, a casa de referência", () => {
  const { project, expected } = referenceHouse;
  const scene = sceneOf(project);

  it("tem 8 paredes, 5 pisos, 9 vãos, 8 molduras, 4 vidros e 5 soleiras", () => {
    const openings = new Map(
      scene.walls.flatMap(({ solid }) =>
        solid.parts.flatMap((part) =>
          part.role === "jamb"
            ? [[part.origin.openingId, part.origin.openingType] as const]
            : [],
        ),
      ),
    );

    expect(scene.walls.map(({ wallId }) => wallId)).toEqual([
      "bath-west",
      "bedroom-north",
      "east",
      "middle",
      "north",
      "partition",
      "south",
      "west",
    ]);
    expect(scene.floors.parts).toHaveLength(5);
    expect(Object.fromEntries(openings)).toEqual(
      Object.fromEntries(
        Object.entries(expected.openings).map(([id, { type }]) => [id, type]),
      ),
    );
    expect(openings.size).toBe(9);
    expect(
      scene.walls.flatMap(({ frames }) => frames?.parts ?? []),
    ).toHaveLength(8);
    expect(scene.walls.flatMap(({ glass }) => glass?.parts ?? [])).toHaveLength(
      4,
    );
    expect(scene.thresholds.parts).toHaveLength(5);
  });

  it("nada vem do limite virtual: só há paredes, ambientes e vãos do projeto", () => {
    const ids = new Set(
      meshesOf(scene).flatMap(({ parts }) =>
        parts.flatMap(({ origin }) =>
          [
            "wallId" in origin ? origin.wallId : origin.roomId,
            "openingId" in origin ? origin.openingId : [],
            "neighborId" in origin ? origin.neighborId : [],
          ].flat(),
        ),
      ),
    );

    expect([...ids].sort()).toEqual(
      [
        ...project.walls.map(({ id }) => id),
        ...project.rooms.map(({ id }) => id),
        ...project.openings.map(({ id }) => id),
      ].sort(),
    );
  });

  it("pisos somam 59,62 m², com cada ambiente igual ao da tabela", () => {
    for (const [roomId, { areaMm2 }] of Object.entries(expected.rooms))
      expect(
        areaOf(
          trianglesOf(
            scene.floors,
            (part) => part.role === "floor" && part.origin.roomId === roomId,
          ),
        ),
      ).toBeCloseTo(areaMm2 / 1e6, 5);
    expect(areaOf(trianglesOf(scene.floors))).toBeCloseTo(59.62, 4);
  });

  it("paredes com 15,1065 m³ e soleiras com 0,495 m²", () => {
    expect(enclosedVolume(solids(scene))).toBeCloseTo(15.1065, 4);
    expect(areaOf(trianglesOf(scene.thresholds))).toBeCloseTo(0.495, 5);
  });

  it("mede 10,30 × 6,40 × 2,70 m, centrada em planta e apoiada no piso", () => {
    // Cantos externos em (−150; −150) e (10 150; 6250).
    expect(scene.origin).toEqual({ xMm: 5000, yMm: 3050 });
    expect(scene.bounds).toEqual({
      min: [-5.15, 0, -3.2],
      max: [5.15, 2.7, 3.2],
    });
  });

  it("cada ambiente recebe nas paredes a área líquida da tabela", () => {
    for (const [roomId, { netAreaMm2 }] of Object.entries(expected.rooms)) {
      const areaM2 = areaOf(
        scene.walls.flatMap(({ solid }) =>
          trianglesOf(
            solid,
            (part) =>
              (part.role === "face" || part.role === "free-end") &&
              part.origin.space.kind === "room" &&
              part.origin.space.roomId === roomId,
          ),
        ),
      );
      expect(areaM2).toBeCloseTo(netAreaMm2 / 1e6, 4);
    }
  });

  it("as externas são `south`, `east`, `north` e `west`, com a saída para fora", () => {
    expect(externalsOf(scene)).toEqual(["east", "north", "south", "west"]);
    // Meio da face externa, no piso. Na cena, +Z é a frente da planta.
    const outwards = {
      east: { point: [5.15, 0, 0], direction: [1, 0, 0] },
      north: { point: [0, 0, -3.2], direction: [0, 0, -1] },
      south: { point: [0, 0, 3.2], direction: [0, 0, 1] },
      west: { point: [-5.15, 0, 0], direction: [-1, 0, 0] },
    };
    for (const [id, { point, direction }] of Object.entries(outwards)) {
      const { outward } = wallOf(scene, id);
      outward?.point.forEach((value, axis) => {
        expect(value).toBeCloseTo(point[axis] ?? NaN, 9);
      });
      outward?.direction.forEach((value, axis) => {
        expect(value).toBeCloseTo(direction[axis] ?? NaN, 9);
      });
      expect(outward).not.toBeNull();
    }
  });
});

describe.each<
  [
    string,
    Project,
    {
      volumeM3: number;
      floorM2: number;
      externals: readonly string[];
    },
  ]
>([
  [
    "A",
    rectangularRoom.project,
    {
      volumeM3: 7.533,
      floorM2: 20,
      externals: ["east", "north", "south", "west"],
    },
  ],
  [
    "B",
    adjacentRooms.project,
    {
      volumeM3: 9.099,
      floorM2: 22,
      externals: ["east", "north", "south", "west"],
    },
  ],
  [
    "C",
    lShapedRoom.project,
    {
      volumeM3: 7.533,
      floorM2: 16,
      externals: lShapedRoom.project.walls.map(({ id }) => id).sort(),
    },
  ],
  [
    "D",
    diagonalRoom.project,
    {
      volumeM3: 8.332875,
      floorM2: 24,
      externals: diagonalRoom.project.walls.map(({ id }) => id).sort(),
    },
  ],
  [
    "E",
    doorAndWindow.project,
    {
      volumeM3: 7.101,
      floorM2: 20,
      externals: ["east", "north", "south", "west"],
    },
  ],
  [
    "F",
    referenceHouse.project,
    {
      volumeM3: 15.1065,
      floorM2: 59.62,
      externals: ["east", "north", "south", "west"],
    },
  ],
  [
    "H",
    integratedRooms.project,
    {
      volumeM3: 8.343,
      floorM2: 24,
      externals: ["east", "north", "south", "west"],
    },
  ],
  // A divisória dá para o ambiente dos dois lados.
  [
    "J",
    partitionedRoom.project,
    {
      volumeM3: 8.073,
      floorM2: 19.8,
      externals: ["east", "north", "south", "west"],
    },
  ],
  [
    "K",
    passage.project,
    {
      volumeM3: 7.2495,
      floorM2: 20,
      externals: ["east", "north", "south", "west"],
    },
  ],
  // Sem ambiente nenhum: só paredes (EC-02), voltadas dos dois lados para o exterior (EC-50).
  ["M", crossingWalls.project, { volumeM3: 2.6595, floorM2: 0, externals: [] }],
  [
    "N, passante baixa",
    lowHostTallBranch.project,
    { volumeM3: 1.11975, floorM2: 0, externals: [] },
  ],
  [
    "N, passante alta",
    tallHostLowBranch.project,
    { volumeM3: 1.8125, floorM2: 0, externals: [] },
  ],
  ["O", raisedWall.project, { volumeM3: 0.414, floorM2: 0, externals: [] }],
  [
    "P",
    unconfirmedRoom.project,
    {
      volumeM3: 7.533,
      floorM2: 20,
      externals: ["east", "north", "south", "west"],
    },
  ],
  [
    "Q",
    stackedOpenings.project,
    { volumeM3: 1.086, floorM2: 0, externals: [] },
  ],
])("%s", (_, project, expected) => {
  const analysis = analyzeProject(project);
  const scene = sceneOf(project, analysis);

  it("volume das paredes, área dos pisos e paredes externas da conta", () => {
    expect(scene.walls).toHaveLength(project.walls.length);
    expect(scene.floors.parts).toHaveLength(project.rooms.length);
    expect(enclosedVolume(solids(scene))).toBeCloseTo(expected.volumeM3, 4);
    expect(areaOf(trianglesOf(scene.floors))).toBeCloseTo(expected.floorM2, 4);
    expect(externalsOf(scene)).toEqual(expected.externals);
  });

  it("cada face e cada ponta têm a área líquida da análise", () => {
    for (const surface of analysis.surfaces) {
      if (!surface.available) throw new Error("Superfície sem medidas");
      const { solid } = wallOf(scene, surface.wallId);
      if (surface.kind === "face") {
        const drawn = trianglesOf(
          solid,
          (part) =>
            part.role === "face" &&
            part.origin.side === surface.side &&
            part.origin.start === surface.start &&
            part.origin.end === surface.end,
        );
        expect(areaOf(drawn)).toBeCloseTo(surface.netAreaMm2 / 1e6, 4);
      }
    }
    const ends = analysis.surfaces.filter(({ kind }) => kind === "free-end");
    expect(
      areaOf(
        scene.walls.flatMap(({ solid }) =>
          trianglesOf(solid, ({ role }) => role === "free-end"),
        ),
      ),
    ).toBeCloseTo(
      ends.reduce(
        (sum, end) => sum + (end.available ? end.netAreaMm2 / 1e6 : NaN),
        0,
      ),
      4,
    );
  });

  it("nada se sobrepõe entre paredes, pisos e soleiras (EC-32)", () => {
    expect(
      coplanarOverlaps([
        ...solids(scene),
        ...trianglesOf(scene.floors),
        ...trianglesOf(scene.thresholds),
      ]),
    ).toEqual([]);
  });

  it("as superfícies se encontram nos vértices, sem ponto claro entre elas (R-03)", () => {
    expect(
      looseVertices([
        ...solids(scene),
        ...trianglesOf(scene.floors),
        ...trianglesOf(scene.thresholds),
      ]),
    ).toEqual([]);
  });

  it("os limites são os dos vértices desenhados, e a contagem é a de todas as malhas", () => {
    const box = boxOf([...solids(scene), ...trianglesOf(scene.floors)]);

    box.forEach(([min, max], axis) => {
      expect(scene.bounds.min[axis]).toBeCloseTo(min, 5);
      expect(scene.bounds.max[axis]).toBeCloseTo(max, 5);
    });
    expect(scene.triangleCount).toBe(
      meshesOf(scene).reduce(
        (sum, { positions }) => sum + positions.length / 9,
        0,
      ),
    );
  });

  it("partes contíguas, sem sobra, e só números finitos", () => {
    for (const { positions, normals, parts } of meshesOf(scene)) {
      let next = 0;
      for (const { start, count } of parts) {
        expect(start).toBe(next);
        next += count;
      }
      expect(positions).toHaveLength(next * 3);
      expect(normals).toHaveLength(next * 3);
      expect(positions.every(Number.isFinite)).toBe(true);
      expect(normals.every(Number.isFinite)).toBe(true);
    }
  });

  it("a ordem das listas não muda a cena, e a entrada congelada serve", () => {
    const reordered = deepFreeze({
      ...structuredClone(project),
      walls: project.walls.toReversed(),
      rooms: project.rooms.toReversed(),
      openings: project.openings.toReversed(),
      virtualBoundaries: project.virtualBoundaries.toReversed(),
    });

    expect(sceneOf(reordered)).toEqual(scene);
    const frozen = deepFreeze(structuredClone(project));
    const frozenAnalysis = deepFreeze(analyzeProject(frozen));
    expect(buildHouseScene(frozen, frozenAnalysis)).toEqual({
      ok: true,
      scene,
    });
    expect(frozen).toEqual(project);
  });
});

describe("parede externa (P-13)", () => {
  const measured = <Value>(value: Value) =>
    ({ value, source: "user", status: "confirmed" }) as const;
  const wall = (
    id: string,
    [x1, y1]: readonly [number, number],
    [x2, y2]: readonly [number, number],
  ): Wall => ({
    id,
    start: measured({ x: x1, y: y1 }),
    end: measured({ x: x2, y: y2 }),
    thickness: measured(100),
    height: measured(2700),
    baseElevation: measured(0),
  });

  it("casa em L: a que é externa só em parte continua interna (EC-49)", () => {
    // Um ambiente de 6 × 3 m, e outro de 3 × 3 m sobre a metade esquerda dele.
    const scene = sceneOf({
      ...rectangularRoom.project,
      rooms: [],
      walls: [
        wall("south", [0, 0], [6000, 0]),
        wall("east", [6000, 0], [6000, 3000]),
        wall("between", [6000, 3000], [0, 3000]),
        wall("west", [0, 3000], [0, 0]),
        wall("upper-east", [3000, 3000], [3000, 6000]),
        wall("upper-north", [3000, 6000], [0, 6000]),
        wall("upper-west", [0, 6000], [0, 3000]),
      ],
    });

    expect(wallOf(scene, "between")).toMatchObject({
      isExternal: false,
      outward: null,
    });
    expect(externalsOf(scene)).toEqual([
      "east",
      "south",
      "upper-east",
      "upper-north",
      "upper-west",
      "west",
    ]);
  });

  it("espaço fechado sem ambiente declarado também conta como interior", () => {
    expect(
      externalsOf(sceneOf({ ...rectangularRoom.project, rooms: [] })),
    ).toEqual(["east", "north", "south", "west"]);
  });

  it("o sentido da parede não muda para que lado é fora", () => {
    const reversed = sceneOf({
      ...rectangularRoom.project,
      rooms: [],
      walls: rectangularRoom.project.walls.map((item) => ({
        ...item,
        start: item.end,
        end: item.start,
      })),
    });
    const { outward } = wallOf(reversed, "south");

    expect(outward?.direction[2]).toBeCloseTo(1, 9);
    // 5,30 m de profundidade externa, centrada
    expect(outward?.point[2]).toBeCloseTo(2.65, 9);
  });
});

describe("falhas, sem cena parcial (EC-26)", () => {
  const { project } = rectangularRoom;

  it.each<[string, Partial<Analysis>]>([
    ["sem os corpos das paredes", { wallBodies: [] }],
    ["sem os limites da casa", { bounds: null }],
    [
      "com um ambiente sem medidas",
      { rooms: [{ id: "room", available: false, causes: [] }] },
    ],
  ])("%s", (_, changes) => {
    const analysis = { ...analyzeProject(project), ...changes };

    expect(buildHouseScene(project, analysis)).toEqual(FAILED);
  });
});

it("projeto vazio: cena sem nada, com limites de tamanho zero", () => {
  const opened = openProject({
    ...rectangularRoom.project,
    walls: [],
    rooms: [],
  });
  if (opened.kind !== "ready") throw new Error(opened.kind);

  expect(buildHouseScene(opened.project, opened.analysis)).toMatchObject({
    ok: true,
    scene: {
      walls: [],
      triangleCount: 0,
      bounds: { min: [0, 0, 0], max: [0, 0, 0] },
    },
  });
});

describe("origem opcional (S2, R-06, L-12)", () => {
  const project = referenceHouse.project;
  const analysis = analyzeProject(project);

  it("sem o argumento, a cena é igual à de hoje", () => {
    const result = buildHouseScene(project, analysis);
    expect(result).toEqual(buildHouseScene(project, analysis, undefined));
    if (!result.ok) throw new Error(result.reason);
    expect(result.scene.origin).toEqual(sceneOriginOf(analysis.bounds));
  });

  it("com a origem dada, a cena a usa e a parede que não mudou mantém os vértices", () => {
    const origin = { xMm: 123, yMm: -456 };
    const first = buildHouseScene(project, analysis, origin);
    if (!first.ok) throw new Error(first.reason);
    expect(first.scene.origin).toEqual(origin);

    const wall = project.walls[0];
    if (wall === undefined) throw new Error("sem parede");
    const taller = {
      ...project,
      walls: project.walls.map((w, i) =>
        i === 0
          ? { ...w, height: { ...w.height, value: w.height.value + 100 } }
          : w,
      ),
    };
    const second = buildHouseScene(taller, analyzeProject(taller), origin);
    if (!second.ok) throw new Error(second.reason);
    const unchanged = project.walls.at(-1);
    const [before, after] = [first.scene, second.scene].map((scene) =>
      scene.walls.find((mesh) => mesh.wallId === unchanged?.id),
    );
    expect(before).toBeDefined();
    expect(after).toEqual(before);
  });
});
