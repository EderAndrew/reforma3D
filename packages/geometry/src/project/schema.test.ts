import { describe, expect, expectTypeOf, it } from "vitest";
import type { IssueCode } from "../issues.ts";
import {
  MAX_COORDINATE_MM,
  MAX_ID_LENGTH,
  MAX_NAME_LENGTH,
} from "../limits.ts";
import { parseProjectDocument } from "./schema.ts";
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

const project = (changes: object = {}) => ({
  schemaVersion: 1,
  kind: "project",
  id: "house-1",
  name: "Casa de exemplo",
  unit: "mm",
  walls: [] as unknown[],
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

  it.each(["schemaVersion", "kind", "id", "name", "unit", "walls"])(
    "exige %s",
    (field) => {
      const input: Record<string, unknown> = project();
      // eslint-disable-next-line @typescript-eslint/no-dynamic-delete -- o teste remove cada campo
      delete input[field];
      expect(problems(input)).toEqual([["schema.missing_field", field]]);
    },
  );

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
