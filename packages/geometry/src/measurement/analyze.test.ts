import { describe, expect, it } from "vitest";
import { buildProject, buildRoom, buildWall } from "../fixtures/build.ts";
import { unfinishedHouse } from "../fixtures/draft.ts";
import { integratedRooms } from "../fixtures/integrated.ts";
import { referenceHouse } from "../fixtures/reference-house.ts";
import { adjacentRooms, rectangularRoom } from "../fixtures/rooms.ts";
import type { Project, Wall } from "../project/types.ts";
import { analyzeProject } from "./analyze.ts";

const codesOf = ({ issues }: { issues: readonly { code: string }[] }) =>
  issues.map(({ code }) => code);

const changeWall = (project: Project, id: string, changes: Partial<Wall>) => ({
  ...project,
  walls: project.walls.map((wall) =>
    wall.id === id ? { ...wall, ...changes } : wall,
  ),
});

describe("analyzeProject", () => {
  it("reúne paredes, ambientes e limites espaciais da Fixture A (FR-002, FR-044)", () => {
    const analysis = analyzeProject(rectangularRoom.project);
    expect(analysis).toMatchObject({
      issues: [],
      truncated: false,
      bounds: {
        min: { x: -150, y: -150 },
        max: { x: 4150, y: 5150 },
        minElevationMm: 0,
        maxElevationMm: 2700,
      },
      rooms: [
        {
          id: "room",
          available: true,
          usableAreaMm2: 20_000_000,
          perimeterMm: 18_000,
        },
      ],
    });
    expect(analysis.walls.map(({ id }) => id)).toEqual([
      "south",
      "east",
      "north",
      "west",
    ]);
    expect(analysis.walls[0]).toMatchObject({
      referenceLengthMm: 4150,
      available: true,
      junctions: [
        { point: { x: -75, y: -75 }, wallIds: ["south", "west"] },
        { point: { x: 4075, y: -75 }, wallIds: ["east", "south"] },
      ],
      freeEnds: [],
    });
  });

  it("a soma dos trechos de cada ambiente é o perímetro (FR-081)", () => {
    const { walls, rooms } = analyzeProject(adjacentRooms.project);
    for (const room of rooms) {
      if (!room.available) throw new Error("ambiente sem medidas");
      const total = walls
        .flatMap((wall) =>
          wall.available ? [...wall.faces, ...wall.freeEnds] : [],
        )
        .filter(
          ({ space }) => space.kind === "room" && space.roomId === room.id,
        )
        .reduce((sum, { lengthMm }) => sum + lengthMm, 0);
      expect(total).toBe(room.perimeterMm);
    }
  });

  it("um projeto vazio não tem limites nem erros (EC-35)", () => {
    expect(analyzeProject(buildProject("p", "Vazio", []))).toEqual({
      issues: [],
      truncated: false,
      bounds: null,
      walls: [],
      rooms: [],
      virtualBoundaries: [],
      surfaces: [],
      openings: [],
      wallBodies: [],
      totalUsableArea: { complete: true, usableAreaMm2: 0 },
      dimensions: [],
      dimensionallyConfirmed: true,
    });
  });

  it("não altera a entrada e repete o resultado (FR-120, FR-121)", () => {
    const copy = structuredClone(adjacentRooms.project);
    const first = analyzeProject(adjacentRooms.project);
    expect(adjacentRooms.project).toEqual(copy);
    expect(analyzeProject(copy)).toEqual(first);
  });
});

describe("medidas indisponíveis (FR-064)", () => {
  const { project } = adjacentRooms;

  it("uma espessura inválida impede a planta, com um só erro", () => {
    const [wall] = project.walls;
    if (!wall) throw new Error("fixture sem paredes");
    const analysis = analyzeProject(
      changeWall(project, "south", {
        thickness: { ...wall.thickness, value: -5 },
      }),
    );
    expect(codesOf(analysis)).toEqual(["wall.invalid_thickness"]);
    expect(analysis.bounds).toBeNull();
    for (const item of [...analysis.rooms, ...analysis.walls])
      expect(item).toMatchObject({
        available: false,
        causes: [{ code: "wall.invalid_thickness", entityId: "south" }],
      });
  });

  it("uma altura inválida não muda a planta, mas impede os limites espaciais", () => {
    const [wall] = project.walls;
    if (!wall) throw new Error("fixture sem paredes");
    const analysis = analyzeProject(
      changeWall(project, "south", { height: { ...wall.height, value: 1e9 } }),
    );
    expect(codesOf(analysis)).toEqual(["wall.invalid_height"]);
    expect(analysis.bounds).toBeNull();
    expect(analysis.rooms).toMatchObject([
      { available: true, usableAreaMm2: 12_000_000 },
      { available: true, usableAreaMm2: 10_000_000 },
    ]);
  });

  it("junções demais: o cálculo para, e nada tem medida", () => {
    const lines = (count: number, build: (index: number) => Wall) =>
      Array.from({ length: count }, (_, index) => build(index));
    const grid = buildProject(
      "grid",
      "Grade",
      [
        ...lines(40, (i) =>
          buildWall(`h${String(i)}`, [0, i * 500], [20_000, i * 500], 100),
        ),
        ...lines(40, (i) =>
          buildWall(`v${String(i)}`, [i * 500, 0], [i * 500, 20_000], 100),
        ),
      ],
      [buildRoom("room", "Sala", { left: ["h0"] })],
    );
    const analysis = analyzeProject(grid);
    expect(codesOf(analysis)).toEqual(["limit.exceeded"]);
    expect(analysis.bounds).toBeNull();
    expect(analysis.rooms).toMatchObject([
      { available: false, causes: [{ code: "limit.exceeded" }] },
    ]);
  });

  it("informa problemas independentes de uma vez, em ordem fixa", () => {
    const [wall] = project.walls;
    if (!wall) throw new Error("fixture sem paredes");
    const broken = changeWall(project, "south", {
      height: { ...wall.height, value: 0 },
    });
    const analysis = analyzeProject({
      ...broken,
      rooms: [
        buildRoom("larger", "Sala", { left: ["south", "shared", "north"] }),
        buildRoom("ghost", "Quarto", { left: ["nowhere"] }),
      ],
    });
    expect(codesOf(analysis)).toEqual([
      "wall.invalid_height",
      "reference.not_found",
      "room.boundary_mismatch",
    ]);
  });

  it("marca os trechos que passam por uma parede com erro", () => {
    const analysis = analyzeProject({
      ...project,
      walls: [
        ...project.walls,
        buildWall("invader", [20, 1000], [20, 3000], 100),
      ],
    });
    const south = analysis.walls.find(({ id }) => id === "south");
    if (!south?.available) throw new Error("parede sem trechos");
    expect(
      south.faces.map(({ space, isReliable }) => [space, isReliable]),
    ).toEqual(
      expect.arrayContaining([
        [{ kind: "room", roomId: "larger" }, false],
        [{ kind: "room", roomId: "smaller" }, true],
      ]),
    );
  });
});

describe("corpos das paredes (SPEC-003, contrato E1)", () => {
  const usesOf = (project: Project) => {
    const analysis = analyzeProject(project);
    const uses = new Map(analysis.surfaces.map((surface) => [surface, 0]));
    for (const { outline } of analysis.wallBodies)
      for (const edge of outline)
        if (edge.kind === "surface")
          uses.set(edge.surface, (uses.get(edge.surface) ?? 0) + 1);
    return [...uses.values()];
  };

  it("cada superfície está em exatamente um lado, também as divididas por limite virtual (Fixtures F e H)", () => {
    for (const project of [referenceHouse.project, integratedRooms.project]) {
      const uses = usesOf(project);
      expect(uses.length).toBeGreaterThan(0);
      expect(uses.every((count) => count === 1)).toBe(true);
    }
  });

  it("o lado de uma superfície tem as mesmas pontas dela, em sentido oposto", () => {
    for (const { outline } of analyzeProject(integratedRooms.project)
      .wallBodies)
      for (const edge of outline)
        if (edge.kind === "surface") {
          expect(edge.start).toEqual(edge.surface.end);
          expect(edge.end).toEqual(edge.surface.start);
        }
  });

  it("não muda o restante da análise", () => {
    const { wallBodies, ...rest } = analyzeProject(referenceHouse.project);
    expect(wallBodies).toHaveLength(8);
    expect(rest.issues).toEqual([]);
    expect(rest.totalUsableArea).toEqual({
      complete: true,
      usableAreaMm2: 59_620_000,
    });
  });

  it("com erro em uma parede, não há corpos", () => {
    const [wall] = adjacentRooms.project.walls;
    if (!wall) throw new Error("fixture sem paredes");
    const invalid = changeWall(adjacentRooms.project, "south", {
      height: { ...wall.height, value: 1e9 },
    });
    expect(analyzeProject(invalid).wallBodies).toEqual([]);
    const duplicated = {
      ...adjacentRooms.project,
      walls: [...adjacentRooms.project.walls, { ...wall, id: "copy" }],
    };
    expect(analyzeProject(duplicated).wallBodies).toEqual([]);
  });

  it("um rascunho com medida desconhecida não tem corpos", () => {
    expect(analyzeProject(unfinishedHouse.draft).wallBodies).toEqual([]);
  });
});
