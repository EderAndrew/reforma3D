import { describe, expect, expectTypeOf, it } from "vitest";
import type { IssueCode } from "../issues.ts";
import {
  MAX_COORDINATE_MM,
  MAX_DIMENSIONS,
  MAX_FACES_PER_ROOM,
  MAX_ID_LENGTH,
  MAX_NAME_LENGTH,
  MAX_OPENINGS,
  MAX_ROOMS,
  MAX_VIRTUAL_BOUNDARIES,
} from "../limits.ts";
import { parseDraftDocument, parseProjectDocument } from "./schema.ts";
import type { Draft, Project } from "./types.ts";

const measurement = (value: unknown, changes: object = {}) => ({
  value,
  source: "user",
  status: "confirmed",
  ...changes,
});

const wall = (changes: object = {}) => ({
  id: "w1",
  start: measurement({ x: 0, y: 0 }),
  end: measurement({ x: 4000, y: 0 }),
  thickness: measurement(150),
  height: measurement(2700),
  baseElevation: measurement(0),
  ...changes,
});

const room = (changes: object = {}) => ({
  id: "r1",
  name: "Sala",
  walls: [{ wallId: "w1", side: "left" }],
  ...changes,
});

const opening = (changes: object = {}) => ({
  id: "o1",
  type: "door",
  wallId: "w1",
  offset: measurement(375),
  width: measurement(900),
  height: measurement(2100),
  elevation: measurement(0),
  ...changes,
});

const boundary = (changes: object = {}) => ({
  id: "v1",
  start: measurement({ x: 3500, y: -75 }),
  end: measurement({ x: 3500, y: 4075 }),
  roomIds: ["living", "kitchen"],
  ...changes,
});

const dimension = (changes: object = {}) => ({
  id: "d1",
  from: { wallId: "west", side: "left" },
  to: { wallId: "east", side: "left" },
  value: 4000,
  source: "plan",
  status: "confirmed",
  ...changes,
});

const project = (changes: object = {}) => ({
  schemaVersion: 1,
  kind: "project",
  id: "house-1",
  name: "Casa de exemplo",
  unit: "mm",
  walls: [] as unknown[],
  rooms: [] as unknown[],
  openings: [] as unknown[],
  virtualBoundaries: [] as unknown[],
  dimensions: [] as unknown[],
  ...changes,
});

function problems(input: unknown): [IssueCode, string | null][] {
  const result = parseProjectDocument(input);
  return result.ok ? [] : result.issues.map(({ code, field }) => [code, field]);
}

describe("projeto", () => {
  it("aceita um projeto vazio (EC-35)", () => {
    expect(parseProjectDocument(project())).toEqual({
      ok: true,
      value: project(),
    });
  });

  it("aceita paredes e preserva valor, origem e confirmação (FR-093)", () => {
    const input = project({
      walls: [
        wall({
          thickness: measurement(149.5, {
            source: "plan",
            status: "unconfirmed",
          }),
          height: measurement(2700, { source: "inferred" }),
          baseElevation: measurement(0, { source: "derived" }),
        }),
      ],
    });
    expect(parseProjectDocument(input)).toEqual({ ok: true, value: input });
  });

  it.each([
    "schemaVersion",
    "kind",
    "id",
    "name",
    "unit",
    "walls",
    "rooms",
    "virtualBoundaries",
    "dimensions",
  ])("exige %s", (field) => {
    const input: Record<string, unknown> = project();
    // eslint-disable-next-line @typescript-eslint/no-dynamic-delete -- o teste remove cada campo
    delete input[field];
    expect(problems(input)).toEqual([["schema.missing_field", field]]);
  });

  it.each([
    ["kind", "outro", "schema.invalid_value"],
    ["unit", "cm", "schema.invalid_value"],
    ["id", "", "schema.invalid_value"],
    ["id", 7, "schema.invalid_type"],
    ["id", "a".repeat(MAX_ID_LENGTH + 1), "limit.exceeded"],
    ["name", "a".repeat(MAX_NAME_LENGTH + 1), "limit.exceeded"],
    ["walls", {}, "schema.invalid_type"],
  ])("%s igual a %j é recusado", (field, value, code) => {
    expect(problems(project({ [field]: value }))).toEqual([[code, field]]);
  });

  it.each([null, undefined, 3, "texto", []])("recusa %j", (input) => {
    expect(parseProjectDocument(input)).toMatchObject({ ok: false });
  });

  it.each([
    "users",
    "price",
    "texture",
    "camera",
    "mesh",
    "history",
    "area",
    "constructor",
  ])("recusa o campo %s, no projeto e na parede (FR-004, FR-043)", (field) => {
    expect(
      problems(project({ [field]: 1, walls: [wall({ [field]: 1 })] })),
    ).toEqual([
      ["schema.unexpected_field", field],
      ["schema.unexpected_field", `walls[0].${field}`],
    ]);
  });

  it("recusa __proto__ sem alterar nenhum objeto (EC-34)", () => {
    const text = JSON.stringify(project({ walls: [wall()] }));
    for (const hostile of [
      text.replace('"unit"', '"__proto__":{"polluted":1},"unit"'),
      text.replace('"height"', '"__proto__":{"polluted":1},"height"'),
      text.replace('"x":0', '"__proto__":{"polluted":1},"x":0'),
    ]) {
      expect(hostile).not.toBe(text);
      expect(problems(JSON.parse(hostile))).toMatchObject([
        ["schema.unexpected_field", expect.stringContaining("__proto__")],
      ]);
    }
    expect(Object.keys(Object.prototype)).toEqual([]);
    expect({}).not.toHaveProperty("polluted");
  });

  it("identificadores especiais são só texto (EC-34)", () => {
    const walls = ["__proto__", "constructor"].map((id) => wall({ id }));
    expect(problems(project({ walls }))).toEqual([]);
  });
});

describe("medidas", () => {
  it.each([NaN, Infinity, -Infinity])("recusa %d (EC-01)", (value) => {
    const input = project({
      walls: [
        wall({
          start: measurement({ x: value, y: 0 }),
          thickness: measurement(value),
        }),
      ],
    });
    expect(problems(input)).toEqual([
      ["number.not_finite", "walls[0].start.value.x"],
      ["number.not_finite", "walls[0].thickness.value"],
    ]);
  });

  it("limita as coordenadas (EC-02, EC-03)", () => {
    const at = (x: number) =>
      problems(project({ walls: [wall({ start: measurement({ x, y: 0 }) })] }));
    expect(at(-MAX_COORDINATE_MM)).toEqual([]);
    expect(at(-MAX_COORDINATE_MM - 1)).toEqual([
      ["limit.exceeded", "walls[0].start.value.x"],
    ]);
  });

  it("deixa as faixas para o nível semântico", () => {
    const walls = [
      wall({ thickness: measurement(-5), height: measurement(1e9) }),
    ];
    expect(problems(project({ walls }))).toEqual([]);
  });

  it("desconhecida não tem valor, e as demais sempre têm (FR-091)", () => {
    const withThickness = (thickness: object) =>
      problems(project({ walls: [wall({ thickness })] }));
    const unknown = { value: null, source: null, status: "unknown" };

    expect(withThickness(unknown)).toEqual([]);
    expect(withThickness({ ...unknown, value: 0 })).toEqual([
      ["schema.invalid_type", "walls[0].thickness.value"],
    ]);
    expect(withThickness({ ...unknown, source: "user" })).toEqual([
      ["schema.invalid_type", "walls[0].thickness.source"],
    ]);
    expect(withThickness(measurement(null))).toEqual([
      ["schema.invalid_type", "walls[0].thickness.value"],
    ]);
    expect(withThickness(measurement(1, { source: "guess" }))).toEqual([
      ["schema.invalid_value", "walls[0].thickness.source"],
    ]);
    expect(withThickness(measurement(1, { status: "maybe" }))).toEqual([
      ["schema.invalid_value", "walls[0].thickness.status"],
    ]);
    expect(withThickness({ value: 1, source: "user" })).toEqual([
      ["schema.missing_field", "walls[0].thickness.status"],
    ]);
  });
});

describe("ambientes (FR-060)", () => {
  const withRoom = (changes: object) =>
    problems(project({ rooms: [room(changes)] }));

  it("guardam só as faces que os limitam, inclusive as duas da mesma parede", () => {
    const walls = [
      { wallId: "w1", side: "left" },
      { wallId: "w1", side: "right" },
    ];
    const input = project({ rooms: [room({ walls })] });
    expect(parseProjectDocument(input)).toEqual({ ok: true, value: input });
  });

  it.each(["polygon", "area", "perimeter", "virtualBoundaries"])(
    "recusam o campo %s, que é derivado ou fica em outro lugar",
    (field) => {
      expect(withRoom({ [field]: [] })).toEqual([
        ["schema.unexpected_field", `rooms[0].${field}`],
      ]);
    },
  );

  it.each([
    [{ id: "" }, "schema.invalid_value", "rooms[0].id"],
    [{ name: "" }, "schema.invalid_value", "rooms[0].name"],
    [
      { name: "a".repeat(MAX_NAME_LENGTH + 1) },
      "limit.exceeded",
      "rooms[0].name",
    ],
    [{ walls: undefined }, "schema.missing_field", "rooms[0].walls"],
    [
      { walls: [{ wallId: "w1", side: "inside" }] },
      "schema.invalid_value",
      "rooms[0].walls[0].side",
    ],
    [
      { walls: [{ side: "left" }] },
      "schema.missing_field",
      "rooms[0].walls[0].wallId",
    ],
  ])("recusam %j", (changes, code, field) => {
    expect(withRoom(changes)).toEqual([[code, field]]);
  });

  it("recusam a mesma face duas vezes, com todas as ocorrências", () => {
    const face = { wallId: "w1", side: "left" };
    const walls = [face, { wallId: "w2", side: "left" }, { ...face }];
    expect(
      parseProjectDocument(project({ rooms: [room({ walls })] })),
    ).toMatchObject({
      ok: false,
      issues: [
        {
          code: "schema.invalid_value",
          entity: "room",
          entityId: "r1",
          field: "rooms[0].walls[2]",
          details: { fields: ["rooms[0].walls[0]", "rooms[0].walls[2]"] },
        },
      ],
    });
  });

  it("têm limites de quantidade e de faces (SEC-002)", () => {
    const rooms = (count: number) =>
      Array.from({ length: count }, (_, index) =>
        room({ id: `r${String(index)}` }),
      );
    expect(problems(project({ rooms: rooms(MAX_ROOMS) }))).toEqual([]);
    expect(problems(project({ rooms: rooms(MAX_ROOMS + 1) }))).toEqual([
      ["limit.exceeded", "rooms"],
    ]);

    const faces = (count: number) =>
      Array.from({ length: count }, (_, index) => ({
        wallId: `w${String(index)}`,
        side: "left",
      }));
    expect(withRoom({ walls: faces(MAX_FACES_PER_ROOM) })).toEqual([]);
    expect(withRoom({ walls: faces(MAX_FACES_PER_ROOM + 1) })).toEqual([
      ["limit.exceeded", "rooms[0].walls"],
    ]);
  });

  it("o identificador é único entre os ambientes, e não no projeto todo", () => {
    expect(
      problems(project({ walls: [wall()], rooms: [room({ id: "w1" })] })),
    ).toEqual([]);
    expect(
      parseProjectDocument(
        project({ walls: [wall(), wall()], rooms: [room(), room()] }),
      ),
    ).toMatchObject({
      ok: false,
      issues: [
        { code: "entity.duplicate_id", entity: "wall", entityId: "w1" },
        {
          code: "entity.duplicate_id",
          entity: "room",
          entityId: "r1",
          details: { fields: ["rooms[0].id", "rooms[1].id"] },
        },
      ],
    });
  });
});

describe("aberturas (FR-070)", () => {
  const withOpening = (changes: object) =>
    problems(project({ openings: [opening(changes)] }));

  it.each(["door", "window", "passage"])(
    "guardam o tipo %s sem convertê-lo (FR-076)",
    (type) => {
      const input = project({ openings: [opening({ type })] });
      expect(parseProjectDocument(input)).toEqual({ ok: true, value: input });
    },
  );

  it.each(["gate", "Door", "", 1, null])(
    "recusam o tipo %j sem convertê-lo em porta (EC-55)",
    (type) => {
      expect(withOpening({ type })).toEqual([
        ["schema.invalid_value", "openings[0].type"],
      ]);
    },
  );

  it.each([
    [{ wallId: undefined }, "schema.missing_field", "wallId"],
    [{ wallId: "" }, "schema.invalid_value", "wallId"],
    [{ offset: measurement(Infinity) }, "number.not_finite", "offset.value"],
    [{ width: measurement("900") }, "schema.invalid_type", "width.value"],
    [{ height: undefined }, "schema.missing_field", "height"],
    [{ elevation: measurement(NaN) }, "number.not_finite", "elevation.value"],
    [
      { start: measurement({ x: 0, y: 0 }) },
      "schema.unexpected_field",
      "start",
    ],
  ])("recusam %j", (changes, code, field) => {
    expect(withOpening(changes)).toEqual([[code, `openings[0].${field}`]]);
  });

  it("deixam faixas, elevação e posição para os níveis seguintes", () => {
    expect(
      withOpening({
        offset: measurement(-10),
        width: measurement(0),
        height: measurement(-1),
        elevation: measurement(1000),
      }),
    ).toEqual([]);
  });

  it("têm limite de quantidade e identificador único entre si (SEC-002)", () => {
    const many = (count: number) =>
      Array.from({ length: count }, (_, index) =>
        opening({ id: `o${String(index)}` }),
      );
    const at = (openings: object[]) => problems(project({ openings }));
    expect(at(many(MAX_OPENINGS))).toEqual([]);
    expect(at(many(MAX_OPENINGS + 1))).toEqual([
      ["limit.exceeded", "openings"],
    ]);
    expect(
      parseProjectDocument(project({ openings: [opening(), opening()] })),
    ).toMatchObject({
      ok: false,
      issues: [
        { code: "entity.duplicate_id", entity: "opening", entityId: "o1" },
      ],
    });
  });

  it("identificam a abertura nos erros", () => {
    expect(
      parseProjectDocument(project({ openings: [opening({ type: "gate" })] })),
    ).toMatchObject({
      ok: false,
      issues: [{ entity: "opening", entityId: "o1" }],
    });
  });
});

describe("limites virtuais (FR-066)", () => {
  const withBoundary = (changes: object) =>
    problems(project({ virtualBoundaries: [boundary(changes)] }));

  it("guardam dois pontos e os dois ambientes", () => {
    const input = project({ virtualBoundaries: [boundary()] });
    expect(parseProjectDocument(input)).toEqual({ ok: true, value: input });
  });

  it.each(["thickness", "height", "lengthMm", "wallId"])(
    "não são paredes: recusam o campo %s",
    (field) => {
      expect(withBoundary({ [field]: 0 })).toEqual([
        ["schema.unexpected_field", `virtualBoundaries[0].${field}`],
      ]);
    },
  );

  it.each([
    [{ roomIds: [] }, "schema.invalid_value", "roomIds"],
    [{ roomIds: ["living"] }, "schema.invalid_value", "roomIds"],
    [{ roomIds: ["a", "b", "c"] }, "schema.invalid_value", "roomIds"],
    [{ roomIds: undefined }, "schema.missing_field", "roomIds"],
    [{ roomIds: ["living", ""] }, "schema.invalid_value", "roomIds[1]"],
    [{ id: "" }, "schema.invalid_value", "id"],
    [
      { start: measurement({ x: NaN, y: 0 }) },
      "number.not_finite",
      "start.value.x",
    ],
    [
      { end: measurement({ x: 0, y: MAX_COORDINATE_MM + 1 }) },
      "limit.exceeded",
      "end.value.y",
    ],
  ])("recusam %j (EC-39)", (changes, code, field) => {
    expect(withBoundary(changes)).toEqual([
      [code, `virtualBoundaries[0].${field}`],
    ]);
  });

  it("deixam o mesmo ambiente nos dois lados para o nível semântico", () => {
    expect(withBoundary({ roomIds: ["living", "living"] })).toEqual([]);
  });

  it("têm limite de quantidade e identificador único entre si (SEC-002)", () => {
    const many = (count: number) =>
      Array.from({ length: count }, (_, index) =>
        boundary({ id: `v${String(index)}` }),
      );
    const at = (virtualBoundaries: object[]) =>
      problems(project({ virtualBoundaries }));
    expect(at(many(MAX_VIRTUAL_BOUNDARIES))).toEqual([]);
    expect(at(many(MAX_VIRTUAL_BOUNDARIES + 1))).toEqual([
      ["limit.exceeded", "virtualBoundaries"],
    ]);
    expect(
      parseProjectDocument(
        project({ virtualBoundaries: [boundary(), boundary()] }),
      ),
    ).toMatchObject({
      ok: false,
      issues: [
        {
          code: "entity.duplicate_id",
          entity: "virtualBoundary",
          entityId: "v1",
        },
      ],
    });
  });
});

describe("cotas (FR-096, D-12)", () => {
  const withDimension = (changes: object) =>
    problems(project({ dimensions: [dimension(changes)] }));

  it.each([
    ["plan", "confirmed"],
    ["user", "unconfirmed"],
    ["inferred", "unconfirmed"],
  ])("guardam valor, origem %s e estado %s (FR-093)", (source, status) => {
    const input = project({ dimensions: [dimension({ source, status })] });
    expect(parseProjectDocument(input)).toEqual({ ok: true, value: input });
  });

  it.each(["calculatedMm", "divergenceMm", "classification", "unit", "roomId"])(
    "recusam o campo %s, que é derivado ou vale para o projeto",
    (field) => {
      expect(withDimension({ [field]: 1 })).toEqual([
        ["schema.unexpected_field", `dimensions[0].${field}`],
      ]);
    },
  );

  it.each([
    [{ value: undefined }, "schema.missing_field", "value"],
    [{ value: null }, "schema.invalid_type", "value"],
    [{ value: NaN }, "number.not_finite", "value"],
    [{ value: -Infinity }, "number.not_finite", "value"],
    [{ source: "derived" }, "schema.invalid_value", "source"],
    [{ source: null }, "schema.invalid_value", "source"],
    [{ status: "unknown" }, "schema.invalid_value", "status"],
    [{ id: "" }, "schema.invalid_value", "id"],
    [{ from: undefined }, "schema.missing_field", "from"],
    [{ to: { wallId: "east" } }, "schema.missing_field", "to.side"],
    [
      { to: { wallId: "east", side: "inside" } },
      "schema.invalid_value",
      "to.side",
    ],
    [
      { from: { wallId: "", side: "left" } },
      "schema.invalid_value",
      "from.wallId",
    ],
  ])("recusam %j (EC-48)", (changes, code, field) => {
    expect(withDimension(changes)).toEqual([[code, `dimensions[0].${field}`]]);
  });

  it("deixam faixa e referências para os níveis seguintes", () => {
    for (const value of [0, -1, 1e9])
      expect(withDimension({ value })).toEqual([]);
  });

  it("têm limite de quantidade e identificador único entre si (SEC-002)", () => {
    const many = (count: number) =>
      Array.from({ length: count }, (_, index) =>
        dimension({ id: `d${String(index)}` }),
      );
    const at = (dimensions: object[]) => problems(project({ dimensions }));
    expect(at(many(MAX_DIMENSIONS))).toEqual([]);
    expect(at(many(MAX_DIMENSIONS + 1))).toEqual([
      ["limit.exceeded", "dimensions"],
    ]);
    expect(
      parseProjectDocument(project({ dimensions: [dimension(), dimension()] })),
    ).toMatchObject({
      ok: false,
      issues: [
        { code: "entity.duplicate_id", entity: "dimension", entityId: "d1" },
      ],
    });
  });
});

describe("identificadores repetidos (EC-29)", () => {
  it("informa cada identificador uma vez, com todas as ocorrências", () => {
    const walls = ["b", "a", "b", "c", "a", "b"].map((id) => wall({ id }));
    expect(parseProjectDocument(project({ walls }))).toMatchObject({
      ok: false,
      issues: [
        {
          code: "entity.duplicate_id",
          entity: "wall",
          entityId: "a",
          details: { fields: ["walls[1].id", "walls[4].id"] },
        },
        {
          code: "entity.duplicate_id",
          entityId: "b",
          details: { fields: ["walls[0].id", "walls[2].id", "walls[5].id"] },
        },
      ],
    });
  });
});

describe("erros", () => {
  it("identificam a parede, quando ela tem identificador", () => {
    const walls = [wall(), wall({ id: "w2", height: measurement("alto") })];
    expect(parseProjectDocument(project({ walls }))).toMatchObject({
      ok: false,
      issues: [
        {
          code: "schema.invalid_type",
          category: "structural",
          entity: "wall",
          entityId: "w2",
          field: "walls[1].height.value",
        },
      ],
    });
  });
});

describe("rascunhos (FR-094, FR-106, D-08)", () => {
  const unknown = measurement(null, { source: null, status: "unknown" });
  const draft = (changes: object = {}) =>
    project({ kind: "draft", ...changes });
  const draftProblems = (input: unknown): [IssueCode, string | null][] => {
    const result = parseDraftDocument(input);
    return result.ok
      ? []
      : result.issues.map(({ code, field }) => [code, field]);
  };

  it("tem a mesma forma do projeto, e só a marca muda", () => {
    const complete = {
      walls: [wall()],
      rooms: [room()],
      openings: [opening()],
      virtualBoundaries: [boundary()],
      dimensions: [dimension()],
    };
    expect(parseDraftDocument(draft(complete))).toEqual({
      ok: true,
      value: draft(complete),
    });
    expect(parseProjectDocument(project(complete)).ok).toBe(true);
  });

  it("as duas marcas não se misturam", () => {
    expect(draftProblems(project())).toEqual([
      ["schema.invalid_value", "kind"],
    ]);
    expect(problems(draft())).toEqual([["schema.invalid_value", "kind"]]);
    expect(draftProblems(draft({ kind: undefined }))).toEqual([
      ["schema.missing_field", "kind"],
    ]);
  });

  it.each([0, -1, -4000, 1e300])("preserva a cota de valor %d", (value) => {
    const input = draft({ dimensions: [dimension({ value })] });
    expect(parseDraftDocument(input)).toEqual({ ok: true, value: input });
  });

  it("uma cota continua exigindo um valor finito (FR-091)", () => {
    expect(
      draftProblems(draft({ dimensions: [dimension({ value: null })] })),
    ).toEqual([["schema.invalid_type", "dimensions[0].value"]]);
    expect(
      draftProblems(draft({ dimensions: [dimension({ value: Infinity })] })),
    ).toEqual([["number.not_finite", "dimensions[0].value"]]);
    expect(
      draftProblems(draft({ dimensions: [dimension({ status: "unknown" })] })),
    ).toEqual([["schema.invalid_value", "dimensions[0].status"]]);
  });

  it("preserva medida desconhecida, valor fora da faixa e referência inexistente", () => {
    const input = draft({
      walls: [wall({ start: unknown, thickness: measurement(-5) })],
      rooms: [room({ walls: [{ wallId: "fantasma", side: "right" }] })],
      openings: [opening({ width: unknown, elevation: measurement(-1) })],
      virtualBoundaries: [boundary({ end: unknown, roomIds: ["x", "x"] })],
    });
    expect(parseDraftDocument(input)).toEqual({ ok: true, value: input });
  });

  it("identificador repetido e campo inesperado reprovam tudo", () => {
    expect(
      parseDraftDocument(
        draft({ walls: [wall(), wall({ id: "w2" }), wall()] }),
      ),
    ).toMatchObject({
      ok: false,
      issues: [
        {
          code: "entity.duplicate_id",
          entityId: "w1",
          details: { fields: ["walls[0].id", "walls[2].id"] },
        },
      ],
    });
    expect(draftProblems(draft({ areaMm2: 1 }))).toEqual([
      ["schema.unexpected_field", "areaMm2"],
    ]);
  });
});

describe("tipos", () => {
  it("só o rascunho admite medida desconhecida", () => {
    type Status<T extends Project | Draft> =
      T["walls"][number]["thickness"]["status"];
    expectTypeOf<Status<Project>>().toEqualTypeOf<
      "confirmed" | "unconfirmed"
    >();
    expectTypeOf<Status<Draft>>().toEqualTypeOf<
      "confirmed" | "unconfirmed" | "unknown"
    >();
    expectTypeOf<
      Project["walls"][number]["thickness"]["value"]
    >().toEqualTypeOf<number>();
  });
});
