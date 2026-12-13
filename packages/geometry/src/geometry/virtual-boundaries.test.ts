import { describe, expect, it } from "vitest";
import {
  buildProject,
  buildRoom,
  buildVirtualBoundary,
  buildWall,
} from "../fixtures/build.ts";
import { integratedRooms } from "../fixtures/integrated.ts";
import { MAX_VIRTUAL_BOUNDARIES } from "../limits.ts";
import { analyzeProject } from "../measurement/analyze.ts";
import { reverseWall } from "../project/reverse-wall.ts";
import type { Project, VirtualBoundary } from "../project/types.ts";

const { project, expected } = integratedRooms;
const ROOMS = ["living", "kitchen"] as const;

type Coordinates = readonly [x: number, y: number];
const line = (
  id: string,
  start: Coordinates,
  end: Coordinates,
  roomIds: readonly [string, string] = ROOMS,
) => buildVirtualBoundary(id, start, end, roomIds);

const withBoundaries = (
  virtualBoundaries: readonly VirtualBoundary[],
  changes: Partial<Project> = {},
) => analyzeProject({ ...project, virtualBoundaries, ...changes });

type Analysis = ReturnType<typeof analyzeProject>;

const measuresOf = ({ rooms }: Analysis) =>
  Object.fromEntries(
    rooms.map((room) => [
      room.id,
      room.available
        ? [
            Number(room.usableAreaMm2.toFixed(3)),
            Number(room.perimeterMm.toFixed(6)),
            Number(room.virtualPerimeterMm.toFixed(6)),
          ]
        : null,
    ]),
  );

const EXPECTED = Object.fromEntries(
  Object.entries(expected).map(([id, room]) => [
    id,
    [room.areaMm2, room.perimeterMm, room.virtualPerimeterMm],
  ]),
);

/** Os dois ambientes ficam sem medidas, e cada causa está na lista de erros (FR-064). */
function expectUnavailable({ rooms, issues }: Analysis) {
  for (const room of rooms) {
    if (room.available) throw new Error(`${room.id} tem medidas`);
    expect(room).not.toHaveProperty("usableAreaMm2");
    expect(room.causes.length).toBeGreaterThan(0);
    for (const cause of room.causes) expect(issues).toContainEqual(cause);
  }
}

describe("Fixture H (SC-017)", () => {
  it("cada ambiente tem a própria área e perímetro, com a parcela virtual separada", () => {
    const analysis = analyzeProject(project);
    expect(analysis.issues).toEqual([]);
    expect(measuresOf(analysis)).toEqual(EXPECTED);
    expect(analysis.rooms).toMatchObject([
      { wallPerimeterMm: 11_000, virtualPerimeterMm: 4000 },
      { wallPerimeterMm: 9000, virtualPerimeterMm: 4000 },
    ]);
  });

  it("o comprimento conta só entre as faces: 4,00 m de 4,15 m", () => {
    expect(analyzeProject(project).virtualBoundaries).toEqual([
      {
        id: "living-kitchen",
        available: true,
        lengthMm: 4000,
        isConfirmed: true,
      },
    ]);
  });

  it("não gera superfície: a soma dos trechos de parede é o perímetro com parede (FR-067)", () => {
    const { walls, rooms } = analyzeProject(project);
    expect(walls).toHaveLength(4);
    const edges = walls.flatMap((wall) =>
      wall.available ? [...wall.faces, ...wall.freeEnds] : [],
    );
    expect(edges.every(({ wallId }) => typeof wallId === "string")).toBe(true);
    for (const room of rooms) {
      if (!room.available) throw new Error("ambiente sem medidas");
      const total = edges
        .filter(
          ({ space }) => space.kind === "room" && space.roomId === room.id,
        )
        .reduce((sum, { lengthMm }) => sum + lengthMm, 0);
      expect(total).toBe(room.wallPerimeterMm);
    }
  });

  it("a mesma parede dá para os dois ambientes pelo mesmo lado (FR-052)", () => {
    const south = analyzeProject(project).walls[0];
    if (!south?.available) throw new Error("parede sem trechos");
    const inner = south.faces
      .filter(({ side }) => side === "left")
      .map(({ space, lengthMm }) => [space, lengthMm]);
    expect(inner).toHaveLength(2);
    expect(inner).toEqual(
      expect.arrayContaining([
        [{ kind: "room", roomId: "living" }, 3500],
        [{ kind: "room", roomId: "kitchen" }, 2500],
      ]),
    );
  });

  it("não depende de ordem nem de sentido (FR-120, EC-14)", () => {
    const flipped = withBoundaries(
      project.virtualBoundaries.map((item) => ({
        ...item,
        start: item.end,
        end: item.start,
        roomIds: ["kitchen", "living"],
      })),
      {
        walls: project.walls.toReversed(),
        rooms: project.rooms.toReversed(),
      },
    );
    expect(flipped.issues).toEqual([]);
    expect(measuresOf(flipped)).toEqual(EXPECTED);
    for (const { id } of project.walls) {
      const reversed = reverseWall(project, id);
      if (!reversed.ok) throw new Error("a parede existe");
      expect(measuresOf(analyzeProject(reversed.value))).toEqual(EXPECTED);
    }
  });

  it("sem a declaração, os ambientes ficam abertos, e nada é criado (FR-069)", () => {
    const analysis = withBoundaries([]);
    expect(analysis.issues).toMatchObject([
      { code: "room.boundary_open", entityId: "kitchen" },
      { code: "room.boundary_open", entityId: "living" },
    ]);
    expect(analysis.virtualBoundaries).toEqual([]);
    expectUnavailable(analysis);
  });
});

describe("outras posições", () => {
  it("limites encadeados formam um canto", () => {
    // Sala: 3,50 × 2,00 m. Cozinha: 24,00 − 7,00.
    const analysis = withBoundaries(
      [
        line("v1", [3500, -75], [3500, 2000]),
        line("v2", [-75, 2000], [3500, 2000]),
      ],
      {
        rooms: [
          buildRoom("living", "Sala", { left: ["south", "west"] }),
          buildRoom("kitchen", "Cozinha", {
            left: ["south", "east", "north", "west"],
          }),
        ],
      },
    );
    expect(analysis.issues).toEqual([]);
    expect(measuresOf(analysis)).toEqual({
      living: [7_000_000, 11_000, 5500],
      kitchen: [17_000_000, 20_000, 5500],
    });
  });

  it("três limites em um ponto separam três ambientes", () => {
    // a: 3,00 × 2,00. b: o mesmo. c: 6,00 × 2,00.
    const analysis = withBoundaries(
      [
        line("v1", [3000, -75], [3000, 2000], ["a", "b"]),
        line("v2", [-75, 2000], [3000, 2000], ["a", "c"]),
        line("v3", [3000, 2000], [6075, 2000], ["b", "c"]),
      ],
      {
        rooms: [
          buildRoom("a", "A", { left: ["south", "west"] }),
          buildRoom("b", "B", { left: ["south", "east"] }),
          buildRoom("c", "C", { left: ["east", "north", "west"] }),
        ],
      },
    );
    expect(analysis.issues).toEqual([]);
    expect(measuresOf(analysis)).toEqual({
      a: [6_000_000, 10_000, 5000],
      b: [6_000_000, 10_000, 5000],
      c: [12_000_000, 16_000, 6000],
    });
  });

  it("limites paralelos: ambientes com as mesmas paredes e limites diferentes", () => {
    const analysis = withBoundaries(
      [
        line("v1", [1000, -75], [1000, 4075], ["a", "b"]),
        line("v2", [3000, -75], [3000, 4075], ["b", "c"]),
        line("v3", [5500, -75], [5500, 4075], ["c", "d"]),
      ],
      {
        rooms: [
          buildRoom("a", "A", { left: ["south", "north", "west"] }),
          buildRoom("b", "B", { left: ["south", "north"] }),
          buildRoom("c", "C", { left: ["south", "north"] }),
          buildRoom("d", "D", { left: ["south", "east", "north"] }),
        ],
      },
    );
    expect(analysis.issues).toEqual([]);
    expect(measuresOf(analysis)).toEqual({
      a: [4_000_000, 10_000, 4000],
      b: [8_000_000, 12_000, 8000],
      c: [10_000_000, 13_000, 8000],
      d: [2_000_000, 9000, 4000],
    });
  });

  it("na diagonal, de canto a canto", () => {
    // Pelos eixos, a linha sai do corpo a 36 mm das quinas. Por isso cada ambiente tem um trecho das
    // paredes sul e norte.
    const analysis = withBoundaries([line("v", [-75, -75], [6075, 4075])], {
      rooms: [
        buildRoom("living", "Sala", { left: ["south", "north", "west"] }),
        buildRoom("kitchen", "Cozinha", { left: ["south", "east", "north"] }),
      ],
    });
    expect(analysis.issues).toEqual([]);
    const areas = analysis.rooms.map((room) =>
      room.available ? room.usableAreaMm2 : NaN,
    );
    expect((areas[0] ?? 0) + (areas[1] ?? 0)).toBeCloseTo(24_000_000, 3);
  });

  it("uma ponta a até 1 mm do eixo é aceita", () => {
    const analysis = withBoundaries([line("v", [3500, -74], [3500, 4076])]);
    expect(analysis.issues).toEqual([]);
    expect(measuresOf(analysis)).toEqual(EXPECTED);
  });

  it("no outro lado da mesma parede, dois limites não se atrapalham", () => {
    // Duas casas iguais à Fixture H, uma acima da outra, com a parede `north` em comum.
    const analysis = withBoundaries(
      [
        ...project.virtualBoundaries,
        line("up", [3500, 4075], [3500, 8225], ["c", "d"]),
      ],
      {
        walls: [
          ...project.walls,
          buildWall("e2", [6075, 4075], [6075, 8225], 150),
          buildWall("n2", [6075, 8225], [-75, 8225], 150),
          buildWall("w2", [-75, 8225], [-75, 4075], 150),
        ],
        rooms: [
          ...project.rooms,
          buildRoom("c", "C", { left: ["n2", "w2"], right: ["north"] }),
          buildRoom("d", "D", { left: ["e2", "n2"], right: ["north"] }),
        ],
      },
    );
    expect(analysis.issues).toEqual([]);
    expect(measuresOf(analysis)).toEqual({
      ...EXPECTED,
      c: EXPECTED.living,
      d: EXPECTED.kitchen,
    });
  });
});

describe("limites recusados", () => {
  const valid = project.virtualBoundaries[0];
  if (!valid) throw new Error("fixture sem limite virtual");

  it.each<[string, VirtualBoundary[], object[]]>([
    [
      "nulo (EC-42)",
      [line("v", [3500, -75], [3500, -75])],
      [
        {
          code: "virtual_boundary.zero_length",
          entityId: "v",
          details: { lengthMm: 0, minimumMm: 10 },
        },
      ],
    ],
    [
      "duplicado, mesmo em outro sentido (EC-42)",
      [
        line("b", [3500, -75], [3500, 4075]),
        line("a", [3500, 4075], [3500, -75]),
      ],
      [
        {
          code: "virtual_boundary.duplicate",
          entityId: "a",
          details: { virtualBoundaryIds: ["a", "b"] },
        },
      ],
    ],
    [
      "sobre outro limite, em parte",
      [
        line("a", [3500, -75], [3500, 2500]),
        line("b", [3500, 2000], [3500, 4075]),
      ],
      [
        {
          code: "virtual_boundary.overlaps_virtual",
          entityId: "a",
          details: { virtualBoundaryIds: ["a", "b"] },
        },
      ],
    ],
    [
      "sobre uma parede inteira (EC-36)",
      [line("v", [-75, -75], [6075, -75])],
      [
        {
          code: "virtual_boundary.overlaps_wall",
          entityId: "v",
          details: { wallIds: ["south"] },
        },
      ],
    ],
    [
      "sobre parte de uma parede (EC-36)",
      [line("v", [1000, -75], [2000, -75])],
      [{ code: "virtual_boundary.overlaps_wall" }],
    ],
    [
      "dentro do corpo da parede, fora do eixo (EC-36)",
      [line("v", [-75, -30], [6075, -30])],
      [
        {
          code: "virtual_boundary.overlaps_wall",
          details: { wallIds: ["south"] },
        },
      ],
    ],
    [
      "rente à face da parede (EC-36)",
      [line("v", [-75, 0], [6075, 0])],
      [
        {
          code: "virtual_boundary.overlaps_wall",
          details: { wallIds: ["south"] },
        },
      ],
    ],
    [
      "com uma ponta solta (EC-38)",
      [line("v", [3500, -75], [3500, 3000])],
      [
        {
          code: "virtual_boundary.dangling",
          entityId: "v",
          field: "virtualBoundaries[0].end",
          details: { nearestWallId: "north", distanceMm: 1075 },
        },
      ],
    ],
    [
      "que para na face, sem chegar ao eixo (EC-38)",
      [line("v", [3500, -75], [3500, 4000])],
      [
        {
          code: "virtual_boundary.dangling",
          details: { nearestWallId: "north", distanceMm: 75 },
        },
      ],
    ],
    [
      "com uma ponta perto de outro limite (EC-38)",
      [valid, line("v", [-75, 2000], [3480, 4000])],
      [
        {
          code: "virtual_boundary.dangling",
          entityId: "v",
          field: "virtualBoundaries[1].end",
          details: { nearestWallId: "north", distanceMm: 75 },
        },
      ],
    ],
    [
      "que cruza outro limite (EC-37)",
      [valid, line("cross", [-75, 2000], [6075, 2000])],
      [
        {
          code: "virtual_boundary.crossing",
          entityId: "cross",
          details: { virtualBoundaryIds: ["cross", "living-kitchen"] },
        },
      ],
    ],
    [
      "que termina no meio de outro limite (EC-37)",
      [valid, line("tee", [-75, 2000], [3500, 2000])],
      [
        {
          code: "virtual_boundary.crossing",
          entityId: "living-kitchen",
          details: { virtualBoundaryIds: ["living-kitchen", "tee"] },
        },
      ],
    ],
    [
      "que passa da parede (EC-37 e EC-38)",
      [line("v", [3500, -75], [3500, 5000])],
      [
        {
          code: "virtual_boundary.crossing",
          details: { wallIds: ["north"] },
        },
        {
          code: "virtual_boundary.dangling",
          details: { nearestWallId: "north", distanceMm: 925 },
        },
      ],
    ],
    [
      "com o mesmo ambiente nos dois lados (EC-39)",
      [line("v", [3500, -75], [3500, 4075], ["living", "living"])],
      [
        {
          code: "virtual_boundary.same_room",
          entityId: "v",
          field: "virtualBoundaries[0].roomIds",
          details: { roomId: "living" },
        },
      ],
    ],
    [
      "com um ambiente inexistente",
      [line("v", [3500, -75], [3500, 4075], ["living", "ghost"])],
      [
        {
          code: "reference.not_found",
          entity: "virtualBoundary",
          entityId: "v",
          field: "virtualBoundaries[0].roomIds[1]",
          details: { roomId: "ghost" },
        },
      ],
    ],
  ])("%s", (_, boundaries, issues) => {
    const analysis = withBoundaries(boundaries);
    expect(analysis.issues).toMatchObject(issues);
    expect(analysis.issues).toHaveLength(issues.length);
    expectUnavailable(analysis);
    expect(analysis.virtualBoundaries.some(({ available }) => !available)).toBe(
      true,
    );
  });

  it("que atravessa uma parede do meio (EC-37)", () => {
    const analysis = withBoundaries([line("v", [-75, 1000], [6075, 1000])], {
      walls: [
        ...project.walls,
        buildWall("partition", [3500, -75], [3500, 2000], 100),
      ],
    });
    expect(analysis.issues).toMatchObject([
      {
        code: "virtual_boundary.crossing",
        entityId: "v",
        details: { wallIds: ["partition"] },
      },
    ]);
  });

  it.each([
    ["encosta na ponta de uma parede", 2000],
    ["passa só pela quina do corpo de uma parede", 1985],
  ])("que %s e segue adiante (EC-37)", (_, tipY) => {
    // No segundo caso, a parede é diagonal: a quina dela passa 7 mm do limite, e o eixo para 15 mm antes.
    const wall =
      tipY === 2000
        ? buildWall("partition", [3500, -75], [3500, 2000], 100)
        : buildWall("partition", [2500, -75], [3500, tipY], 100);
    const analysis = withBoundaries([line("v", [-75, 2000], [6075, 2000])], {
      walls: [...project.walls, wall],
    });
    const own = analysis.issues.filter(
      ({ entity }) => entity === "virtualBoundary",
    );
    expect(own).toMatchObject([
      {
        code: "virtual_boundary.crossing",
        details: { wallIds: ["partition"] },
      },
    ]);
  });

  it("um limite encadeado a outro com erro aponta a mesma causa, sem erro novo", () => {
    const analysis = withBoundaries([
      line("v1", [3500, -75], [3500, 2000]),
      line("v2", [3500, 2000], [5000, 3000]),
    ]);
    expect(analysis.issues).toMatchObject([
      { code: "virtual_boundary.dangling", entityId: "v2" },
    ]);
    expect(analysis.virtualBoundaries).toEqual(
      ["v1", "v2"].map((id) => ({
        id,
        available: false,
        causes: analysis.issues,
      })),
    );
    expectUnavailable(analysis);
  });

  it("pontas em cadeia, que não coincidem todas entre si", () => {
    const analysis = withBoundaries([
      line("v1", [3500, -75], [3500, 2000]),
      line("v2", [-75, 2000], [3499.2, 2000]),
      line("v3", [3500.8, 2000], [6075, 2000]),
    ]);
    expect(analysis.issues).toMatchObject([
      {
        code: "junction.ambiguous",
        entity: "virtualBoundary",
        entityId: "v1",
        details: { virtualBoundaryIds: ["v1", "v2", "v3"] },
      },
    ]);
  });

  it("confere a quantidade antes de comparar (SEC-003)", () => {
    const many = Array.from({ length: MAX_VIRTUAL_BOUNDARIES + 1 }, (_, i) =>
      line(`v${String(i)}`, [100 + i * 50, -75], [100 + i * 50, 4075]),
    );
    const analysis = withBoundaries(many);
    expect(analysis.issues).toMatchObject([
      {
        code: "limit.exceeded",
        entity: "project",
        field: "virtualBoundaries",
        details: { count: 51, maximum: 50 },
      },
    ]);
    expectUnavailable(analysis);
  });

  it("um erro de parede que impede a planta é a única causa", () => {
    const [south, ...others] = project.walls;
    if (!south) throw new Error("fixture sem paredes");
    const analysis = withBoundaries(project.virtualBoundaries, {
      walls: [
        { ...south, thickness: { ...south.thickness, value: -5 } },
        ...others,
      ],
    });
    expect(analysis.issues).toMatchObject([{ code: "wall.invalid_thickness" }]);
    expect(analysis.virtualBoundaries).toMatchObject([
      { available: false, causes: [{ code: "wall.invalid_thickness" }] },
    ]);
  });
});

describe("virtual_boundary.room_mismatch (FR-068)", () => {
  it("cita um ambiente que fica em outro lugar: um só erro", () => {
    const analysis = withBoundaries(
      [line("v", [3500, -75], [3500, 4075], ["living", "bedroom"])],
      {
        walls: [
          ...project.walls,
          buildWall("e2", [6075, 4075], [6075, 8225], 150),
          buildWall("n2", [6075, 8225], [-75, 8225], 150),
          buildWall("w2", [-75, 8225], [-75, 4075], 150),
        ],
        rooms: [
          ...project.rooms,
          buildRoom("bedroom", "Quarto", {
            left: ["e2", "n2", "w2"],
            right: ["north"],
          }),
        ],
      },
    );
    expect(analysis.issues).toMatchObject([
      {
        code: "virtual_boundary.room_mismatch",
        entity: "virtualBoundary",
        entityId: "v",
        details: {
          roomIds: ["bedroom", "living"],
          adjacentRoomIds: ["kitchen", "living"],
        },
      },
    ]);
    expectUnavailable(analysis);
  });

  it("liga dois pontos sem separar nada", () => {
    // Vai de uma parede até a ponta de um pilar isolado: os dois lados são o mesmo ambiente.
    const analysis = withBoundaries([line("v", [3500, -75], [3500, 1500])], {
      walls: [
        ...project.walls,
        buildWall("pillar", [3500, 1500], [3500, 2500], 100),
      ],
      rooms: [
        buildRoom("living", "Sala", {
          left: ["south", "east", "north", "west", "pillar"],
          right: ["pillar"],
        }),
        buildRoom("kitchen", "Cozinha", { left: ["east"] }),
      ],
    });
    expect(analysis.issues).toMatchObject([
      { code: "virtual_boundary.room_mismatch", entityId: "v" },
    ]);
    expectUnavailable(analysis);
  });

  it("não separa nada, mesmo quando o ambiente também está errado", () => {
    // Como acima, mas a sala não cita o pilar: nenhum ambiente corresponde ao contorno.
    const analysis = withBoundaries([line("v", [3500, -75], [3500, 1500])], {
      walls: [
        ...project.walls,
        buildWall("pillar", [3500, 1500], [3500, 2500], 100),
      ],
      rooms: [
        buildRoom("living", "Sala", {
          left: ["south", "east", "north", "west"],
        }),
        buildRoom("kitchen", "Cozinha", { left: ["east"] }),
      ],
    });
    expect(analysis.issues).toMatchObject([
      { code: "virtual_boundary.room_mismatch", entityId: "v" },
    ]);
    expectUnavailable(analysis);
  });

  it("separa um ambiente do exterior", () => {
    // Uma varanda aberta, entre duas paredes que saem da casa.
    const analysis = withBoundaries(
      [
        ...project.virtualBoundaries,
        line("porch", [500, 7000], [5500, 7000], ["porch", "living"]),
      ],
      {
        walls: [
          ...project.walls,
          buildWall("p1", [500, 4075], [500, 7000], 150),
          buildWall("p2", [5500, 4075], [5500, 7000], 150),
        ],
        rooms: [
          ...project.rooms,
          buildRoom("porch", "Varanda", {
            left: ["p2"],
            right: ["north", "p1"],
          }),
        ],
      },
    );
    expect(analysis.issues).toMatchObject([
      {
        code: "virtual_boundary.room_mismatch",
        entityId: "porch",
        details: { adjacentRoomIds: ["porch"] },
      },
    ]);
  });

  it("o erro de faces de um ambiente não culpa o limite nem o vizinho", () => {
    const analysis = withBoundaries(project.virtualBoundaries, {
      rooms: [
        buildRoom("living", "Sala", { left: ["south", "north"] }),
        ...project.rooms.slice(1),
      ],
    });
    expect(analysis.issues).toMatchObject([
      {
        code: "room.boundary_mismatch",
        entityId: "living",
        details: { missingFaces: ["left:west"], extraFaces: [] },
      },
    ]);
    expect(measuresOf(analysis)).toEqual({
      living: null,
      kitchen: EXPECTED.kitchen,
    });
  });

  it("dois ambientes no mesmo lado se sobrepõem", () => {
    const analysis = withBoundaries(project.virtualBoundaries, {
      rooms: [
        ...project.rooms,
        buildRoom("copy", "Cópia", { left: ["south", "north", "west"] }),
      ],
    });
    expect(analysis.issues).toMatchObject([
      { code: "room.overlap", details: { roomIds: ["copy", "living"] } },
    ]);
  });
});

it("a divisão funciona sem a fixture, com um projeto montado do zero", () => {
  // 2,00 × 1,00 m, dividido ao meio. Paredes de 100 mm.
  const analysis = analyzeProject(
    buildProject(
      "p",
      "Mínimo",
      [
        buildWall("s", [-50, -50], [2050, -50], 100),
        buildWall("e", [2050, -50], [2050, 1050], 100),
        buildWall("n", [2050, 1050], [-50, 1050], 100),
        buildWall("w", [-50, 1050], [-50, -50], 100),
      ],
      [
        buildRoom("a", "A", { left: ["s", "n", "w"] }),
        buildRoom("b", "B", { left: ["s", "e", "n"] }),
      ],
      [line("v", [1000, -50], [1000, 1050], ["a", "b"])],
    ),
  );
  expect(measuresOf(analysis)).toEqual({
    a: [1_000_000, 4000, 1000],
    b: [1_000_000, 4000, 1000],
  });
});
