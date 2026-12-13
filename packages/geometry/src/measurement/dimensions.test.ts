import { describe, expect, it } from "vitest";
import {
  buildDimension,
  buildProject,
  buildRoom,
  buildWall,
} from "../fixtures/build.ts";
import { dimensionedRoom } from "../fixtures/dimensions.ts";
import { integratedRooms, partitionedRoom } from "../fixtures/integrated.ts";
import {
  adjacentRooms,
  lShapedRoom,
  rectangularRoom,
} from "../fixtures/rooms.ts";
import { MAX_DIMENSION_VALUE_MM, MAX_DIMENSIONS } from "../limits.ts";
import type { Dimension, Project } from "../project/types.ts";
import { analyzeProject } from "./analyze.ts";

const withDimensions = (
  project: Project,
  ...dimensions: readonly Dimension[]
): Project => ({ ...project, dimensions });

/** Largura interna da Fixture A, de 4.000 mm. */
const width = (valueMm: number, changes: Partial<Dimension> = {}) => ({
  ...buildDimension("width", "left:west", "left:east", valueMm),
  ...changes,
});

const analyze = (project: Project, ...dimensions: readonly Dimension[]) => {
  const analysis = analyzeProject(withDimensions(project, ...dimensions));
  return {
    ...analysis,
    codes: analysis.issues.map(({ code }) => code),
    byId: new Map(analysis.dimensions.map((item) => [item.id, item])),
  };
};

const moveWall = (project: Project, id: string, dx: number): Project => ({
  ...project,
  walls: project.walls.map((wall) =>
    wall.id === id
      ? {
          ...wall,
          start: {
            ...wall.start,
            value: { ...wall.start.value, x: wall.start.value.x + dx },
          },
          end: {
            ...wall.end,
            value: { ...wall.end.value, x: wall.end.value.x + dx },
          },
        }
      : wall,
  ),
});

describe("Fixture I (FR-130, SC-018)", () => {
  const { project, expected, areaMm2 } = dimensionedRoom;
  const analysis = analyzeProject(project);

  it("informa declarada, calculada, divergência e classificação (FR-097)", () => {
    expect(analysis.dimensions.map(({ id }) => id)).toEqual([
      "width",
      "length",
    ]);
    for (const item of analysis.dimensions)
      expect(item).toMatchObject({
        available: true,
        source: "user",
        status: "confirmed",
        conflictingIds: [],
        absoluteDivergenceMm: Math.abs(expected[item.id]?.divergenceMm ?? NaN),
        ...expected[item.id],
      });
  });

  it("há uma só inconsistência, dimensional, e a geometria continua válida (EC-43, FR-098)", () => {
    expect(analysis.issues).toMatchObject([
      {
        code: "dimension.divergent",
        category: "dimensional",
        entity: "dimension",
        entityId: "length",
        field: "dimensions[1].value",
        details: { declaredMm: 5050, calculatedMm: 5000, divergenceMm: 50 },
      },
    ]);
    expect(analysis.rooms).toMatchObject([
      { available: true, usableAreaMm2: areaMm2 },
    ]);
  });

  it("as cotas não mudam nenhuma outra medida nem a entrada (FR-099)", () => {
    const copy = structuredClone(project);
    const without = analyzeProject(withDimensions(project));
    expect({
      ...analyzeProject(project),
      issues: [],
      dimensions: [],
      dimensionallyConfirmed: true,
    }).toEqual(without);
    expect(project).toEqual(copy);
  });
});

describe("limite de 1 cm (FR-024, EC-60, EC-61)", () => {
  it.each([
    [0, "within-tolerance"],
    [3, "within-tolerance"],
    [-3, "within-tolerance"],
    [10, "within-tolerance"],
    [-10, "within-tolerance"],
    [11, "divergent"],
    [-11, "divergent"],
  ])("diferença de %d mm: %s", (differenceMm, classification) => {
    const { codes, dimensions } = analyze(
      rectangularRoom.project,
      width(4000 + differenceMm),
    );
    expect(dimensions).toMatchObject([
      {
        declaredMm: 4000 + differenceMm,
        calculatedMm: 4000,
        divergenceMm: differenceMm,
        absoluteDivergenceMm: Math.abs(differenceMm),
        classification,
      },
    ]);
    expect(codes).toEqual(
      classification === "divergent" ? ["dimension.divergent"] : [],
    );
  });

  it("o erro binário não muda a resposta em exatamente 1 cm", () => {
    // A mesma sala, a 62 m da origem e em décimos de milímetro: os eixos não têm valor binário exato.
    const differences = Array.from({ length: 60 }, (_, index) => {
      const west = Number((index / 10 + 62_000).toFixed(1));
      const east = Number((index / 10 + 66_150).toFixed(1));
      const project = buildProject(
        "p",
        "Ambiente",
        [
          buildWall("south", [west, -75], [east, -75], 150),
          buildWall("east", [east, -75], [east, 5075], 150),
          buildWall("north", [east, 5075], [west, 5075], 150),
          buildWall("west", [west, 5075], [west, -75], 150),
        ],
        rectangularRoom.project.rooms,
      );
      return [4010, 3990].map((valueMm) => {
        const [item] = analyze(project, width(valueMm)).dimensions;
        if (!item?.available) throw new Error("cota sem medida");
        expect(item.classification).toBe("within-tolerance");
        return item.absoluteDivergenceMm;
      });
    });
    // Sem a folga, alguns destes casos passariam do limite.
    expect(differences.flat().some((value) => value > 10)).toBe(true);
  });
});

describe("cota não confirmada (EC-44)", () => {
  it("a divergência aparece, mas não é inconsistência", () => {
    const { codes, dimensions } = analyze(
      rectangularRoom.project,
      width(4200, { source: "inferred", status: "unconfirmed" }),
    );
    expect(codes).toEqual([]);
    expect(dimensions).toMatchObject([
      {
        source: "inferred",
        status: "unconfirmed",
        divergenceMm: 200,
        classification: "divergent",
      },
    ]);
  });
});

describe("cotas em conflito (EC-45)", () => {
  const { project } = rectangularRoom;

  it("cada uma é comparada com a geometria, e nenhuma é descartada", () => {
    const { issues, byId } = analyze(
      project,
      width(4000, { id: "b" }),
      // As mesmas faces, na outra ordem.
      buildDimension("a", "left:east", "left:west", 4030),
    );
    expect(issues).toMatchObject([
      { code: "dimension.conflict", entityId: "a" },
      { code: "dimension.divergent", entityId: "a" },
    ]);
    expect(issues[0]?.details).toEqual({
      dimensionIds: ["a", "b"],
      minimumMm: 4000,
      maximumMm: 4030,
    });
    expect(byId.get("a")).toMatchObject({
      divergenceMm: 30,
      conflictingIds: ["b"],
    });
    expect(byId.get("b")).toMatchObject({
      divergenceMm: 0,
      conflictingIds: ["a"],
    });
  });

  it.each([
    [4010, []],
    [4011, ["dimension.conflict"]],
  ])("4.000 e %d mm, com a geometria entre elas", (valueMm, expected) => {
    // Com o eixo leste 5 mm adiante, a largura é 4.005 mm, e nenhuma das duas diverge.
    const project = buildProject(
      "p",
      "Ambiente",
      [
        buildWall("south", [-75, -75], [4080, -75], 150),
        buildWall("east", [4080, -75], [4080, 5075], 150),
        buildWall("north", [4080, 5075], [-75, 5075], 150),
        buildWall("west", [-75, 5075], [-75, -75], 150),
      ],
      rectangularRoom.project.rooms,
    );
    const { codes } = analyze(
      project,
      width(4000, { id: "a" }),
      width(valueMm, { id: "b" }),
    );
    expect(codes).toEqual(expected);
  });

  it("informa só as que se contradizem, uma vez por par de faces", () => {
    const { issues, byId } = analyze(
      project,
      width(4009, { id: "c" }),
      width(3992, { id: "a" }),
      width(4000, { id: "b" }),
    );
    expect(issues).toMatchObject([
      { code: "dimension.conflict", details: { dimensionIds: ["a", "c"] } },
    ]);
    expect(byId.get("b")).toMatchObject({ conflictingIds: [] });
  });

  it("com uma não confirmada, a diferença é consultável, mas não é inconsistência", () => {
    const { codes, byId } = analyze(
      project,
      width(4000, { id: "a" }),
      width(4500, { id: "b", status: "unconfirmed" }),
    );
    expect(codes).toEqual([]);
    expect(byId.get("a")).toMatchObject({ conflictingIds: ["b"] });
    expect(byId.get("b")).toMatchObject({ conflictingIds: ["a"] });
  });

  it("cotas de outras faces não entram em conflito", () => {
    const { codes } = analyze(
      project,
      width(4000),
      buildDimension("length", "left:south", "left:north", 5000),
    );
    expect(codes).toEqual([]);
  });
});

describe("referências aceitas (FR-096, D-12)", () => {
  it.each([
    ["B, sala", adjacentRooms, "left:west", "left:shared", 3000],
    ["B, quarto", adjacentRooms, "right:shared", "left:east", 2500],
    ["C, lado maior", lShapedRoom, "left:south", "left:north", 4000],
    ["C, lado menor", lShapedRoom, "left:south", "left:inner-north", 2000],
    [
      "J, até a divisória",
      partitionedRoom,
      "left:west",
      "left:partition",
      2450,
    ],
    ["C, recuo", lShapedRoom, "left:west", "left:inner-east", 3000],
  ] as const)("Fixture %s", (_, { project }, from, to, expectedMm) => {
    for (const [one, other] of [
      [from, to],
      [to, from],
    ] as const) {
      const { codes, dimensions } = analyze(
        project,
        buildDimension("d", one, other, expectedMm),
      );
      expect(codes).toEqual([]);
      expect(dimensions).toMatchObject([
        { calculatedMm: expectedMm, divergenceMm: 0 },
      ]);
    }
  });

  it("faces paralelas dentro da tolerância: média das duas medidas", () => {
    // A parede norte sobe 2 mm em 4.150: 0,0005 rad. No meio dela, 1 mm a mais.
    const tilted = buildProject(
      "p",
      "Ambiente",
      [
        buildWall("south", [-75, -75], [4075, -75], 150),
        buildWall("east", [4075, -75], [4075, 5077], 150),
        buildWall("north", [4075, 5077], [-75, 5075], 150),
        buildWall("west", [-75, 5075], [-75, -75], 150),
      ],
      rectangularRoom.project.rooms,
    );
    const { codes, dimensions } = analyze(
      tilted,
      buildDimension("d", "left:south", "left:north", 5000),
    );
    expect(codes).toEqual([]);
    const [item] = dimensions;
    if (!item?.available) throw new Error("cota sem medida");
    expect(item.calculatedMm).toBeCloseTo(5001, 2);

    // Voltadas para o mesmo lado, a pequena inclinação não vira distância.
    const { issues } = analyze(
      tilted,
      buildDimension("d", "left:south", "right:north", 5000),
    );
    expect(issues).toMatchObject([
      {
        code: "dimension.ambiguous_reference",
        details: { reason: "not-facing" },
      },
    ]);
  });

  it("a média vale nas duas ordens, com faces de comprimentos diferentes", () => {
    // Fixture C com a parede norte subindo 3 mm em 3.150. No meio dela, y = 4.076,5, a 4.001,5 da face sul.
    // No meio da sul, x = 2.500, a face norte passa a 4.000 + 3 × 575 ÷ 3.150 = 4.000,55. Média: 4.001,02.
    const project: Project = {
      ...lShapedRoom.project,
      walls: lShapedRoom.project.walls.map((wall) =>
        wall.id === "north"
          ? buildWall("north", [3075, 4075], [-75, 4078], 150)
          : wall.id === "west"
            ? buildWall("west", [-75, 4078], [-75, -75], 150)
            : wall,
      ),
    };
    const measures = (
      [
        ["left:south", "left:north"],
        ["left:north", "left:south"],
      ] as const
    ).map(([from, to]) => {
      const [item] = analyze(
        project,
        buildDimension("d", from, to, 4000),
      ).dimensions;
      if (!item?.available) throw new Error("cota sem medida");
      return item.calculatedMm;
    });
    expect(measures[0]).toBeCloseTo(4001.02, 2);
    expect(measures[1]).toBe(measures[0]);
  });
});

describe("referências recusadas (EC-46)", () => {
  const { project } = rectangularRoom;

  it("parede inexistente: erro referencial, com o campo", () => {
    const { issues, dimensions } = analyze(
      project,
      buildDimension("d", "left:ghost", "left:east", 4000),
    );
    expect(issues).toMatchObject([
      {
        code: "reference.not_found",
        category: "referential",
        entity: "dimension",
        entityId: "d",
        field: "dimensions[0].from.wallId",
        details: { wallId: "ghost" },
      },
    ]);
    expect(dimensions).toMatchObject([
      { available: false, declaredMm: 4000, causes: issues },
    ]);
    expect(dimensions[0]).not.toHaveProperty("calculatedMm");
    expect(dimensions[0]).not.toHaveProperty("divergenceMm");
  });

  it.each([
    [
      "perpendiculares",
      rectangularRoom,
      "left:south",
      "left:east",
      "not-parallel",
    ],
    ["a mesma face", rectangularRoom, "left:west", "left:west", "not-facing"],
    [
      "os dois lados da parede",
      rectangularRoom,
      "left:west",
      "right:west",
      "not-facing",
    ],
    ["de costas", rectangularRoom, "right:west", "right:east", "not-facing"],
    ["uma de costas", rectangularRoom, "left:west", "right:east", "not-facing"],
    [
      "os dois lados da divisória",
      partitionedRoom,
      "left:partition",
      "right:partition",
      "not-facing",
    ],
    [
      "de ambientes diferentes",
      adjacentRooms,
      "left:west",
      "left:east",
      "no-shared-room",
    ],
    [
      "separadas por limite virtual",
      integratedRooms,
      "left:west",
      "left:east",
      "no-shared-room",
    ],
  ] as const)("%s: erro geométrico", (_, { project }, from, to, reason) => {
    const { issues, dimensions, rooms } = analyze(
      project,
      buildDimension("d", from, to, 4000),
    );
    expect(issues).toMatchObject([
      {
        code: "dimension.ambiguous_reference",
        category: "geometric",
        entityId: "d",
        details: { faces: [from, to], reason },
      },
    ]);
    expect(dimensions).toMatchObject([{ available: false, causes: issues }]);
    expect(rooms.every(({ available }) => available)).toBe(true);
  });

  it("um ambiente com erro em outro lugar não esconde o erro da cota", () => {
    const { project } = adjacentRooms;
    const { codes } = analyze(
      {
        ...project,
        rooms: [
          ...project.rooms,
          buildRoom("ghost", "Fantasma", { left: ["nowhere"] }),
        ],
      },
      width(5500),
    );
    expect(codes).toEqual([
      "reference.not_found",
      "dimension.ambiguous_reference",
    ]);
  });

  it("sem ambiente declarado, não há distância interna", () => {
    const { codes } = analyze({ ...project, rooms: [] }, width(4000));
    expect(codes).toEqual(["dimension.ambiguous_reference"]);
  });
});

describe("valor fora da faixa (EC-48)", () => {
  it.each([0, -4000, MAX_DIMENSION_VALUE_MM + 1])("%d mm", (valueMm) => {
    const { issues, dimensions } = analyze(
      rectangularRoom.project,
      width(valueMm),
      width(4000, { id: "ok" }),
    );
    // Não vira divergência nem conflito com a outra.
    expect(issues).toMatchObject([
      {
        code: "dimension.invalid_value",
        category: "semantic",
        entityId: "width",
        field: "dimensions[0].value",
        details: { valueMm, maximumMm: MAX_DIMENSION_VALUE_MM },
      },
    ]);
    expect(dimensions).toMatchObject([
      {
        declaredMm: valueMm,
        available: false,
        causes: issues,
        conflictingIds: [],
      },
      { available: true, conflictingIds: [] },
    ]);
  });
});

describe("geometria alterada (EC-47)", () => {
  it("a calculada e a divergência acompanham, e a declarada não", () => {
    const { project } = adjacentRooms;
    const dimensions = [
      buildDimension("larger", "left:west", "left:shared", 3000),
      buildDimension("smaller", "right:shared", "left:east", 2500),
    ];
    const { codes, byId } = analyze(
      moveWall(project, "shared", 40),
      ...dimensions,
    );
    expect(codes).toEqual(["dimension.divergent", "dimension.divergent"]);
    expect(byId.get("larger")).toMatchObject({
      declaredMm: 3000,
      calculatedMm: 3040,
      divergenceMm: -40,
      absoluteDivergenceMm: 40,
    });
    expect(byId.get("smaller")).toMatchObject({
      declaredMm: 2500,
      calculatedMm: 2460,
      divergenceMm: 40,
    });
  });
});

describe("distância que não pode ser calculada (FR-064, EC-58)", () => {
  const { project } = adjacentRooms;
  const larger = buildDimension("larger", "left:west", "left:shared", 3000);
  const smaller = buildDimension("smaller", "right:shared", "left:east", 2500);

  it("planta sem cálculo: traz as causas, sem erro novo", () => {
    const { codes, dimensions } = analyze(
      {
        ...project,
        walls: project.walls.map((wall) =>
          wall.id === "south"
            ? { ...wall, thickness: { ...wall.thickness, value: -5 } }
            : wall,
        ),
      },
      larger,
    );
    expect(codes).toEqual(["wall.invalid_thickness"]);
    expect(dimensions).toMatchObject([
      {
        declaredMm: 3000,
        available: false,
        causes: [{ code: "wall.invalid_thickness" }],
      },
    ]);
  });

  it("planta sem cálculo e sem ambientes: a cota também não gera erro", () => {
    const { codes } = analyze(
      {
        ...project,
        rooms: [],
        walls: [...project.walls, buildWall("dot", [0, 0], [1, 0], 100)],
      },
      larger,
    );
    expect(codes).toEqual(["wall.too_short"]);
  });

  it("parede em conflito: só as cotas do ambiente dela ficam sem medida", () => {
    const { codes, byId } = analyze(
      {
        ...project,
        walls: [
          ...project.walls,
          buildWall("invader", [20, 1000], [20, 3000], 100),
        ],
      },
      larger,
      smaller,
    );
    expect(codes).toEqual(["wall.body_overlap"]);
    expect(byId.get("larger")).toMatchObject({
      available: false,
      causes: [{ code: "wall.body_overlap" }],
    });
    expect(byId.get("smaller")).toMatchObject({ available: true });
  });

  it("ambiente com erro que cita as duas faces: também sem medida", () => {
    const { codes, dimensions } = analyze(
      {
        ...project,
        rooms: [
          buildRoom("larger", "Sala", {
            left: ["south", "shared", "north", "west", "east"],
          }),
        ],
      },
      larger,
    );
    expect(codes).toEqual(["room.boundary_mismatch"]);
    expect(dimensions).toMatchObject([
      { available: false, causes: [{ code: "room.boundary_mismatch" }] },
    ]);
  });

  it("ambiente com erro: a causa é a dele", () => {
    const { codes, dimensions } = analyze(
      {
        ...project,
        rooms: [
          buildRoom("larger", "Sala", { left: ["south", "west", "north"] }),
        ],
      },
      larger,
    );
    expect(codes).toEqual(["room.boundary_mismatch"]);
    expect(dimensions).toMatchObject([
      { available: false, causes: [{ code: "room.boundary_mismatch" }] },
    ]);
  });

  it("faces de ambiente com erro que nunca teriam uma distância ainda são erro da cota", () => {
    const { codes } = analyze(
      { ...project, rooms: [buildRoom("r", "Sala", { left: ["south"] })] },
      buildDimension("d", "left:south", "left:west", 1),
    );
    expect(codes).toEqual([
      "room.boundary_mismatch",
      "dimension.ambiguous_reference",
    ]);
  });

  it("altura inválida não afeta distâncias em planta", () => {
    const { codes, dimensions } = analyze(
      {
        ...project,
        walls: project.walls.map((wall) => ({
          ...wall,
          height: { ...wall.height, value: wall.id === "west" ? 0 : 2700 },
        })),
      },
      larger,
    );
    expect(codes).toEqual(["wall.invalid_height"]);
    expect(dimensions).toMatchObject([{ calculatedMm: 3000 }]);
  });
});

describe("limite e ordem (SEC-002, SEC-003, FR-120)", () => {
  const many = (count: number) =>
    Array.from({ length: count }, (_, index) =>
      width(4000, { id: `d${String(index)}` }),
    );

  it("aceita o máximo e para antes das comparações acima dele", () => {
    const { project } = rectangularRoom;
    expect(analyze(project, ...many(MAX_DIMENSIONS)).codes).toEqual([]);
    const { issues, dimensions, rooms } = analyze(
      project,
      ...many(MAX_DIMENSIONS + 1),
    );
    expect(issues).toMatchObject([
      {
        code: "limit.exceeded",
        entity: "project",
        field: "dimensions",
        details: { count: MAX_DIMENSIONS + 1, maximum: MAX_DIMENSIONS },
      },
    ]);
    expect(
      dimensions.every((item) => !item.available && item.causes.length === 1),
    ).toBe(true);
    expect(rooms).toMatchObject([{ available: true }]);
  });

  it("a ordem das cotas não muda nenhum resultado", () => {
    const dimensions = [
      width(4000, { id: "b" }),
      width(4030, { id: "a" }),
      width(3980, { id: "c", status: "unconfirmed" }),
    ];
    const one = analyze(rectangularRoom.project, ...dimensions);
    const other = analyze(rectangularRoom.project, ...dimensions.toReversed());
    expect(other.dimensions).toEqual(one.dimensions.toReversed());
    expect(other.codes).toEqual(one.codes);
    expect(other.issues[0]).toEqual(one.issues[0]);
  });
});
