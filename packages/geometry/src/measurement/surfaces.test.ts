import { describe, expect, it } from "vitest";
import {
  buildOpening,
  buildProject,
  buildRoom,
  buildVirtualBoundary,
  buildWall,
} from "../fixtures/build.ts";
import { integratedRooms, partitionedRoom } from "../fixtures/integrated.ts";
import {
  doorAndWindow,
  type OpeningsFixture,
  passage,
} from "../fixtures/openings.ts";
import { referenceHouse } from "../fixtures/reference-house.ts";
import { adjacentRooms, rectangularRoom } from "../fixtures/rooms.ts";
import type { Opening, Project, Wall } from "../project/types.ts";
import { type Analysis, analyzeProject } from "./analyze.ts";

/** Os valores esperados vêm do FR-130 da spec ou de contas feitas à mão, ao lado de cada um. */

const ROOM = { kind: "room", roomId: "room" };
const EXTERIOR = { kind: "exterior" };

const withOpenings = (
  project: Project,
  ...openings: readonly Opening[]
): Project => ({ ...project, openings });

const changeWall = (
  project: Project,
  id: string,
  change: (wall: Wall) => Partial<Wall>,
): Project => ({
  ...project,
  walls: project.walls.map((wall) =>
    wall.id === id ? { ...wall, ...change(wall) } : wall,
  ),
});

const heightOf = (value: number) => (wall: Wall) => ({
  height: { ...wall.height, value },
});

const surfacesOf = ({ surfaces }: Analysis, wallId: string) =>
  surfaces.filter((surface) => surface.wallId === wallId);

const inRoom = ({ surfaces }: Analysis, roomId: string) =>
  surfaces.filter(
    ({ space }) => space.kind === "room" && space.roomId === roomId,
  );

/** Soma de uma área. Falha se algum trecho não tem medidas. */
const sumOf = (
  surfaces: Analysis["surfaces"],
  field: "lengthMm" | "grossAreaMm2" | "openingAreaMm2" | "netAreaMm2",
) =>
  surfaces.reduce((sum, surface) => {
    if (!surface.available) throw new Error(`${surface.wallId} sem medidas`);
    return sum + surface[field];
  }, 0);

const deductionsOf = ({ openings }: Analysis, id: string) => {
  const opening = openings.find((item) => item.id === id);
  if (!opening?.available) throw new Error(`${id} sem medidas`);
  return opening.deductions;
};

const codesOf = (causes: readonly { readonly code: string }[]) =>
  causes.map(({ code }) => code);

describe("Fixtures E e K (US-006 cenário 1, SC-021)", () => {
  it.each<[string, OpeningsFixture]>([
    ["E", doorAndWindow],
    ["K", passage],
  ])("%s: bruta, aberturas e líquida da face interna", (_, fixture) => {
    const { project, expected } = fixture;
    const analysis = analyzeProject(project);
    const [face, ...others] = surfacesOf(analysis, expected.wallId).filter(
      ({ side }) => side === expected.side,
    );
    expect(others).toEqual([]);
    expect(face).toMatchObject({
      kind: "face",
      space: ROOM,
      available: true,
      lengthMm: 4000,
      grossAreaMm2: expected.grossAreaMm2,
      openingAreaMm2: expected.grossAreaMm2 - expected.netAreaMm2,
      netAreaMm2: expected.netAreaMm2,
    });
    expect(
      Object.fromEntries(
        analysis.openings.map(({ id }) => [
          id,
          deductionsOf(analysis, id).find(({ surface }) => surface === face)
            ?.areaMm2,
        ]),
      ),
    ).toEqual(expected.openingAreasMm2);
    expect(
      analysis.openings.filter(({ type }) => type === "door"),
    ).toHaveLength(expected.doorCount);
  });

  it("a abertura é descontada também da face de fora (FR-072)", () => {
    const analysis = analyzeProject(doorAndWindow.project);
    // Por fora, a parede mede 4,00 + 2 × 0,15 = 4,30. 4,30 × 2,70 = 11,61, menos 1,68 e 1,20 = 8,73.
    const outer = surfacesOf(analysis, "south").find(
      ({ side }) => side === "right",
    );
    expect(outer).toMatchObject({
      space: EXTERIOR,
      grossAreaMm2: 11_610_000,
      openingAreaMm2: 2_880_000,
      netAreaMm2: 8_730_000,
    });
  });

  it("a abertura informa tipo, parede, posição e o que desconta de cada trecho", () => {
    const { openings } = analyzeProject(passage.project);
    expect(openings).toMatchObject([
      {
        id: "passage",
        type: "passage",
        wallId: "south",
        available: true,
        offsetMm: 1675,
        widthMm: 900,
        heightMm: 2100,
        elevationMm: 0,
        areaMm2: 1_890_000,
        deductions: [
          { surface: { side: "left", space: ROOM }, areaMm2: 1_890_000 },
          { surface: { side: "right", space: EXTERIOR }, areaMm2: 1_890_000 },
        ],
      },
    ]);
  });
});

describe("Fixture H: limite virtual (SC-017)", () => {
  const { project } = integratedRooms;

  it("soma as paredes de cada ambiente, e o limite não gera superfície (FR-067)", () => {
    const analysis = analyzeProject(project);
    expect(sumOf(inRoom(analysis, "living"), "grossAreaMm2")).toBe(29_700_000);
    expect(sumOf(inRoom(analysis, "kitchen"), "grossAreaMm2")).toBe(24_300_000);
    const wallIds = new Set(project.walls.map(({ id }) => id));
    expect(analysis.surfaces.every(({ wallId }) => wallIds.has(wallId))).toBe(
      true,
    );
    // Dentro: sul e norte partidas em duas, leste e oeste inteiras. Fora: uma por parede.
    expect(analysis.surfaces).toHaveLength(10);
  });

  it("um vão sobre o ponto do limite: cada trecho desconta só a sua parte (EC-41)", () => {
    // O limite toca `south` a 3.575 mm do início. O vão vai de 3.275 a 4.075: 300 mm na sala e 500 na cozinha.
    const analysis = analyzeProject(
      withOpenings(
        project,
        buildOpening("o", "passage", "south", {
          offsetMm: 3275,
          widthMm: 800,
          heightMm: 2100,
        }),
      ),
    );
    expect(sumOf(inRoom(analysis, "living"), "openingAreaMm2")).toBe(630_000);
    expect(sumOf(inRoom(analysis, "kitchen"), "openingAreaMm2")).toBe(
      1_050_000,
    );
    expect(
      deductionsOf(analysis, "o").map(
        ({ surface: { side, space }, areaMm2 }) => [side, space, areaMm2],
      ),
    ).toEqual([
      ["left", { kind: "room", roomId: "living" }, 630_000],
      ["left", { kind: "room", roomId: "kitchen" }, 1_050_000],
      ["right", EXTERIOR, 1_680_000],
    ]);
  });
});

describe("Fixture J: divisória (US-006 cenário 6, SC-020)", () => {
  const analysis = analyzeProject(partitionedRoom.project);

  it("as duas faces e a ponta livre têm área própria (FR-057)", () => {
    expect(surfacesOf(analysis, "partition")).toMatchObject([
      { kind: "face", side: "left", space: ROOM, grossAreaMm2: 5_400_000 },
      { kind: "face", side: "right", space: ROOM, grossAreaMm2: 5_400_000 },
      {
        kind: "free-end",
        side: null,
        space: ROOM,
        grossAreaMm2: 270_000,
        openingAreaMm2: 0,
        netAreaMm2: 270_000,
      },
    ]);
    expect(sumOf(inRoom(analysis, "room"), "grossAreaMm2")).toBe(59_400_000);
  });

  it("o contato da junção em T não é superfície (US-006 cenário 3)", () => {
    // 5,00 − 0,10 = 4,90, em dois trechos de 2,45. Por fora, 5,30 inteiros.
    expect(surfacesOf(analysis, "south")).toMatchObject([
      { side: "left", lengthMm: 2450, grossAreaMm2: 6_615_000 },
      { side: "left", lengthMm: 2450, grossAreaMm2: 6_615_000 },
      { side: "right", lengthMm: 5300, grossAreaMm2: 14_310_000 },
    ]);
  });
});

describe("casos-limite", () => {
  it("cada parede usa a própria altura (EC-16)", () => {
    const analysis = analyzeProject(
      changeWall(rectangularRoom.project, "east", heightOf(1000)),
    );
    expect(analysis.issues).toEqual([]);
    const inner = inRoom(analysis, "room").map((surface) => [
      surface.wallId,
      sumOf([surface], "grossAreaMm2"),
    ]);
    // 4,00 × 2,70, 5,00 × 1,00, 4,00 × 2,70 e 5,00 × 2,70.
    expect(inner).toEqual([
      ["south", 10_800_000],
      ["east", 5_000_000],
      ["north", 10_800_000],
      ["west", 13_500_000],
    ]);
  });

  it("uma face toda ocupada por abertura tem líquida zero (US-006 cenário 4)", () => {
    const analysis = analyzeProject(
      withOpenings(
        rectangularRoom.project,
        buildOpening("o", "passage", "south", {
          offsetMm: 75,
          widthMm: 4000,
          heightMm: 2700,
        }),
      ),
    );
    expect(analysis.issues).toEqual([]);
    // Por fora sobram 0,15 m de cada lado: 0,30 × 2,70 = 0,81.
    expect(surfacesOf(analysis, "south")).toMatchObject([
      { side: "left", openingAreaMm2: 10_800_000, netAreaMm2: 0 },
      { side: "right", openingAreaMm2: 10_800_000, netAreaMm2: 810_000 },
    ]);
  });

  it("a abertura de ponta a ponta não desconta as pontas livres", () => {
    const analysis = analyzeProject(
      buildProject(
        "p",
        "Parede isolada",
        [buildWall("w", [0, 0], [4000, 0], 100)],
        [],
        [],
        [
          buildOpening("o", "window", "w", {
            offsetMm: 0,
            widthMm: 4000,
            heightMm: 2700,
          }),
        ],
      ),
    );
    expect(analysis.surfaces).toMatchObject([
      { kind: "face", side: "left", netAreaMm2: 0 },
      { kind: "face", side: "right", netAreaMm2: 0 },
      { kind: "free-end", openingAreaMm2: 0, netAreaMm2: 270_000 },
      { kind: "free-end", openingAreaMm2: 0, netAreaMm2: 270_000 },
    ]);
  });

  it("a folga aceita nas conferências não deixa a líquida negativa (FR-082)", () => {
    // Dentro das tolerâncias: 0,5 mm na junção e 10⁻⁷ mm na altura.
    const analysis = analyzeProject(
      withOpenings(
        rectangularRoom.project,
        buildOpening("o", "window", "south", {
          offsetMm: 74.5,
          widthMm: 4001,
          heightMm: 2700.0000002,
          elevationMm: -0.0000001,
        }),
      ),
    );
    expect(analysis.issues).toEqual([]);
    expect(surfacesOf(analysis, "south")[0]).toMatchObject({
      lengthMm: 4000,
      grossAreaMm2: 10_800_000,
      openingAreaMm2: 10_800_000,
      netAreaMm2: 0,
    });
  });

  it("duas aberturas que se tocam não descontam mais que a face (FR-082)", () => {
    // A primeira passa 5 × 10⁻⁷ mm para dentro da segunda, o que ainda é toque (EC-24).
    const full = { heightMm: 2700, elevationMm: 0 };
    const analysis = analyzeProject(
      withOpenings(
        rectangularRoom.project,
        buildOpening("a", "window", "south", {
          offsetMm: 75,
          widthMm: 2000.0000005,
          ...full,
        }),
        buildOpening("b", "window", "south", {
          offsetMm: 2075,
          widthMm: 2000,
          ...full,
        }),
      ),
    );
    expect(analysis.issues).toEqual([]);
    expect(surfacesOf(analysis, "south")[0]).toMatchObject({
      openingAreaMm2: 10_800_000,
      netAreaMm2: 0,
    });
  });

  it("a ordem dos limites virtuais não muda a ordem dos trechos (FR-120)", () => {
    const { project } = integratedRooms;
    const boundaries = [2000, 3500, 5000].map((x, index) =>
      buildVirtualBoundary(
        `v${String(index)}`,
        [x, -75],
        [x, 4075],
        [`r${String(index)}`, `r${String(index + 1)}`],
      ),
    );
    const sides = ["south", "north"];
    const rooms = [
      buildRoom("r0", "A", { left: [...sides, "west"] }),
      buildRoom("r1", "B", { left: sides }),
      buildRoom("r2", "C", { left: sides }),
      buildRoom("r3", "D", { left: [...sides, "east"] }),
    ];
    const orders = [
      boundaries,
      boundaries.toReversed(),
      [boundaries[1], boundaries[2], boundaries[0]].filter(
        (item) => item !== undefined,
      ),
    ].map((virtualBoundaries) =>
      analyzeProject({ ...project, rooms, virtualBoundaries }),
    );
    const lengthsOn = (analysis: Analysis, wallId: string) =>
      surfacesOf(analysis, wallId).map((surface) =>
        sumOf([surface], "lengthMm"),
      );
    // Os de dentro pela posição no eixo, e depois o de fora. `north` vai da direita para a esquerda.
    for (const analysis of orders) {
      expect(lengthsOn(analysis, "south")).toEqual([
        2000, 1500, 1500, 1000, 6300,
      ]);
      expect(lengthsOn(analysis, "north")).toEqual([
        1000, 1500, 1500, 2000, 6300,
      ]);
    }
  });

  it("uma parede diagonal desconta pelo próprio eixo", () => {
    // Eixo de (0; 0) a (3000; 4000): 5,00 m. 5,00 × 2,70 = 13,50. Janela 1,00 × 1,00.
    const analysis = analyzeProject(
      buildProject(
        "p",
        "Diagonal",
        [buildWall("w", [0, 0], [3000, 4000], 100)],
        [],
        [],
        [
          buildOpening("o", "window", "w", {
            offsetMm: 1000,
            widthMm: 1000,
            heightMm: 1000,
            elevationMm: 900,
          }),
        ],
      ),
    );
    for (const surface of analysis.surfaces.slice(0, 2)) {
      if (!surface.available) throw new Error("sem medidas");
      expect(surface.openingAreaMm2).toBeCloseTo(1_000_000, 3);
      expect(surface.netAreaMm2).toBeCloseTo(12_500_000, 3);
    }
  });

  it("o degrau entre espessuras usa a altura da parede mais grossa", () => {
    // 200 e 100 mm alinhadas pelo eixo: sobram 50 mm de cada lado.
    const analysis = analyzeProject(
      changeWall(
        buildProject("p", "Degrau", [
          buildWall("thick", [0, 0], [2000, 0], 200),
          buildWall("thin", [2000, 0], [4000, 0], 100),
        ]),
        "thick",
        heightOf(3000),
      ),
    );
    const steps = surfacesOf(analysis, "thick").filter(
      ({ kind, start }) => kind === "free-end" && start.x === 2000,
    );
    // 0,05 × 3,00 = 0,15.
    expect(steps).toMatchObject([
      { lengthMm: 50, grossAreaMm2: 150_000 },
      { lengthMm: 50, grossAreaMm2: 150_000 },
    ]);
  });

  it("um espaço fechado sem ambiente declarado também tem superfícies", () => {
    const analysis = analyzeProject({ ...rectangularRoom.project, rooms: [] });
    const inner = analysis.surfaces.filter(
      ({ space }) => space.kind === "unassigned",
    );
    // 18,00 × 2,70 = 48,60.
    expect(sumOf(inner, "grossAreaMm2")).toBe(48_600_000);
  });
});

describe("medidas indisponíveis (FR-064)", () => {
  const { project } = doorAndWindow;
  const door = (changes: Partial<Parameters<typeof buildOpening>[3]>) =>
    buildOpening("door", "door", "south", {
      offsetMm: 575,
      widthMm: 800,
      heightMm: 2100,
      ...changes,
    });
  const causesOf = (analysis: Analysis) =>
    Object.fromEntries(
      project.walls.map(({ id }) => [
        id,
        surfacesOf(analysis, id).map((surface) =>
          surface.available ? null : codesOf(surface.causes),
        ),
      ]),
    );

  it.each([
    ["além do fim", door({ offsetMm: 4000 }), "opening.out_of_bounds"],
    ["na junção", door({ offsetMm: 0 }), "opening.junction_conflict"],
    ["com medida inválida", door({ widthMm: -1 }), "opening.invalid_size"],
    ["fora do piso", door({ elevationMm: 10 }), "opening.elevation_not_zero"],
  ])(
    "abertura %s: as faces da parede dela ficam sem medida",
    (_, opening, code) => {
      const analysis = analyzeProject(withOpenings(project, opening));
      expect(causesOf(analysis)).toEqual({
        south: [[code], [code]],
        east: [null, null],
        north: [null, null],
        west: [null, null],
      });
      expect(analysis.openings).toMatchObject([
        { id: "door", type: "door", available: false, causes: [{ code }] },
      ]);
      // A área do piso não depende das aberturas.
      expect(analysis.rooms).toMatchObject([{ available: true }]);
    },
  );

  it("aberturas sobrepostas: as duas ficam sem medida, e a terceira também", () => {
    const analysis = analyzeProject(
      withOpenings(
        project,
        door({}),
        buildOpening("other", "door", "south", {
          offsetMm: 600,
          widthMm: 800,
          heightMm: 2100,
        }),
        buildOpening("window", "window", "south", {
          offsetMm: 2275,
          widthMm: 1200,
          heightMm: 1000,
        }),
        buildOpening("east", "window", "east", {
          offsetMm: 1000,
          widthMm: 1200,
          heightMm: 1000,
        }),
      ),
    );
    expect(analysis.openings).toMatchObject([
      { id: "door", available: false, causes: [{ code: "opening.overlap" }] },
      { id: "other", available: false, causes: [{ code: "opening.overlap" }] },
      // O desconto dela cai em faces sem medida.
      { id: "window", available: false, causes: [{ code: "opening.overlap" }] },
      { id: "east", available: true, areaMm2: 1_200_000 },
    ]);
  });

  it("uma abertura errada não tira a medida das pontas livres", () => {
    const analysis = analyzeProject({
      ...partitionedRoom.project,
      openings: [
        buildOpening("o", "door", "partition", {
          offsetMm: 500,
          widthMm: 900,
          heightMm: 9000,
        }),
      ],
    });
    expect(surfacesOf(analysis, "partition")).toMatchObject([
      { available: false, causes: [{ code: "opening.out_of_bounds" }] },
      { available: false, causes: [{ code: "opening.out_of_bounds" }] },
      { kind: "free-end", available: true, netAreaMm2: 270_000 },
    ]);
  });

  it("abertura sem parede não muda nenhuma superfície", () => {
    const analysis = analyzeProject(
      withOpenings(
        project,
        buildOpening("o", "door", "nowhere", {
          offsetMm: 575,
          widthMm: 800,
          heightMm: 2100,
        }),
      ),
    );
    expect(Object.values(causesOf(analysis)).flat()).toEqual(
      Array(8).fill(null),
    );
    expect(analysis.openings).toMatchObject([
      { available: false, causes: [{ code: "reference.not_found" }] },
    ]);
  });

  it("aberturas demais: nenhuma foi conferida, e a parede delas fica sem medida", () => {
    const analysis = analyzeProject(
      withOpenings(
        project,
        ...Array.from({ length: 201 }, (_, index) =>
          buildOpening(`o${String(index)}`, "door", "south", {
            offsetMm: 575,
            widthMm: 800,
            heightMm: 2100,
          }),
        ),
      ),
    );
    expect(Object.values(causesOf(analysis)).flat()).toEqual([
      ["limit.exceeded"],
      ["limit.exceeded"],
      ...Array<null>(6).fill(null),
    ]);
    expect(analysis.openings[0]).toMatchObject({
      available: false,
      causes: [{ code: "limit.exceeded" }],
    });
  });

  it("altura inválida: só as superfícies daquela parede ficam sem medida", () => {
    const analysis = analyzeProject(changeWall(project, "south", heightOf(0)));
    const code = "wall.invalid_height";
    expect(causesOf(analysis)).toEqual({
      south: [[code], [code]],
      east: [null, null],
      north: [null, null],
      west: [null, null],
    });
    expect(analysis.openings).toMatchObject([
      { available: false, causes: [{ code }] },
      { available: false, causes: [{ code }] },
    ]);
  });

  it("base inválida: as aberturas não são conferidas, e a parede fica sem medida", () => {
    const analysis = analyzeProject(
      withOpenings(
        changeWall(project, "south", ({ baseElevation }) => ({
          baseElevation: { ...baseElevation, value: -1 },
        })),
        door({ heightMm: 9000 }),
      ),
    );
    const code = "wall.invalid_base_elevation";
    expect(causesOf(analysis).south).toEqual([[code], [code]]);
  });

  it("abertura em parede com conflito: não foi conferida, e não tem medida", () => {
    const analysis = analyzeProject({
      ...project,
      walls: [
        ...project.walls,
        // Sobre o eixo de `south`.
        buildWall("double", [1000, -75], [2000, -75], 150),
      ],
      rooms: [],
    });
    expect(codesOf(analysis.issues)).toEqual(["wall.overlap"]);
    expect(analysis.openings).toMatchObject([
      { available: false, causes: [{ code: "wall.overlap" }] },
      { available: false, causes: [{ code: "wall.overlap" }] },
    ]);
  });

  it("planta sem cálculo: não há trechos, e a causa está em cada parede e abertura", () => {
    const analysis = analyzeProject(
      changeWall(project, "south", ({ thickness }) => ({
        thickness: { ...thickness, value: -5 },
      })),
    );
    expect(analysis.surfaces).toEqual([]);
    expect(analysis.openings).toMatchObject([
      { available: false, causes: [{ code: "wall.invalid_thickness" }] },
      { available: false, causes: [{ code: "wall.invalid_thickness" }] },
    ]);
  });

  it("ambiente com vazio interno: só o lado de fora tem medida", () => {
    const analysis = analyzeProject({
      ...rectangularRoom.project,
      walls: [
        ...rectangularRoom.project.walls,
        buildWall("pillar", [2000, 2000], [2300, 2000], 300),
      ],
    });
    const causes = new Set(
      inRoom(analysis, "room").map((surface) =>
        surface.available ? null : codesOf(surface.causes).join(),
      ),
    );
    expect(causes).toEqual(new Set(["room.hole_unsupported"]));
    expect(
      analysis.surfaces
        .filter(({ space }) => space.kind === "exterior")
        .every(({ available }) => available),
    ).toBe(true);
  });

  it("parede com conflito: o contorno que passa por ela não tem medida", () => {
    const { project: adjacent } = adjacentRooms;
    const analysis = analyzeProject({
      ...adjacent,
      walls: [
        ...adjacent.walls,
        buildWall("invader", [20, 1000], [20, 3000], 100),
      ],
      rooms: adjacent.rooms.filter(({ id }) => id === "smaller"),
    });
    const south = surfacesOf(analysis, "south");
    expect(
      south.map(({ space, available }) => [space.kind, available]),
    ).toEqual([
      ["unassigned", false],
      ["room", true],
      ["exterior", false],
    ]);
    // Toda causa aparece na lista de erros.
    for (const surface of analysis.surfaces)
      if (!surface.available) {
        expect(surface.causes.length).toBeGreaterThan(0);
        for (const cause of surface.causes)
          expect(analysis.issues).toContain(cause);
      }
  });

  it("paredes que consomem o espaço: a causa é a do ambiente, sem repetir a da parede (EC-22)", () => {
    const analysis = analyzeProject(
      buildProject(
        "p",
        "Sem espaço",
        [
          buildWall("south", [0, 0], [400, 0], 500),
          buildWall("east", [400, 0], [400, 400], 500),
          buildWall("north", [400, 400], [0, 400], 500),
          buildWall("west", [0, 400], [0, 0], 500),
        ],
        [
          buildRoom("room", "Sala", {
            left: ["south", "east", "north", "west"],
          }),
        ],
      ),
    );
    expect(codesOf(analysis.issues)).toEqual(["room.degenerate"]);
    expect(analysis.surfaces.length).toBeGreaterThan(0);
    for (const surface of analysis.surfaces)
      expect(surface).toMatchObject({
        available: false,
        causes: [{ code: "room.degenerate" }],
      });
  });
});

describe("trecho do vão em cada superfície (SPEC-003, contrato E2)", () => {
  const stretches = (analysis: Analysis, id: string) =>
    deductionsOf(analysis, id).map(({ surface: { side }, start, end }) => [
      side,
      start,
      end,
    ]);

  it("Fixture E: sobre a face e no sentido dela, dos dois lados da parede", () => {
    // O eixo de `south` vai de x = −75 a 4.075, em y = −75. A face de dentro fica em y = 0, e a de fora em y = −150.
    // Porta: 575 a 1.375 no eixo, ou x de 500 a 1.300. Janela: 2.275 a 3.475, ou x de 2.200 a 3.400.
    const analysis = analyzeProject(doorAndWindow.project);
    expect(stretches(analysis, "door")).toEqual([
      ["left", { x: 500, y: 0 }, { x: 1300, y: 0 }],
      ["right", { x: 1300, y: -150 }, { x: 500, y: -150 }],
    ]);
    expect(stretches(analysis, "window")).toEqual([
      ["left", { x: 2200, y: 0 }, { x: 3400, y: 0 }],
      ["right", { x: 3400, y: -150 }, { x: 2200, y: -150 }],
    ]);
  });

  it("Fixture K: a passagem tem o trecho como as demais", () => {
    // 1.675 a 2.575 no eixo, ou x de 1.600 a 2.500.
    expect(stretches(analyzeProject(passage.project), "passage")).toEqual([
      ["left", { x: 1600, y: 0 }, { x: 2500, y: 0 }],
      ["right", { x: 2500, y: -150 }, { x: 1600, y: -150 }],
    ]);
  });

  it("um vão diante do limite virtual se divide no ponto em que ele encosta (EC-41)", () => {
    // `south` da Fixture H vai de x = −75 a 6.075. O vão vai de x = 3.200 a 4.000, e o limite encosta em x = 3.500.
    const analysis = analyzeProject(
      withOpenings(
        integratedRooms.project,
        buildOpening("o", "passage", "south", {
          offsetMm: 3275,
          widthMm: 800,
          heightMm: 2100,
        }),
      ),
    );
    expect(stretches(analysis, "o")).toEqual([
      ["left", { x: 3200, y: 0 }, { x: 3500, y: 0 }],
      ["left", { x: 3500, y: 0 }, { x: 4000, y: 0 }],
      ["right", { x: 4000, y: -150 }, { x: 3200, y: -150 }],
    ]);
  });

  it("um vão que passa até 1 mm da junção vai só até ela na face de dentro (EC-25)", () => {
    // No eixo, de x = −0,5 a 4.000,5. A face de dentro vai de 0 a 4.000, e a de fora, de −150 a 4.150.
    const analysis = analyzeProject(
      withOpenings(
        rectangularRoom.project,
        buildOpening("o", "window", "south", {
          offsetMm: 74.5,
          widthMm: 4001,
          heightMm: 1000,
          elevationMm: 1000,
        }),
      ),
    );
    expect(stretches(analysis, "o")).toEqual([
      ["left", { x: 0, y: 0 }, { x: 4000, y: 0 }],
      ["right", { x: 4000.5, y: -150 }, { x: -0.5, y: -150 }],
    ]);
  });

  it("Fixture F: em toda abertura, comprimento do trecho × altura = área descontada", () => {
    for (const opening of analyzeProject(referenceHouse.project).openings) {
      if (!opening.available) throw new Error(`${opening.id} sem medidas`);
      for (const { start, end, areaMm2, surface } of opening.deductions) {
        expect(
          Math.hypot(end.x - start.x, end.y - start.y) * opening.heightMm,
        ).toBeCloseTo(areaMm2, 6);
        // O trecho está sobre a superfície e tem o sentido dela.
        const along = {
          x: surface.end.x - surface.start.x,
          y: surface.end.y - surface.start.y,
        };
        expect(
          (end.x - start.x) * along.x + (end.y - start.y) * along.y,
        ).toBeGreaterThan(0);
        expect(
          Math.abs(
            (start.x - surface.start.x) * along.y -
              (start.y - surface.start.y) * along.x,
          ),
        ).toBeLessThan(1e-6);
      }
    }
  });
});
