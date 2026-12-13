import { describe, expect, it } from "vitest";
import { buildWall } from "../fixtures/build.ts";
import { rectangularRoom } from "../fixtures/rooms.ts";
import { MAX_WALLS } from "../limits.ts";
import type { Wall } from "../project/types.ts";
import { deriveWallGeometry } from "./contours.ts";
import { boundsOfWalls, checkWalls, referenceLengthMm } from "./walls.ts";

const base = buildWall("w1", [0, 0], [4000, 0], 150);
const withValue = (
  field: "thickness" | "height" | "baseElevation",
  value: number,
): Wall => ({ ...base, [field]: { ...base[field], value } });

const codesOf = (issues: readonly { code: string }[]) =>
  issues.map(({ code }) => code);

describe("comprimento de referência", () => {
  it("é derivado dos pontos, também na diagonal e com coordenadas negativas", () => {
    expect(referenceLengthMm(base)).toBe(4000);
    expect(referenceLengthMm(buildWall("d", [-3000, -4000], [0, 0], 90))).toBe(
      5000,
    );
  });
});

describe("validação de cada parede", () => {
  it.each([
    ["thickness", 10, 1000, "wall.invalid_thickness"],
    ["height", 100, 10_000, "wall.invalid_height"],
    ["baseElevation", 0, 10_000, "wall.invalid_base_elevation"],
  ] as const)("%s vai de %d a %d mm", (field, min, max, code) => {
    for (const value of [min, max])
      expect(checkWalls([withValue(field, value)])).toEqual([]);
    for (const value of [min - 0.001, max + 0.001]) {
      expect(checkWalls([withValue(field, value)])).toMatchObject([
        {
          code,
          category: "semantic",
          entity: "wall",
          entityId: "w1",
          field: `walls[0].${field}.value`,
          details: { valueMm: value, minimumMm: min, maximumMm: max },
        },
      ]);
    }
  });

  it("exige 10 mm de comprimento", () => {
    expect(checkWalls([buildWall("w", [0, 0], [10, 0], 150)])).toEqual([]);
    expect(checkWalls([buildWall("w", [0, 0], [9.9, 0], 150)])).toMatchObject([
      { code: "wall.too_short", details: { lengthMm: 9.9, minimumMm: 10 } },
    ]);
    expect(codesOf(checkWalls([buildWall("w", [5, 5], [5, 5], 150)]))).toEqual([
      "wall.too_short",
    ]);
  });

  it("informa todos os problemas independentes", () => {
    const wall = { ...withValue("thickness", 0), height: base.baseElevation };
    expect(codesOf(checkWalls([wall]))).toEqual([
      "wall.invalid_thickness",
      "wall.invalid_height",
    ]);
  });

  it("confere a quantidade antes de qualquer outra coisa (SEC-003)", () => {
    const many = (count: number) =>
      Array.from({ length: count }, (_, index) =>
        buildWall(`w${String(index)}`, [0, 0], [0, 0], 150),
      );
    expect(checkWalls(many(MAX_WALLS))).toHaveLength(MAX_WALLS);
    expect(checkWalls(many(MAX_WALLS + 1))).toMatchObject([
      { code: "limit.exceeded", details: { count: 201, maximum: 200 } },
    ]);
  });
});

describe("validação entre paredes", () => {
  const issuesOf = (...walls: Wall[]) => deriveWallGeometry(walls).issues;

  it("duplicada, no mesmo sentido ou no oposto", () => {
    for (const other of [
      buildWall("w2", [0, 0], [4000, 0], 90),
      buildWall("w2", [4000, 0], [0, 0], 150),
    ]) {
      expect(issuesOf(base, other)).toMatchObject([
        {
          code: "wall.duplicate",
          entityId: "w1",
          details: { wallIds: ["w1", "w2"] },
        },
      ]);
    }
  });

  it("sobreposta ao longo do eixo", () => {
    expect(
      issuesOf(base, buildWall("w2", [3000, 0], [6000, 0], 150)),
    ).toMatchObject([
      { code: "wall.overlap", details: { wallIds: ["w1", "w2"] } },
    ]);
  });

  it.each([
    [
      "paralelas próximas demais",
      buildWall("w2", [500, 100], [5000, 100], 150),
    ],
    [
      "paralelas e alinhadas nas pontas, sem nenhuma face que cruze outra",
      buildWall("w2", [0, 100], [4000, 100], 150),
    ],
    [
      "oblíquas, que se cruzam só pelos corpos",
      buildWall("w2", [1000, 200], [5000, 100], 150),
    ],
  ])("corpos que se invadem: %s", (_, other) => {
    expect(issuesOf(base, other)).toMatchObject([
      { code: "wall.body_overlap", details: { wallIds: ["w1", "w2"] } },
    ]);
  });

  it("paredes ligadas, mais próximas que a espessura: o espaço entre elas some", () => {
    // Nenhuma face cruza outra. Só o trecho entre as duas fica negativo: 100 − 150.
    expect(
      issuesOf(
        buildWall("south", [0, 0], [4000, 0], 150),
        buildWall("east", [4000, 0], [4000, 100], 150),
        buildWall("north", [4000, 100], [0, 100], 150),
        buildWall("west", [0, 100], [0, 0], 150),
      ),
    ).toMatchObject([
      { code: "wall.body_overlap", details: { wallIds: ["north", "south"] } },
    ]);
  });

  it("recuo menor que a espessura, do mesmo lado de outra parede", () => {
    expect(
      issuesOf(
        base,
        buildWall("a", [1000, 0], [1000, 2000], 100),
        buildWall("b", [1060, 0], [1060, 2000], 100),
      ),
    ).toMatchObject([
      { code: "wall.body_overlap", details: { wallIds: ["a", "b"] } },
    ]);
  });

  it("o mesmo recuo em lados opostos é válido", () => {
    expect(
      issuesOf(
        base,
        buildWall("a", [1000, 0], [1000, 2000], 100),
        buildWall("b", [1060, 0], [1060, -2000], 100),
      ),
    ).toEqual([]);
  });

  it("paredes encostadas, sem invasão, são válidas", () => {
    expect(issuesOf(base, buildWall("w2", [0, 150], [4000, 150], 150))).toEqual(
      [],
    );
  });

  it("uma parede isolada é válida (EC-15)", () => {
    expect(
      issuesOf(base, buildWall("w2", [0, 5000], [100, 5000], 100)),
    ).toEqual([]);
  });
});

describe("limites espaciais (FR-044)", () => {
  it("envolvem as paredes por fora, com as alturas (EC-16)", () => {
    const { walls } = rectangularRoom.project;
    const [first, ...rest] = walls;
    if (!first) throw new Error("fixture sem paredes");
    const taller = {
      ...first,
      height: { ...first.height, value: 3000 },
      baseElevation: { ...first.baseElevation, value: 100 },
    };
    const { contours } = deriveWallGeometry(walls);
    expect(boundsOfWalls([taller, ...rest], contours)).toEqual({
      min: { x: -150, y: -150 },
      max: { x: 4150, y: 5150 },
      minElevationMm: 0,
      maxElevationMm: 3100,
    });
  });

  it("não existem sem paredes", () => {
    expect(boundsOfWalls([], [])).toBeNull();
  });
});
