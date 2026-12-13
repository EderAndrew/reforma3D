import { describe, expect, it } from "vitest";
import {
  buildDimension,
  buildProject,
  buildRoom,
  buildVirtualBoundary,
  buildWall,
} from "../fixtures/build.ts";
import { dimensionedRoom } from "../fixtures/dimensions.ts";
import { integratedRooms, partitionedRoom } from "../fixtures/integrated.ts";
import { doorAndWindow, passage } from "../fixtures/openings.ts";
import {
  adjacentRooms,
  diagonalRoom,
  lShapedRoom,
  rectangularRoom,
} from "../fixtures/rooms.ts";
import type { Project } from "../project/types.ts";
import { type ProjectResult, validateProject } from "./validate.ts";

const UNKNOWN = { value: null, source: null, status: "unknown" };
const measure = (value: unknown) => ({
  value,
  source: "user",
  status: "confirmed",
});

type Collection =
  "walls" | "rooms" | "openings" | "virtualBoundaries" | "dimensions";

/** Cópia com campos trocados em uma entidade, sem conferir os tipos, como um dado externo. */
const change = (
  project: object,
  collection: Collection,
  id: string,
  changes: object,
): object => ({
  ...project,
  [collection]: (project as Project)[collection].map((item) =>
    item.id === id ? { ...item, ...changes } : item,
  ),
});

const summarize = (result: ProjectResult) =>
  result.ok
    ? "válido"
    : [
        result.outcome,
        result.issues.map(({ code, entityId }) =>
          entityId === null ? code : `${code}:${entityId}`,
        ),
      ];

const { project: door } = doorAndWindow;
const { project: integrated } = integratedRooms;

describe("projetos válidos", () => {
  it.each([
    ["A", rectangularRoom],
    ["B", adjacentRooms],
    ["C", lShapedRoom],
    ["D", diagonalRoom],
    ["E", doorAndWindow],
    ["H", integratedRooms],
    ["J", partitionedRoom],
    ["K", passage],
  ])("aceita a Fixture %s, sem alterar nada (FR-022)", (_, { project }) => {
    const copy = structuredClone(project);
    expect(validateProject(project)).toEqual({ ok: true, value: copy });
    expect(project).toEqual(copy);
  });

  it("aceita a Fixture I, com cota divergente (FR-098, FR-104)", () => {
    expect(validateProject(dimensionedRoom.project)).toEqual({
      ok: true,
      value: dimensionedRoom.project,
    });
  });

  it("aceita cotas confirmadas em conflito", () => {
    const project = {
      ...rectangularRoom.project,
      dimensions: [
        buildDimension("a", "left:west", "left:east", 4000),
        buildDimension("b", "left:west", "left:east", 4500),
      ],
    };
    expect(validateProject(project).ok).toBe(true);
  });

  it("aceita um projeto vazio (EC-35)", () => {
    expect(validateProject(buildProject("p", "Vazio", [])).ok).toBe(true);
  });

  it("devolve uma cópia: mudar a entrada depois não muda o projeto", () => {
    const input = structuredClone(rectangularRoom.project) as { name: string };
    const result = validateProject(input);
    input.name = "Outro";
    expect(result.ok && result.value.name).toBe(rectangularRoom.project.name);
  });
});

describe("versão, antes do restante (FR-102, EC-31)", () => {
  const unversioned = Object.fromEntries(
    Object.entries(rectangularRoom.project).filter(
      ([field]) => field !== "schemaVersion",
    ),
  );

  it.each<[unknown, number | string | undefined]>([
    [2, 2],
    [0, 0],
    [1.5, 1.5],
    ["1", "1"],
    [null, undefined],
    [Number.NaN, undefined],
    [{}, undefined],
  ])("recusa a versão %j", (schemaVersion, receivedVersion) => {
    const result = validateProject({
      schemaVersion,
      walls: new Array(201).fill(null),
      future: true,
    });
    expect(result).toMatchObject({
      ok: false,
      outcome: "invalid",
      truncated: false,
      issues: [{ code: "schema.unsupported_version", field: "schemaVersion" }],
    });
    expect(!result.ok && result.issues[0]?.details).toEqual({
      supportedVersion: 1,
      ...(receivedVersion === undefined ? {} : { receivedVersion }),
    });
  });

  it.each<[string, object]>([
    ["sem o campo", { ...unversioned, future: true }],
    ["com undefined", { ...unversioned, schemaVersion: undefined }],
  ])("recusa a ausência, %s", (_name, input) => {
    expect(validateProject(input)).toMatchObject({
      ok: false,
      outcome: "invalid",
      issues: [{ code: "schema.missing_version", field: "schemaVersion" }],
      truncated: false,
    });
  });
});

describe("ordem dos níveis (FR-101)", () => {
  it("um problema de estrutura impede os níveis seguintes", () => {
    const input = {
      ...change(door, "walls", "south", { thickness: measure(-5) }),
      extra: 1,
      unit: "cm",
    };
    expect(summarize(validateProject(input))).toEqual([
      "invalid",
      ["schema.invalid_value", "schema.unexpected_field"],
    ]);
  });

  it.each([null, undefined, 1, "texto", true, []])(
    "recusa %j no lugar do projeto",
    (input) => {
      expect(summarize(validateProject(input))).toEqual([
        "invalid",
        ["schema.invalid_type"],
      ]);
    },
  );

  it("recusa NaN e infinito (EC-01)", () => {
    for (const value of [Number.NaN, Number.POSITIVE_INFINITY])
      expect(
        summarize(
          validateProject(
            change(door, "walls", "south", { height: measure(value) }),
          ),
        ),
      ).toEqual(["invalid", ["number.not_finite:south"]]);
  });

  it("recusa um rascunho (FR-108)", () => {
    expect(validateProject({ ...door, kind: "draft" })).toMatchObject({
      outcome: "invalid",
      issues: [{ code: "schema.invalid_value", field: "kind" }],
    });
  });

  it("devolve os erros na ordem dos níveis", () => {
    let input = change(door, "walls", "north", { height: measure(1) });
    input = change(input, "openings", "door", { wallId: "ghost" });
    input = change(input, "openings", "window", { width: measure(19_000) });
    expect(summarize(validateProject(input))).toEqual([
      "invalid",
      [
        "wall.invalid_height:north",
        "reference.not_found:door",
        "opening.out_of_bounds:window",
      ],
    ]);
  });
});

describe("geometria fora do escopo (US-001 cenário 4)", () => {
  const { project } = rectangularRoom;
  const [first, ...others] = project.walls;

  it.each([
    [
      "parede curva",
      { walls: [{ ...first, radius: 500 }, ...others] },
      "walls[0].radius",
    ],
    ["segundo pavimento", { floors: [{ walls: project.walls }] }, "floors"],
  ])("%s é recusada, sem aproximação", (_, change, field) => {
    expect(validateProject({ ...project, ...change })).toMatchObject({
      ok: false,
      outcome: "invalid",
      issues: [{ code: "schema.unexpected_field", field }],
    });
  });
});

describe("erros independentes em uma execução (FR-111)", () => {
  it("informa três, em entidades diferentes", () => {
    let input = change(integrated, "walls", "east", {
      baseElevation: measure(-1),
    });
    input = change(input, "virtualBoundaries", "living-kitchen", {
      roomIds: ["living", "ghost"],
    });
    input = {
      ...input,
      dimensions: [buildDimension("d", "left:west", "left:nowhere", -1)],
    };
    const result = summarize(validateProject(input));
    expect(result).toEqual([
      "invalid",
      [
        "wall.invalid_base_elevation:east",
        "dimension.invalid_value:d",
        "reference.not_found:living-kitchen",
        "reference.not_found:d",
      ],
    ]);
  });

  it("uma espessura inválida não gera erro nos ambientes nem nas cotas (sem cascata)", () => {
    expect(
      summarize(
        validateProject(
          change(dimensionedRoom.project, "walls", "west", {
            thickness: measure(0),
          }),
        ),
      ),
    ).toEqual(["invalid", ["wall.invalid_thickness:west"]]);
  });

  it("uma parede inválida não esconde os erros próprios dos limites virtuais", () => {
    const input = {
      ...change(integrated, "walls", "south", { thickness: measure(0) }),
      virtualBoundaries: [
        buildVirtualBoundary("a", [3500, -75], [3500, 4075], ["living", "x"]),
        buildVirtualBoundary("b", [3500, -75], [3500, 4075], ["x2", "x2"]),
        buildVirtualBoundary("c", [10, 10], [10, 11], ["living", "kitchen"]),
      ],
    };
    expect(summarize(validateProject(input))).toEqual([
      "invalid",
      [
        "wall.invalid_thickness:south",
        "virtual_boundary.same_room:b",
        "reference.not_found:a",
        "reference.not_found:b",
        "reference.not_found:b",
        "virtual_boundary.duplicate:a",
        "virtual_boundary.zero_length:c",
      ],
    ]);
  });

  it("uma referência inexistente impede só o que depende dela (EC-30)", () => {
    const input = change(adjacentRooms.project, "rooms", "larger", {
      walls: [{ wallId: "ghost", side: "left" }],
    });
    expect(validateProject(input)).toMatchObject({
      outcome: "invalid",
      issues: [
        {
          code: "reference.not_found",
          category: "referential",
          entity: "room",
          entityId: "larger",
          field: "rooms[0].walls[0].wallId",
          details: { wallId: "ghost" },
        },
      ],
    });
  });
});

describe("incompleto ou inválido (US-009, EC-28)", () => {
  it.each<[string, Collection, object, string, string[]]>([
    ["espessura", "walls", door, "south", ["thickness"]],
    ["altura", "walls", door, "south", ["height"]],
    ["elevação da base", "walls", door, "south", ["baseElevation"]],
    ["um ponto da parede", "walls", door, "south", ["end"]],
    [
      "toda a parede",
      "walls",
      door,
      "south",
      ["start", "end", "thickness", "height", "baseElevation"],
    ],
    [
      "toda a abertura",
      "openings",
      door,
      "window",
      ["offset", "width", "height", "elevation"],
    ],
    [
      "um ponto do limite virtual",
      "virtualBoundaries",
      integrated,
      "living-kitchen",
      ["start"],
    ],
    [
      "os dois pontos do limite virtual",
      "virtualBoundaries",
      integrated,
      "living-kitchen",
      ["start", "end"],
    ],
  ])("falta só a medida: %s", (_name, collection, project, id, fields) => {
    const input = change(
      project,
      collection,
      id,
      Object.fromEntries(fields.map((field) => [field, UNKNOWN])),
    );
    const index = (project as Project)[collection].findIndex(
      (item) => item.id === id,
    );
    const result = validateProject(input);
    if (result.ok) throw new Error("deveria ser recusado");
    expect(result.outcome).toBe("incomplete");
    expect(result.issues).toHaveLength(fields.length);
    for (const issue of result.issues)
      expect(issue).toMatchObject({
        code: "measurement.unknown",
        category: "semantic",
        entityId: id,
      });
    expect(result.issues.map(({ field }) => field).sort()).toEqual(
      fields
        .map((field) => `${collection}[${String(index)}].${field}.value`)
        .sort(),
    );
  });

  it.each<[string, object, string]>([
    [
      "parede",
      change(door, "walls", "north", { thickness: measure(-1) }),
      "wall.invalid_thickness:north",
    ],
    [
      "a mesma parede",
      change(door, "walls", "south", {
        height: UNKNOWN,
        thickness: measure(-1),
      }),
      "wall.invalid_thickness:south",
    ],
    [
      "abertura",
      change(door, "openings", "door", { elevation: measure(5) }),
      "opening.elevation_not_zero:door",
    ],
    [
      "ambiente",
      change(door, "rooms", "room", {
        walls: [{ wallId: "ghost", side: "left" }],
      }),
      "reference.not_found:room",
    ],
    [
      "cota",
      { ...door, dimensions: [buildDimension("d", "left:a", "left:b", 1)] },
      "reference.not_found:d",
    ],
  ])("medida desconhecida e outro erro em %s: inválido", (_, input, other) => {
    const south = (input as Project).walls.find(({ id }) => id === "south");
    const result = validateProject(
      change(input, "walls", "south", {
        ...south,
        start: UNKNOWN,
      }),
    );
    expect(summarize(result)).toEqual([
      "invalid",
      expect.arrayContaining(["measurement.unknown:south", other]),
    ]);
  });

  it.each<[string, object, string[]]>([
    ["sem altura", { height: UNKNOWN }, ["measurement.unknown:south"]],
    [
      "sem elevação da base",
      { baseElevation: UNKNOWN },
      ["measurement.unknown:south", "opening.out_of_bounds:window"],
    ],
  ])(
    "na parede %s, só a regra que depende do que falta não roda",
    (_, changes, expected) => {
      let input = change(door, "walls", "south", changes);
      // A porta passa do fim da parede, e a janela, do topo.
      input = change(input, "openings", "door", { offset: measure(4000) });
      input = change(input, "openings", "window", { elevation: measure(2000) });
      const [first = "", ...vertical] = expected;
      expect(summarize(validateProject(input))).toEqual([
        "invalid",
        [first, "opening.out_of_bounds:door", ...vertical],
      ]);
    },
  );

  it("outro limite que termina no desconhecido não é dado como solto", () => {
    const project = buildProject(
      "p",
      "Três ambientes",
      [
        buildWall("south", [-75, -75], [6075, -75], 150),
        buildWall("east", [6075, -75], [6075, 4075], 150),
        buildWall("north", [6075, 4075], [-75, 4075], 150),
        buildWall("west", [-75, 4075], [-75, -75], 150),
      ],
      [
        buildRoom("a", "A", { left: ["south", "west", "north"] }),
        buildRoom("b", "B", { left: ["south", "east", "north"] }),
      ],
      [
        buildVirtualBoundary("v1", [3000, -75], [3500, 2000], ["a", "b"]),
        buildVirtualBoundary("v2", [3500, 2000], [3000, 4075], ["a", "b"]),
      ],
    );
    expect(summarize(validateProject(project))).toBe("válido");
    expect(
      summarize(
        validateProject(
          change(project, "virtualBoundaries", "v2", { start: UNKNOWN }),
        ),
      ),
    ).toEqual(["incomplete", ["measurement.unknown:v2"]]);
  });

  it("uma cota não aceita medida desconhecida (EC-48)", () => {
    expect(
      summarize(
        validateProject(
          change(dimensionedRoom.project, "dimensions", "width", {
            value: null,
            source: null,
            status: "unknown",
          }),
        ),
      )[0],
    ).toBe("invalid");
  });
});

describe("lista truncada (FR-111)", () => {
  /** Paredes paralelas e separadas, todas sem altura. */
  const withUnknown = (count: number, changes: object = {}) => ({
    ...buildProject(
      "p",
      "Muitas paredes",
      Array.from({ length: count }, (_, index) =>
        buildWall(
          `w${String(index).padStart(3, "0")}`,
          [0, index * 400],
          [1000, index * 400],
          100,
        ),
      ).map((wall) => ({ ...wall, height: UNKNOWN }) as never),
    ),
    ...changes,
  });

  it("100 erros cabem, e 101 não", () => {
    const full = validateProject(withUnknown(100));
    const cut = validateProject(withUnknown(101));
    expect(full).toMatchObject({ outcome: "incomplete", truncated: false });
    expect(cut).toMatchObject({ outcome: "incomplete", truncated: true });
    expect(!cut.ok && cut.issues).toHaveLength(100);
  });

  it("um erro fora da lista devolvida ainda torna o projeto inválido", () => {
    const result = validateProject(
      withUnknown(101, {
        rooms: [buildRoom("room", "Sala", { left: ["ghost"] })],
      }),
    );
    expect(result).toMatchObject({ outcome: "invalid", truncated: true });
    expect(
      !result.ok &&
        result.issues.every(({ code }) => code === "measurement.unknown"),
    ).toBe(true);
  });
});

it("a ordem das coleções não muda o resultado (FR-120)", () => {
  let input = change(integrated, "walls", "south", { height: UNKNOWN });
  input = change(input, "walls", "north", { height: measure(1) });
  input = change(input, "rooms", "living", {
    walls: [{ wallId: "ghost", side: "left" }],
  });
  const { walls, rooms } = input as Project;
  const reversed = {
    ...input,
    walls: walls.toReversed(),
    rooms: rooms.toReversed(),
  };
  expect(summarize(validateProject(reversed))).toEqual(
    summarize(validateProject(input)),
  );
});
