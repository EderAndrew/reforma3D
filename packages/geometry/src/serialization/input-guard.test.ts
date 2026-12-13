import { describe, expect, it } from "vitest";
import { rectangularRoom } from "../fixtures/rooms.ts";
import type { Issue } from "../issues.ts";
import {
  MAX_DIMENSIONS,
  MAX_FACES_PER_ROOM,
  MAX_JSON_LENGTH,
  MAX_OPENINGS,
  MAX_ROOMS,
  MAX_VIRTUAL_BOUNDARIES,
  MAX_WALLS,
} from "../limits.ts";
import {
  checkCollections,
  checkStructure,
  parseJson,
  writeJson,
} from "./input-guard.ts";
import { validateProject } from "./validate.ts";

const summarize = (issues: readonly Issue[]) =>
  issues.map(({ code, field }) => [code, field]);

/** Listas dentro de listas. `levels` conta também a de fora. */
const nested = (levels: number): unknown => {
  let value: unknown = [];
  for (let level = 1; level < levels; level += 1) value = [value];
  return value;
};

describe("texto JSON", () => {
  it("confere o tamanho antes de ler (SEC-003, SC-009)", () => {
    const longest = `"${"a".repeat(MAX_JSON_LENGTH - 2)}"`;
    expect(parseJson(longest).ok).toBe(true);
    // Também não é JSON válido: se fosse lido, o erro seria outro.
    expect(parseJson(`${longest}a`)).toMatchObject({
      ok: false,
      issues: [
        {
          code: "limit.exceeded",
          entity: "project",
          details: { length: 1_048_577, maximum: 1_048_576 },
        },
      ],
    });
  });

  it.each(["", "{", "{'a': 1}", '{"a": NaN}', "undefined", '{"a": 1,}'])(
    "recusa %j, sem copiar o texto nem detalhes do leitor (SEC-006)",
    (text) => {
      expect(parseJson(text)).toEqual({
        ok: false,
        truncated: false,
        issues: [
          {
            code: "json.invalid",
            category: "syntax",
            entity: "project",
            entityId: null,
            field: null,
            message: "O texto não é um JSON válido.",
            details: {},
          },
        ],
      });
    },
  );

  it("não grava um texto que a leitura recusaria", () => {
    // As chaves, o nome do campo e as aspas ocupam oito caracteres.
    const value = (length: number) => ({ a: "a".repeat(length - 8) });
    const written = writeJson(value(MAX_JSON_LENGTH));
    expect(written.ok && parseJson(written.value).ok).toBe(true);
    expect(writeJson(value(MAX_JSON_LENGTH + 1))).toMatchObject({
      ok: false,
      issues: [{ code: "limit.exceeded", details: { length: 1_048_577 } }],
    });
  });

  it("um texto muito aninhado não derruba o processo (EC-32)", () => {
    const levels = 500_000;
    const parsed = parseJson("[".repeat(levels) + "]".repeat(levels));
    // Alguns motores recusam ao ler. Os demais deixam para a varredura.
    const issues = parsed.ok ? checkStructure(parsed.value) : parsed.issues;
    expect(["limit.exceeded", "json.invalid"]).toContain(issues[0]?.code);
  });
});

describe("profundidade e total de valores (EC-32)", () => {
  it("aceita 10 níveis e recusa 11 (SC-009)", () => {
    expect(checkStructure(nested(10))).toEqual([]);
    expect(checkStructure(nested(11))).toMatchObject([
      { code: "limit.exceeded", details: { maximum: 10 } },
    ]);
  });

  it("conta os níveis de cada ramo, e não a soma deles", () => {
    expect(checkStructure([nested(9), { a: nested(8) }, nested(9)])).toEqual(
      [],
    );
  });

  it("uma estrutura com 100 mil níveis não estoura a pilha", () => {
    expect(checkStructure(nested(100_000))).toMatchObject([
      { code: "limit.exceeded" },
    ]);
  });

  it("aceita 50.000 valores, com a raiz, e recusa um a mais (SC-009)", () => {
    const objects = (extra: number) => [
      ...Array.from({ length: 24_999 }, () => ({ a: 1 })),
      ...Array.from({ length: extra }, () => 1),
    ];
    expect(checkStructure(objects(1))).toEqual([]);
    expect(checkStructure(objects(2))).toMatchObject([
      { code: "limit.exceeded", field: null, details: { maximum: 50_000 } },
    ]);
  });

  it("recusa uma lista enorme sem percorrê-la", () => {
    expect(checkStructure({ walls: new Array(4_294_967_295) })).toMatchObject([
      { code: "limit.exceeded", details: { maximum: 50_000 } },
    ]);
  });

  it("uma parte citada muitas vezes conta a cada vez", () => {
    let value: unknown = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1];
    for (let level = 0; level < 5; level += 1)
      value = Array.from({ length: 10 }, () => value);
    expect(checkStructure(value)).toMatchObject([
      { code: "limit.exceeded", details: { maximum: 50_000 } },
    ]);
  });
});

describe("referência circular (EC-33)", () => {
  it("recusa com o caminho, sem laço infinito", () => {
    const wall: Record<string, unknown> = { id: "w1" };
    wall.start = { value: wall };
    expect(summarize(checkStructure({ walls: [wall] }))).toEqual([
      ["schema.circular_reference", "walls[0].start.value"],
    ]);
  });

  it("recusa um objeto e uma lista que contêm a si mesmos", () => {
    const list: unknown[] = [];
    list.push(list);
    const object: Record<string, unknown> = {};
    object.self = object;
    expect(summarize(checkStructure([list, object])).sort()).toEqual([
      ["schema.circular_reference", "[0][0]"],
      ["schema.circular_reference", "[1].self"],
    ]);
  });

  it("aceita o mesmo objeto em dois lugares, que não é um ciclo", () => {
    const thickness = { value: 150, source: "user", status: "confirmed" };
    expect(
      checkStructure([{ thickness }, { thickness }, { deep: { thickness } }]),
    ).toEqual([]);
  });
});

describe("só objetos e listas simples (SEC-004)", () => {
  it("recusa um getter sem executá-lo", () => {
    let calls = 0;
    const read = () => {
      calls += 1;
      return 1;
    };
    const list = [0];
    Object.defineProperty(list, 0, { get: read, enumerable: true });
    const input = {
      walls: list,
      rooms: Object.defineProperty({}, "id", { get: read, enumerable: true }),
    };
    expect(summarize(checkStructure(input)).sort()).toEqual([
      ["schema.not_plain_data", "rooms.id"],
      ["schema.not_plain_data", "walls[0]"],
    ]);
    expect(validateProject(input).ok).toBe(false);
    expect(calls).toBe(0);
  });

  it("nem o campo da versão é lido antes da varredura", () => {
    let calls = 0;
    const input = Object.defineProperty({}, "schemaVersion", {
      enumerable: true,
      get: () => {
        calls += 1;
        return 2;
      },
    });
    expect(validateProject(input)).toMatchObject({
      issues: [{ code: "schema.not_plain_data", field: "schemaVersion" }],
    });
    expect(calls).toBe(0);
  });

  class Wall {
    id = "w1";
  }
  class List extends Array<number> {}
  const inherited = Object.create({ walls: [] }) as object;

  it.each<[string, unknown]>([
    ["instância de classe", new Wall()],
    ["lista de classe própria", List.from([1])],
    ["objeto com campos herdados", inherited],
    ["expressão regular", /a/],
    ["Map", new Map()],
    ["texto em objeto", Object("a")],
    ["função", () => 1],
    ["campo com símbolo", { [Symbol("a")]: 1 }],
    ["campo oculto", Object.defineProperty({}, "id", { value: "a" })],
    ["lista com buraco", new Array(3)],
    ["lista com outro campo", Object.assign([1], { extra: 1 })],
  ])("recusa %s", (_, value) => {
    expect(summarize(checkStructure({ value }))).toContainEqual([
      "schema.not_plain_data",
      expect.stringMatching(/^value/),
    ]);
  });

  it("aceita um objeto sem protótipo", () => {
    expect(
      checkStructure(Object.assign(Object.create(null), { a: [1] })),
    ).toEqual([]);
  });

  it("aponta o campo a mais de uma lista, mesmo com valor simples", () => {
    const list = Object.assign([1], { extra: { deep: () => 1 } });
    expect(summarize(checkStructure({ list })).sort()).toEqual([
      ["schema.not_plain_data", "list"],
      ["schema.not_plain_data", "list.extra.deep"],
    ]);
  });

  it("informa todos os problemas, sem depender da ordem dos campos", () => {
    const [a, b] = [new Wall(), /a/];
    const one = checkStructure({ a, b });
    expect(summarize(one).sort()).toEqual(
      summarize(checkStructure({ b, a })).sort(),
    );
    expect(one).toHaveLength(2);
  });
});

describe("nomes especiais (EC-34)", () => {
  const text = (extra: string) =>
    JSON.stringify(rectangularRoom.project).replace("{", `{${extra},`);

  it.each([
    ['"__proto__":{"polluted":1}', "__proto__"],
    ['"constructor":{"prototype":{"polluted":1}}', "constructor"],
    ['"toString":1', "toString"],
  ])("recusa o campo %s e não altera nenhum objeto", (extra, field) => {
    const parsed = parseJson(text(extra));
    if (!parsed.ok) throw new Error("o texto deveria ser lido");
    const before = Object.getOwnPropertyNames(Object.prototype);
    expect(validateProject(parsed.value)).toMatchObject({
      ok: false,
      outcome: "invalid",
      issues: [{ code: "schema.unexpected_field", field }],
    });
    expect(Object.getOwnPropertyNames(Object.prototype)).toEqual(before);
    expect({}).not.toHaveProperty("polluted");
  });

  it.each(["__proto__", "constructor", "toString", "hasOwnProperty"])(
    "o identificador %s é um texto como outro",
    (id) => {
      const renamed = JSON.parse(
        JSON.stringify(rectangularRoom.project).replaceAll(
          '"south"',
          `"${id}"`,
        ),
      ) as unknown;
      expect(validateProject(renamed).ok).toBe(true);
    },
  );
});

describe("quantidades (SEC-002, SEC-003)", () => {
  it.each([
    ["walls", MAX_WALLS],
    ["rooms", MAX_ROOMS],
    ["openings", MAX_OPENINGS],
    ["virtualBoundaries", MAX_VIRTUAL_BOUNDARIES],
    ["dimensions", MAX_DIMENSIONS],
  ])("%s: aceita até %i", (field, maximum) => {
    const items = (count: number) => ({ [field]: new Array(count).fill(0) });
    expect(checkCollections(items(maximum))).toEqual([]);
    expect(checkCollections(items(maximum + 1))).toMatchObject([
      {
        code: "limit.exceeded",
        entity: "project",
        field,
        details: { count: maximum + 1, maximum },
      },
    ]);
  });

  it("confere as faces de cada ambiente", () => {
    const room = (count: number) => ({
      id: "r",
      walls: new Array(count).fill(0),
    });
    expect(
      checkCollections({ rooms: [room(MAX_FACES_PER_ROOM), room(401)] }),
    ).toMatchObject([
      {
        code: "limit.exceeded",
        entity: "room",
        entityId: "r",
        field: "rooms[1].walls",
        details: { count: 401, maximum: 400 },
      },
    ]);
  });

  it("vem antes do schema: 201 paredes malformadas dão um só erro", () => {
    expect(
      validateProject({
        ...rectangularRoom.project,
        walls: new Array(201).fill(null),
      }),
    ).toMatchObject({
      outcome: "invalid",
      issues: [{ code: "limit.exceeded", field: "walls" }],
      truncated: false,
    });
  });

  it.each([null, 1, "a", [], { walls: "a" }, { rooms: [null, { walls: 1 }] }])(
    "deixa a forma de %j para o schema",
    (input) => {
      expect(checkCollections(input)).toEqual([]);
    },
  );
});
