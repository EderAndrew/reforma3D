import { describe, expect, it } from "vitest";
import { analyzeProject } from "@repo/geometry/analysis";
import { areEquivalent } from "@repo/geometry/equivalence";
import { dimensionedRoom } from "@repo/geometry/fixtures/dimensions";
import {
  integratedRooms,
  partitionedRoom,
} from "@repo/geometry/fixtures/integrated";
import { doorAndWindow, passage } from "@repo/geometry/fixtures/openings";
import { unfinishedHouse } from "@repo/geometry/fixtures/draft";
import { invalidCases } from "@repo/geometry/fixtures/invalid";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import {
  adjacentRooms,
  diagonalRoom,
  lShapedRoom,
  rectangularRoom,
} from "@repo/geometry/fixtures/rooms";
import type {
  Issue,
  IssueCategory,
  IssueCode,
  IssueEntity,
  IssueList,
  Result,
} from "@repo/geometry/issues";
import type {
  Dimension,
  Draft,
  Measurement,
  Opening,
  Project,
  Room,
  VirtualBoundary,
  Wall,
  WallFace,
  WallSide,
} from "@repo/geometry/project";
import { reverseWall } from "@repo/geometry/reverse-wall";
import {
  deserializeDraft,
  deserializeProject,
  serializeDraft,
  serializeProject,
} from "@repo/geometry/serialization";
import type {
  Bounds,
  Orientation,
  Point,
  PointLocation,
  Polygon,
  Segment,
  SegmentRelation,
  Vector,
} from "@repo/geometry/shapes";
import {
  type ProjectResult,
  validateDraft,
  validateProject,
} from "@repo/geometry/validation";

/**
 * O que os outros módulos podem usar (FR-131, FR-152). Este arquivo só importa `@repo/geometry/*`, como um
 * consumidor. Contrato: specs/002-geometry-core/contracts/public-api.md.
 */

/**
 * Todos os símbolos que existem em execução, por subcaminho. `/shapes` e `/project` só têm tipos. As constantes de
 * `/limits` são conferidas uma a uma em limits.test.ts.
 */
const SUBPATHS: Readonly<Record<string, readonly string[]>> = {
  units: ["toMillimeters", "fromMillimeters", "toSquareMeters"],
  shapes: [],
  primitives: [
    "distance",
    "midpoint",
    "direction",
    "normalize",
    "angleBetween",
    "projectPointOnSegment",
    "areCollinear",
    "polygonArea",
    "polygonPerimeter",
    "polygonOrientation",
    "validatePolygon",
    "boundsOf",
    "innermostPoint",
  ],
  relations: ["classifySegments", "classifyPointInPolygon"],
  issues: ["ISSUE_CODES", "createIssue", "collectIssues", "failure"],
  project: [],
  "reverse-wall": ["reverseWall"],
  analysis: ["analyzeProject"],
  "move-wall": ["wallMoveOf", "moveWall"],
  "opening-links": ["changedOpeningLinks"],
  clearances: ["clearancesOf"],
  "pending-positions": ["pendingPositionsOf"],
  "opening-position": ["openingGapOf", "offsetForGap"],
  validation: ["validateProject", "validateDraft"],
  serialization: [
    "serializeProject",
    "deserializeProject",
    "serializeDraft",
    "deserializeDraft",
  ],
  equivalence: ["areEquivalent"],
  "fixtures/rooms": [
    "rectangularRoom",
    "adjacentRooms",
    "lShapedRoom",
    "diagonalRoom",
  ],
  "fixtures/integrated": ["integratedRooms", "partitionedRoom"],
  "fixtures/openings": ["doorAndWindow", "passage"],
  "fixtures/dimensions": ["dimensionedRoom"],
  "fixtures/draft": ["unfinishedHouse"],
  "fixtures/reference-house": ["referenceHouse"],
  "fixtures/invalid": ["invalidCases"],
};

/** O nome fica em uma variável para só ser resolvido na execução. */
const load = (specifier: string): Promise<Record<string, unknown>> =>
  import(specifier) as Promise<Record<string, unknown>>;

describe("subcaminhos", () => {
  it.each(Object.entries(SUBPATHS))(
    "/%s traz os símbolos do contrato, e nenhum outro",
    async (subpath, symbols) => {
      const loaded = await load(`@repo/geometry/${subpath}`);
      expect(Object.keys(loaded).sort()).toEqual([...symbols].sort());
    },
  );

  it.each([
    "@repo/geometry",
    "@repo/geometry/fixtures/build",
    "@repo/geometry/geometry/rooms",
    "@repo/geometry/measurement/check",
    "@repo/geometry/math/planar",
    "@repo/geometry/project/schema",
    "@repo/geometry/src/limits.ts",
    "@repo/geometry/package.json",
  ])("%s não pode ser importado", async (specifier) => {
    await expect(load(specifier)).rejects.toThrow(/export/i);
  });

  it("os tipos do contrato existem", () => {
    // Falha em `check-types` se um deles sair da interface pública.
    type Contract = [
      ...[Point, Vector, Segment, Polygon, Bounds, Orientation],
      ...[SegmentRelation, PointLocation],
      ...[Result<unknown>, Issue, IssueCode, IssueCategory, IssueEntity],
      ...[IssueList, ProjectResult],
      ...[Project, Draft, Wall, Room, Opening, VirtualBoundary, Dimension],
      ...[Measurement, WallFace, WallSide],
    ];
    expect<Contract["length"]>(25).toBe(25);
  });
});

describe("fixtures válidas em conjunto (SC-002, SC-003, SC-008)", () => {
  const areasOf = (
    rooms: Readonly<Record<string, { areaMm2: number; perimeterMm: number }>>,
  ) =>
    Object.fromEntries(
      Object.entries(rooms).map(([id, { areaMm2, perimeterMm }]) => [
        id,
        [expect.closeTo(areaMm2, 2), expect.closeTo(perimeterMm, 2)] as unknown,
      ]),
    );
  /** E, I e K usam o ambiente de 4,00 × 5,00 m da A. */
  const single = rectangularRoom.expected;

  it.each([
    ["A", rectangularRoom.project, rectangularRoom.expected],
    ["B", adjacentRooms.project, adjacentRooms.expected],
    ["C", lShapedRoom.project, lShapedRoom.expected],
    ["D", diagonalRoom.project, diagonalRoom.expected],
    ["E", doorAndWindow.project, single],
    ["F", referenceHouse.project, referenceHouse.expected.rooms],
    ["H", integratedRooms.project, integratedRooms.expected],
    ["I", dimensionedRoom.project, single],
    ["J", partitionedRoom.project, partitionedRoom.expected],
    ["K", passage.project, single],
  ])("%s: aceita, medida certa e ida e volta", (_, project, expected) => {
    expect(validateProject(project).ok).toBe(true);
    const analysis = analyzeProject(project);
    expect(
      Object.fromEntries(
        analysis.rooms.map((room) => [
          room.id,
          room.available ? [room.usableAreaMm2, room.perimeterMm] : null,
        ]),
      ),
    ).toEqual(areasOf(expected));

    const text = serializeProject(project);
    const read = deserializeProject(text.ok ? text.value : "");
    if (!read.ok) throw new Error("O projeto gravado não foi lido.");
    expect(areEquivalent(read.value, project)).toBe(true);
    expect(analyzeProject(read.value)).toEqual(analysis);
  });
});

/** Valores feitos à mão a partir das tabelas de contracts/fixtures.md. */
describe("dados de que a SPEC-003 precisa, na casa de referência", () => {
  const { project } = referenceHouse;
  const analysis = analyzeProject(project);
  const near = (x: number, y: number): unknown => ({
    x: expect.closeTo(x, 2) as unknown,
    y: expect.closeTo(y, 2) as unknown,
  });

  it("polígono do piso de cada ambiente, pelas faces internas", () => {
    const cornersOf = (id: string) => {
      const room = analysis.rooms.find((item) => item.id === id);
      return room?.available ? room.polygon : [];
    };
    const expectCorners = (id: string, corners: readonly unknown[]) => {
      expect(cornersOf(id)).toHaveLength(corners.length);
      expect(cornersOf(id)).toEqual(expect.arrayContaining([...corners]));
    };
    expectCorners("bathroom", [
      near(8000, 3600),
      near(10_000, 3600),
      near(10_000, 6100),
      near(8000, 6100),
    ]);
    // A divisória recorta a sala de 1.500 a 1.600 mm, até 1.200 mm.
    expectCorners("living", [
      near(0, 0),
      near(1500, 0),
      near(1500, 1200),
      near(1600, 1200),
      near(1600, 0),
      near(5900, 0),
      near(5900, 3800),
      near(0, 3800),
    ]);
  });

  it("trechos de face com início, fim, lado, ambiente e altura", () => {
    const stretches = analysis.surfaces.filter(
      ({ wallId, side }) => wallId === "middle" && side === "right",
    );
    expect(stretches).toHaveLength(2);
    for (const [roomId, ends] of [
      ["bedroom", [near(6000, 0), near(6000, 3500)]],
      ["laundry", [near(6000, 3600), near(6000, 6100)]],
    ] as const) {
      const stretch = stretches.find(
        ({ space }) => space.kind === "room" && space.roomId === roomId,
      );
      expect([stretch?.start, stretch?.end]).toEqual(
        expect.arrayContaining([...ends]),
      );
    }
    for (const { wallId } of analysis.surfaces)
      expect(project.walls.find(({ id }) => id === wallId)?.height.value).toBe(
        2700,
      );
  });

  it("posição de cada abertura: parede, distância do início, tamanho e elevação", () => {
    expect(
      analysis.openings.find(({ id }) => id === "bath-window"),
    ).toMatchObject({
      type: "window",
      wallId: "east",
      offsetMm: 4575,
      widthMm: 600,
      heightMm: 600,
      elevationMm: 1500,
    });
  });

  it("limites para enquadrar a casa, pelas faces de fora", () => {
    expect(analysis.bounds).toEqual({
      min: near(-150, -150),
      max: near(10_150, 6250),
      minElevationMm: 0,
      maxElevationMm: 2700,
    });
  });

  it("dá para saber o espaço dos dois lados de cada abertura", () => {
    const spacesOf = (id: string) => {
      const opening = analysis.openings.find((item) => item.id === id);
      if (!opening?.available) return [];
      return opening.deductions
        .map(({ surface: { space } }) =>
          space.kind === "room" ? space.roomId : space.kind,
        )
        .sort();
    };
    expect(spacesOf("front-door")).toEqual(["exterior", "living"]);
    expect(spacesOf("bath-door")).toEqual(["bathroom", "bedroom"]);
    expect(spacesOf("laundry-passage")).toEqual(["kitchen", "laundry"]);
  });

  it("a saída da análise é só dados, pronta para outro módulo", () => {
    expect(structuredClone(analysis)).toEqual(analysis);
  });
});

describe("a entrada nunca é alterada, e repetir dá o mesmo resultado (FR-120, FR-121)", () => {
  /** Em um módulo, alterar um objeto congelado lança exceção. */
  const frozen = <Value>(value: Value): Value => {
    if (typeof value === "object" && value !== null) {
      Object.values(value).forEach(frozen);
      Object.freeze(value);
    }
    return value;
  };
  const expectPure = (operations: readonly (() => unknown)[]) => {
    for (const run of operations) expect(run()).toEqual(run());
  };

  it("com a casa de referência", () => {
    const project = frozen(structuredClone(referenceHouse.project));
    expectPure([
      () => analyzeProject(project),
      () => validateProject(project),
      () => serializeProject(project),
      () => reverseWall(project, "middle"),
      () => areEquivalent(project, project),
    ]);
  });

  it("com um rascunho com erros", () => {
    const draft = frozen(structuredClone(unfinishedHouse.draft));
    expectPure([
      () => analyzeProject(draft),
      () => validateDraft(draft),
      () => validateProject(draft),
      () => serializeDraft(draft),
      () => areEquivalent(draft, draft),
    ]);
    const text = serializeDraft(draft);
    expectPure([() => deserializeDraft(text.ok ? text.value : "")]);
  });

  it("com os projetos inválidos", () => {
    for (const item of invalidCases)
      if (item.kind === "project") {
        const input = frozen(structuredClone(item.input));
        expectPure([() => validateProject(input)]);
      }
  });
});
