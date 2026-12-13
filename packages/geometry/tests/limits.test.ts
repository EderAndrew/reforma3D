import { describe, expect, it } from "vitest";
import { analyzeProject } from "@repo/geometry/analysis";
import type { Issue } from "@repo/geometry/issues";
import * as limits from "@repo/geometry/limits";
import { distance, validatePolygon } from "@repo/geometry/primitives";
import type {
  Dimension,
  Opening,
  Project,
  Room,
  VirtualBoundary,
  Wall,
  WallSide,
} from "@repo/geometry/project";
import { deserializeProject } from "@repo/geometry/serialization";
import { validateDraft, validateProject } from "@repo/geometry/validation";

/**
 * Cada limite, no valor máximo (ou mínimo) e logo além dele, pela interface pública (SEC-002, SC-009). Os
 * valores são escritos à mão a partir de data-model.md, e não lidos das constantes.
 */

const range = (length: number) => Array.from({ length }, (_, index) => index);
const measured = <Value>(value: Value) =>
  ({ value, source: "user", status: "confirmed" }) as const;

type XY = readonly [x: number, y: number];
const wall = (
  id: string,
  [x1, y1]: XY,
  [x2, y2]: XY,
  sizes: { thickness?: number; height?: number; base?: number } = {},
): Wall => ({
  id,
  start: measured({ x: x1, y: y1 }),
  end: measured({ x: x2, y: y2 }),
  thickness: measured(sizes.thickness ?? 100),
  height: measured(sizes.height ?? 2700),
  baseElevation: measured(sizes.base ?? 0),
});
const room = (
  id: string,
  faces: Partial<Record<WallSide, readonly string[]>>,
): Room => ({
  id,
  name: "Ambiente",
  walls: (["left", "right"] as const).flatMap((side) =>
    (faces[side] ?? []).map((wallId) => ({ wallId, side })),
  ),
});
const project = (
  parts: Partial<Omit<Project, "schemaVersion" | "kind" | "unit">>,
): Project => ({
  schemaVersion: 1,
  kind: "project",
  id: "limits",
  name: "Limites",
  unit: "mm",
  walls: [],
  rooms: [],
  openings: [],
  virtualBoundaries: [],
  dimensions: [],
  ...parts,
});
const asDraft = (document: Project) => ({ ...document, kind: "draft" });

/** Paredes soltas e paralelas, sem nenhum ambiente. */
const loose = (
  count: number,
  sizes?: Parameters<typeof wall>[3],
  lengthMm = 1000,
) =>
  range(count).map((index) =>
    wall(`w${String(index)}`, [0, index * 400], [lengthMm, index * 400], sizes),
  );

/** Contorno de 4,00 m de altura, no sentido anti-horário: o lado de dentro é sempre `left`. */
const outline = (widthMm: number) => [
  wall("south", [0, 0], [widthMm, 0]),
  wall("east", [widthMm, 0], [widthMm, 4000]),
  wall("north", [widthMm, 4000], [0, 4000]),
  wall("west", [0, 4000], [0, 0]),
];

/** Ambientes válidos em fila, separados por paredes compartilhadas. */
function rowOfRooms(count: number): Project {
  const inner = range(count - 1).map((index) => {
    const x = (index + 1) * 1500;
    return wall(`v${String(index + 1)}`, [x, 0], [x, 4000]);
  });
  return project({
    walls: [...outline(count * 1500), ...inner],
    rooms: range(count).map((index) => {
      const [first, last] = [index === 0, index === count - 1];
      return room(`r${String(index)}`, {
        left: [
          "south",
          "north",
          first ? "west" : "",
          last ? "east" : `v${String(index + 1)}`,
        ].filter(Boolean),
        right: first ? [] : [`v${String(index)}`],
      });
    }),
  });
}

/** Dois ambientes separados por limites virtuais alternados com trechos de parede, em uma linha. */
function splitByBoundaries(count: number): Project {
  const pieces = range(count - 1).map((index) =>
    wall(
      `p${String(index)}`,
      [index * 1500 + 1000, 2000],
      [(index + 1) * 1500, 2000],
    ),
  );
  const ids = pieces.map(({ id }) => id);
  return project({
    walls: [...outline((count - 1) * 1500 + 1000), ...pieces],
    rooms: [
      room("up", { left: ["north", "east", "west", ...ids] }),
      room("down", { left: ["south", "east", "west"], right: ids }),
    ],
    virtualBoundaries: range(count).map((index): VirtualBoundary => ({
      id: `b${String(index)}`,
      start: measured({ x: index * 1500, y: 2000 }),
      end: measured({ x: index * 1500 + 1000, y: 2000 }),
      roomIds: ["up", "down"],
    })),
  });
}

const opening = (index: number, sizes: Partial<Opening> = {}): Opening => ({
  id: `o${String(index)}`,
  type: "passage",
  wallId: "long",
  offset: measured(index * 900 + 100),
  width: measured(800),
  height: measured(2100),
  elevation: measured(0),
  ...sizes,
});
/** Uma parede de 200 m, de uma ponta à outra do espaço aceito. */
const longWall = (openings: readonly Opening[]) =>
  project({ walls: [wall("long", [-100_000, 0], [100_000, 0])], openings });

/** Cotas da largura interna de um ambiente de 4,00 m entre eixos. Elas podem divergir. */
const dimensioned = (count: number, value = 3900) =>
  project({
    walls: outline(4000),
    rooms: [room("only", { left: ["south", "east", "north", "west"] })],
    dimensions: range(count).map((index): Dimension => ({
      id: `d${String(index)}`,
      from: { wallId: "west", side: "left" },
      to: { wallId: "east", side: "left" },
      value,
      source: "user",
      status: "confirmed",
    })),
  });

/** Uma grade de 25 × 40 paredes tem 1.000 cruzamentos. Um canto longe dela acrescenta um. */
const grid = (extra: readonly Wall[] = []) =>
  project({
    walls: [
      ...range(25).map((y) =>
        wall(`h${String(y)}`, [-500, y * 1000], [39_500, y * 1000]),
      ),
      ...range(40).map((x) =>
        wall(`v${String(x)}`, [x * 1000, -500], [x * 1000, 24_500]),
      ),
      ...extra,
    ],
  });

const boundaryOfLength = (lengthMm: number) => {
  // Fecha a passagem entre duas pontas de parede, no meio de um ambiente de 4,00 m.
  const [from, to] = [2000, 2000 + lengthMm];
  return project({
    walls: [
      ...outline(4000),
      wall("a", [0, 2000], [from, 2000], { thickness: 10 }),
      wall("b", [to, 2000], [4000, 2000], { thickness: 10 }),
    ],
    rooms: [
      room("up", { left: ["north", "east", "west", "a", "b"] }),
      room("down", { left: ["south", "east", "west"], right: ["a", "b"] }),
    ],
    virtualBoundaries: [
      {
        id: "gap",
        start: measured({ x: from, y: 2000 }),
        end: measured({ x: to, y: 2000 }),
        roomIds: ["up", "down"],
      },
    ],
  });
};

interface Case {
  readonly accepted: readonly Project[];
  readonly rejected: readonly Project[];
  readonly error: Partial<Issue>;
}
const single = (sizes: Parameters<typeof wall>[3], lengthMm?: number) =>
  project({ walls: loose(1, sizes, lengthMm) });

/** Limites de segurança: valem também para rascunhos. */
const STRUCTURAL: Readonly<Record<string, Case>> = {
  MAX_COORDINATE_MM: {
    accepted: [
      project({ walls: [wall("w", [-100_000, 0], [100_000, 0])] }),
      project({ walls: [wall("w", [0, -100_000], [0, 100_000])] }),
    ],
    rejected: [
      project({ walls: [wall("w", [-100_000.001, 0], [0, 0])] }),
      project({ walls: [wall("w", [0, 0], [100_000.001, 0])] }),
      project({ walls: [wall("w", [0, -100_000.001], [0, 0])] }),
      project({ walls: [wall("w", [0, 0], [0, 100_000.001])] }),
    ],
    error: { code: "limit.exceeded", entity: "wall", entityId: "w" },
  },
  MAX_WALLS: {
    accepted: [project({ walls: loose(200) })],
    rejected: [project({ walls: loose(201) })],
    error: {
      code: "limit.exceeded",
      field: "walls",
      details: { count: 201, maximum: 200 },
    },
  },
  MAX_ROOMS: {
    accepted: [rowOfRooms(50)],
    rejected: [rowOfRooms(51)],
    error: {
      code: "limit.exceeded",
      field: "rooms",
      details: { count: 51, maximum: 50 },
    },
  },
  MAX_OPENINGS: {
    accepted: [longWall(range(200).map((index) => opening(index)))],
    rejected: [longWall(range(201).map((index) => opening(index)))],
    error: {
      code: "limit.exceeded",
      field: "openings",
      details: { count: 201, maximum: 200 },
    },
  },
  MAX_VIRTUAL_BOUNDARIES: {
    accepted: [splitByBoundaries(50)],
    rejected: [splitByBoundaries(51)],
    error: {
      code: "limit.exceeded",
      field: "virtualBoundaries",
      details: { count: 51, maximum: 50 },
    },
  },
  MAX_DIMENSIONS: {
    accepted: [dimensioned(300)],
    rejected: [dimensioned(301)],
    error: {
      code: "limit.exceeded",
      field: "dimensions",
      details: { count: 301, maximum: 300 },
    },
  },
  MAX_ID_LENGTH: {
    accepted: [project({ id: "i".repeat(64) }), project({ id: "i" })],
    rejected: [project({ id: "i".repeat(65) })],
    error: { code: "limit.exceeded", entity: "project", field: "id" },
  },
  MAX_NAME_LENGTH: {
    accepted: [project({ name: "n".repeat(100) }), project({ name: "n" })],
    rejected: [project({ name: "n".repeat(101) })],
    error: { code: "limit.exceeded", entity: "project", field: "name" },
  },
};

/** Faixas das medidas: no rascunho, o valor é preservado e o erro aparece na análise. */
const SEMANTIC: Readonly<Record<string, Case>> = {
  MIN_WALL_LENGTH_MM: {
    accepted: [single({ thickness: 10 }, 10)],
    rejected: [single({ thickness: 10 }, 9.999)],
    error: { code: "wall.too_short", entityId: "w0" },
  },
  MIN_WALL_THICKNESS_MM: {
    accepted: [single({ thickness: 10 })],
    rejected: [single({ thickness: 9.999 })],
    error: { code: "wall.invalid_thickness", entityId: "w0" },
  },
  MAX_WALL_THICKNESS_MM: {
    accepted: [single({ thickness: 1000 })],
    rejected: [single({ thickness: 1000.001 })],
    error: { code: "wall.invalid_thickness", entityId: "w0" },
  },
  MIN_WALL_HEIGHT_MM: {
    accepted: [single({ height: 100 })],
    rejected: [single({ height: 99.999 })],
    error: { code: "wall.invalid_height", entityId: "w0" },
  },
  MAX_WALL_HEIGHT_MM: {
    accepted: [single({ height: 10_000 })],
    rejected: [single({ height: 10_000.001 })],
    error: { code: "wall.invalid_height", entityId: "w0" },
  },
  MAX_BASE_ELEVATION_MM: {
    accepted: [single({ base: 10_000 }), single({ base: 0 })],
    rejected: [single({ base: 10_000.001 }), single({ base: -0.001 })],
    error: { code: "wall.invalid_base_elevation", entityId: "w0" },
  },
  MIN_VIRTUAL_BOUNDARY_LENGTH_MM: {
    accepted: [boundaryOfLength(10)],
    rejected: [boundaryOfLength(9.999)],
    error: { code: "virtual_boundary.zero_length", entityId: "gap" },
  },
  MAX_OPENING_SIZE_MM: {
    accepted: [longWall([opening(0, { width: measured(20_000) })])],
    rejected: [longWall([opening(0, { width: measured(20_000.001) })])],
    error: { code: "opening.invalid_size", entityId: "o0" },
  },
  MAX_DIMENSION_VALUE_MM: {
    // A cota diverge da planta, o que não invalida o projeto (FR-098).
    accepted: [dimensioned(1, 300_000)],
    rejected: [dimensioned(1, 300_000.001)],
    error: { code: "dimension.invalid_value", entityId: "d0" },
  },
};

describe("limites do projeto: o valor máximo é aceito, e o seguinte, recusado", () => {
  it.each(Object.entries({ ...STRUCTURAL, ...SEMANTIC }))(
    "%s",
    (_, { accepted, rejected, error }) => {
      for (const document of accepted) {
        expect(validateProject(document)).toMatchObject({ ok: true });
        expect(deserializeProject(JSON.stringify(document)).ok).toBe(true);
      }
      for (const document of rejected) {
        // Um só erro: passar do limite não provoca outros.
        const expected = {
          ok: false,
          outcome: "invalid",
          issues: [error],
          truncated: false,
        };
        expect(validateProject(document)).toMatchObject(expected);
        expect(deserializeProject(JSON.stringify(document))).toMatchObject(
          expected,
        );
      }
    },
  );

  it.each(Object.entries(STRUCTURAL))(
    "%s vale também para rascunhos",
    (_, { accepted, rejected, error }) => {
      for (const document of accepted)
        expect(validateDraft(asDraft(document)).ok).toBe(true);
      for (const document of rejected)
        expect(validateDraft(asDraft(document))).toMatchObject({
          ok: false,
          issues: [error],
        });
    },
  );

  it.each(Object.entries(SEMANTIC))(
    "%s: o rascunho preserva o valor, e a análise informa",
    (_, { rejected, error }) => {
      for (const document of rejected) {
        const draft = validateDraft(asDraft(document));
        if (!draft.ok) throw new Error("O rascunho deveria ser aceito.");
        expect(draft.value).toEqual(asDraft(document));
        expect(analyzeProject(draft.value).issues).toMatchObject([error]);
      }
    },
  );
});

describe("limites da geometria", () => {
  it("MAX_JUNCTIONS: 1.000 junções são calculadas, e a seguinte para a busca", () => {
    expect(validateProject(grid()).ok).toBe(true);

    const corner = [
      wall("a", [60_000, 0], [62_000, 0]),
      wall("b", [60_000, 0], [60_000, 2000]),
    ];
    const error = { code: "limit.exceeded", details: { maximum: 1000 } };
    expect(validateProject(grid(corner))).toMatchObject({
      outcome: "invalid",
      issues: [error],
    });
    // O rascunho é salvo, mas nada tem medida.
    expect(validateDraft(asDraft(grid(corner))).ok).toBe(true);
    const { issues, surfaces, bounds } = analyzeProject(grid(corner));
    expect(issues).toMatchObject([error]);
    expect(surfaces).toEqual([]);
    expect(bounds).toBeNull();
  });

  it("MAX_POLYGON_VERTICES: um polígono de 1.000 vértices é aceito, e um de 1.001, não", () => {
    const ring = (count: number) =>
      range(count).map((index) => {
        const angle = (2 * Math.PI * index) / count;
        return { x: 5000 * Math.cos(angle), y: 5000 * Math.sin(angle) };
      });
    expect(validatePolygon(ring(1000)).ok).toBe(true);
    expect(validatePolygon(ring(1001))).toMatchObject({
      ok: false,
      issues: [
        { code: "limit.exceeded", details: { count: 1001, maximum: 1000 } },
      ],
    });
  });

  it("MAX_POLYGON_VERTICES vale também no contorno de um ambiente", () => {
    // Um pente: 4 cantos, 2 na junção e 2 na ponta do poste, e 8 por barra que o cruza.
    const comb = (barCount: number) => {
      const bars = range(barCount).map((index) =>
        wall(
          `bar${String(index)}`,
          [1500, 500 + index * 25],
          [2500, 500 + index * 25],
          { thickness: 10 },
        ),
      );
      const inside = ["post", ...bars.map(({ id }) => id)];
      return project({
        walls: [
          ...outline(4000),
          wall("post", [2000, 0], [2000, 3800], { thickness: 10 }),
          ...bars,
        ],
        rooms: [
          room("comb", {
            left: ["south", "east", "north", "west", ...inside],
            right: inside,
          }),
        ],
      });
    };
    expect(validateProject(comb(124)).ok).toBe(true);
    const measured = analyzeProject(comb(124)).rooms[0];
    expect(measured?.available && measured.polygon.length).toBe(1000);
    expect(validateProject(comb(125))).toMatchObject({
      ok: false,
      issues: [
        {
          code: "limit.exceeded",
          entity: "room",
          entityId: "comb",
          details: { count: 1008, maximum: 1000 },
        },
      ],
    });
  });

  it("MAX_COORDINATE_MM vale também nas primitivas", () => {
    const origin = { x: 0, y: 0 };
    expect(distance(origin, { x: 100_000, y: -100_000 }).ok).toBe(true);
    expect(distance(origin, { x: 0, y: -100_000.001 })).toMatchObject({
      ok: false,
      issues: [{ code: "limit.exceeded" }],
    });
  });
});

describe("limites dos dados externos", () => {
  /** Rascunho sem paredes, com a quantidade pedida de ambientes e de faces citadas. */
  const references = (roomCount: number, faceCount: number) => {
    const perRoom = Math.ceil(faceCount / roomCount);
    return asDraft(
      project({
        rooms: range(roomCount).map((index) => ({
          id: `r${String(index)}`,
          name: "Ambiente",
          walls: range(
            Math.min(perRoom, Math.max(0, faceCount - index * perRoom)),
          ).map((face) => ({ wallId: `w${String(face)}`, side: "left" })),
        })),
      }),
    );
  };

  it("MAX_FACES_PER_ROOM: 400 faces são aceitas, e 401, não", () => {
    expect(validateDraft(references(1, 400)).ok).toBe(true);
    expect(validateDraft(references(1, 401))).toMatchObject({
      ok: false,
      issues: [
        {
          code: "limit.exceeded",
          entity: "room",
          entityId: "r0",
          field: "rooms[0].walls",
          details: { count: 401, maximum: 400 },
        },
      ],
    });
  });

  it("MAX_VALUES: 50.000 valores são aceitos, e um a mais, não", () => {
    // 1 documento + 10 campos, 4 por ambiente (ele, id, nome e lista) e 3 por face (ela, parede e lado).
    expect(11 + 4 * 48 + 3 * 16_599).toBe(50_000);
    expect(validateDraft(references(48, 16_599)).ok).toBe(true);
    expect(11 + 4 * 49 + 3 * 16_598).toBe(50_001);
    expect(validateDraft(references(49, 16_598))).toMatchObject({
      ok: false,
      issues: [{ code: "limit.exceeded", details: { maximum: 50_000 } }],
    });
  });

  it("MAX_DEPTH: 10 níveis chegam ao schema, e 11, não", () => {
    /** `levels` conta o próprio projeto. */
    const nested = (levels: number) => {
      let extra: unknown = [];
      for (let level = 2; level < levels; level += 1) extra = [extra];
      return { ...project({}), extra };
    };
    // O formato nunca chega a 10 níveis: quem recusa é o schema, pelo campo a mais.
    expect(validateProject(nested(10))).toMatchObject({
      issues: [{ code: "schema.unexpected_field", field: "extra" }],
    });
    expect(validateProject(nested(11))).toMatchObject({
      issues: [{ code: "limit.exceeded", details: { maximum: 10 } }],
    });
  });

  it("MAX_JSON_LENGTH: 1.048.576 caracteres são lidos, e um a mais, não", () => {
    const text = JSON.stringify(project({}));
    expect(deserializeProject(text.padEnd(1_048_576)).ok).toBe(true);
    expect(deserializeProject(text.padEnd(1_048_577))).toMatchObject({
      ok: false,
      outcome: "invalid",
      issues: [
        {
          code: "limit.exceeded",
          details: { length: 1_048_577, maximum: 1_048_576 },
        },
      ],
    });
  });
});

describe("limites dos erros", () => {
  it("MAX_ISSUES: 100 erros cabem, e o seguinte deixa a lista truncada", () => {
    const thin = (count: number) =>
      validateProject(project({ walls: loose(count, { thickness: 5 }) }));
    const [full, cut] = [thin(100), thin(101)];
    if (full.ok || cut.ok) throw new Error("Os dois deveriam ser recusados.");
    expect([full.issues.length, full.truncated]).toEqual([100, false]);
    expect([cut.issues.length, cut.truncated]).toEqual([100, true]);
  });

  it("MAX_ISSUE_TEXT_LENGTH: um texto da entrada aparece com até 64 caracteres", () => {
    const fieldOf = (length: number) => {
      const result = validateProject({
        ...project({}),
        ["f".repeat(length)]: 1,
      });
      return result.ok ? null : result.issues[0]?.field;
    };
    expect(fieldOf(64)).toBe("f".repeat(64));
    expect(fieldOf(65)).toBe("f".repeat(64));
  });
});

it("nenhum limite ficou sem teste aqui", () => {
  const elsewhere = [
    // Regras da geometria, e não limites de entrada: junctions.test.ts, relations.test.ts e rooms-invalid.test.ts.
    "MIN_JUNCTION_ANGLE_RAD",
    "MAX_CORNER_DISTANCE_RATIO",
    "MIN_SHARED_STRETCH_MM",
    "MIN_ROOM_AREA_MM2",
  ];
  const here = [
    ...Object.keys(STRUCTURAL),
    ...Object.keys(SEMANTIC),
    "MAX_JUNCTIONS",
    "MAX_POLYGON_VERTICES",
    "MAX_FACES_PER_ROOM",
    "MAX_VALUES",
    "MAX_DEPTH",
    "MAX_JSON_LENGTH",
    "MAX_ISSUES",
    "MAX_ISSUE_TEXT_LENGTH",
  ];
  expect([...here, ...elsewhere].sort()).toEqual(
    Object.keys(limits)
      .filter((name) => /^(?:MIN|MAX)_/.test(name))
      .sort(),
  );
});
