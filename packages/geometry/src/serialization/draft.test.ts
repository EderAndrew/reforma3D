import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  buildDimension,
  buildOpening,
  buildProject,
  buildRoom,
  buildWall,
} from "../fixtures/build.ts";
import { unfinishedHouse } from "../fixtures/draft.ts";
import { rectangularRoom } from "../fixtures/rooms.ts";
import type { Issue, IssueList } from "../issues.ts";
import { MAX_JSON_LENGTH, MAX_WALLS } from "../limits.ts";
import type { Draft, Project } from "../project/types.ts";
import { areEquivalent } from "./equivalence.ts";
import {
  deserializeDraft,
  deserializeProject,
  serializeDraft,
  serializeProject,
} from "./serialize.ts";
import { validateDraft, validateProject } from "./validate.ts";

const UNKNOWN = { value: null, source: null, status: "unknown" } as const;
const { draft, expected } = unfinishedHouse;

type Outcome<T> =
  | { readonly ok: true; readonly value: T }
  | ({ readonly ok: false } & IssueList);

function unwrap<T>(result: Outcome<T>): T {
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.value;
}
const issuesOf = (result: Outcome<unknown>): readonly Issue[] =>
  result.ok ? [] : result.issues;
const write = (value: Draft): string => unwrap(serializeDraft(value));
const read = (text: string): Draft => unwrap(deserializeDraft(text));
/** Como o consumidor pede a validação completa. */
const promote = (value: Draft) => ({ ...value, kind: "project" });

describe("Fixture L (FR-107, FR-134, SC-019)", () => {
  it("volta com todas as entidades e valores, e continua rascunho", () => {
    const copy = structuredClone(draft);
    const text = write(draft);
    const restored = read(text);
    expect(restored).toEqual(draft);
    expect(restored.kind).toBe("draft");
    expect(areEquivalent(restored, draft)).toBe(true);
    expect(write(restored)).toBe(text);
    expect(draft).toEqual(copy);
  });

  it("gravar não informa os problemas, e a validação completa informa todos", () => {
    expect(serializeDraft(draft).ok).toBe(true);
    const result = validateProject(promote(draft));
    expect(result).toMatchObject({ ok: false, outcome: "invalid" });
    expect(
      issuesOf(result)
        .map(({ code, entityId }) => [code, entityId])
        .sort(),
    ).toEqual(expected.problems);
  });

  it("devolve uma cópia", () => {
    const result = unwrap(validateDraft(draft));
    expect(result).toEqual(draft);
    expect(result).not.toBe(draft);
    expect(result.walls).not.toBe(draft.walls);
  });
});

describe("um rascunho nunca vale como projeto (FR-108)", () => {
  const complete: Draft = { ...rectangularRoom.project, kind: "draft" };

  it("cada leitura recusa a marca da outra", () => {
    const wrongMark = {
      ok: false,
      issues: [{ code: "schema.invalid_value", field: "kind" }],
    };
    expect(deserializeProject(write(complete))).toMatchObject({
      ...wrongMark,
      outcome: "invalid",
    });
    const projectText = unwrap(serializeProject(rectangularRoom.project));
    expect(deserializeDraft(projectText)).toMatchObject(wrongMark);
  });

  it("cada gravação também, mesmo com o tipo errado forçado", () => {
    expect(serializeProject(complete as unknown as Project).ok).toBe(false);
    expect(serializeDraft(rectangularRoom.project as unknown as Draft).ok).toBe(
      false,
    );
  });

  it("só vira projeto com a troca da marca e a validação completa", () => {
    const restored = read(write(complete));
    expect(validateProject(restored).ok).toBe(false);
    expect(unwrap(validateProject(promote(restored)))).toEqual(
      rectangularRoom.project,
    );
  });

  it("trocar a marca de um rascunho com erro não basta", () => {
    expect(deserializeProject(JSON.stringify(promote(draft)))).toMatchObject({
      ok: false,
      outcome: "invalid",
    });
  });
});

describe("dados inconsistentes são preservados (EC-28, EC-56, EC-58)", () => {
  const [south, east, north, west] = rectangularRoom.project.walls;
  if (!south || !east || !north || !west) throw new Error("fixture incompleta");
  const base: Draft = { ...rectangularRoom.project, kind: "draft" };

  it.each<[string, Partial<Draft>, Issue["code"]]>([
    [
      "ambiente aberto",
      {
        walls: [south, east, north],
        rooms: [
          buildRoom("room", "Sala", { left: ["south", "east", "north"] }),
        ],
      },
      "room.boundary_open",
    ],
    [
      "ambiente com parede inexistente",
      { walls: [south, east, north] },
      "reference.not_found",
    ],
    [
      "ambientes sobrepostos",
      {
        rooms: [...base.rooms, ...base.rooms.map((r) => ({ ...r, id: "r2" }))],
      },
      "room.overlap",
    ],
    [
      "abertura em parede inexistente",
      {
        openings: [
          buildOpening("door", "door", "ghost", {
            offsetMm: 100,
            widthMm: 800,
            heightMm: 2100,
          }),
        ],
      },
      "reference.not_found",
    ],
    [
      "porta com elevação, sem correção (EC-62)",
      {
        openings: [
          buildOpening("door", "door", "south", {
            offsetMm: 575,
            widthMm: 800,
            heightMm: 2100,
            elevationMm: -50,
          }),
        ],
      },
      "opening.elevation_not_zero",
    ],
    [
      "ponto desconhecido",
      { walls: [{ ...south, start: UNKNOWN }, east, north, west] },
      "measurement.unknown",
    ],
    [
      "espessura negativa",
      {
        walls: [
          { ...south, thickness: { ...south.thickness, value: -150 } },
          east,
          north,
          west,
        ],
      },
      "wall.invalid_thickness",
    ],
    [
      "cota de valor zero",
      { dimensions: [buildDimension("d", "left:west", "left:east", 0)] },
      "dimension.invalid_value",
    ],
    [
      "cota entre paredes inexistentes",
      { dimensions: [buildDimension("d", "left:a", "right:b", 4000)] },
      "reference.not_found",
    ],
  ])("%s", (_, changes, code) => {
    const input = { ...base, ...changes };
    expect(read(write(input))).toEqual(input);
    const codes = issuesOf(validateProject(promote(input))).map(
      (issue) => issue.code,
    );
    expect(new Set(codes)).toEqual(new Set([code]));
  });

  it("um rascunho em que só faltam medidas é incompleto ao pedir a validação", () => {
    const input: Draft = {
      ...base,
      walls: [{ ...south, height: UNKNOWN }, east, north, west],
    };
    expect(read(write(input)).walls[0]?.height).toEqual(UNKNOWN);
    expect(validateProject(promote(input))).toMatchObject({
      ok: false,
      outcome: "incomplete",
    });
  });

  it("um rascunho vazio é aceito", () => {
    const empty: Draft = { ...buildProject("p", "Novo", []), kind: "draft" };
    expect(read(write(empty))).toEqual(empty);
  });

  it("mais de 1.000 junções não impedem salvar", () => {
    const lines = Array.from({ length: 40 }, (_, index) => index * 1000);
    const input: Draft = {
      ...buildProject("p", "Malha", [
        ...lines.map((y) =>
          buildWall(`h${String(y)}`, [-500, y], [39_500, y], 100),
        ),
        ...lines.map((x) =>
          buildWall(`v${String(x)}`, [x, -500], [x, 39_500], 100),
        ),
      ]),
      kind: "draft",
    };
    expect(read(write(input))).toEqual(input);
    expect(validateProject(promote(input))).toMatchObject({
      ok: false,
      outcome: "invalid",
      issues: [{ code: "limit.exceeded" }],
    });
  });
});

describe("sem a estrutura mínima, nada é salvo nem lido (EC-57, FR-106)", () => {
  const [first, second, ...others] = draft.walls;
  if (!first || !second) throw new Error("fixture incompleta");

  it.each<[string, object, object]>([
    [
      "campo inesperado",
      { ...draft, areaMm2: 20_000_000 },
      { code: "schema.unexpected_field", field: "areaMm2" },
    ],
    [
      "campo inesperado dentro de uma parede",
      { ...draft, walls: [{ ...first, color: "azul" }, second, ...others] },
      { code: "schema.unexpected_field", field: "walls[0].color" },
    ],
    [
      "campo que falta",
      { ...draft, dimensions: undefined },
      { code: "schema.missing_field", field: "dimensions" },
    ],
    [
      "versão desconhecida",
      { ...draft, schemaVersion: 2 },
      { code: "schema.unsupported_version", field: "schemaVersion" },
    ],
    [
      "medida desconhecida com valor",
      {
        ...draft,
        walls: [
          { ...first, height: { ...UNKNOWN, value: 2700 } },
          second,
          ...others,
        ],
      },
      { code: "schema.invalid_type", field: "walls[0].height.value" },
    ],
    [
      "paredes demais",
      {
        ...draft,
        walls: Array.from({ length: MAX_WALLS + 1 }, (_, index) => ({
          ...first,
          id: `w${String(index)}`,
        })),
      },
      {
        code: "limit.exceeded",
        field: "walls",
        details: { count: MAX_WALLS + 1 },
      },
    ],
    [
      "coordenada acima do limite",
      {
        ...draft,
        walls: [
          { ...first, start: { ...first.start, value: { x: 1e6, y: 0 } } },
          second,
          ...others,
        ],
      },
      { code: "limit.exceeded", field: "walls[0].start.value.x" },
    ],
  ])("%s", (_, input, issue) => {
    for (const result of [
      validateDraft(input),
      serializeDraft(input as Draft),
      deserializeDraft(JSON.stringify(input)),
    ]) {
      expect(result).toMatchObject({ ok: false, issues: [issue] });
      expect(result).not.toHaveProperty("value");
    }
  });

  it("identificador repetido: todas as ocorrências, sem renomear (EC-29)", () => {
    const input: Draft = {
      ...draft,
      walls: [first, second, ...others, { ...second, id: first.id }, first],
      openings: draft.openings.map((opening) => ({ ...opening, id: "same" })),
    };
    const last = draft.walls.length;
    for (const result of [
      validateDraft(input),
      serializeDraft(input),
      deserializeDraft(JSON.stringify(input)),
    ])
      expect(
        issuesOf(result).map(({ code, entityId, details }) => [
          code,
          entityId,
          details.fields,
        ]),
      ).toEqual([
        [
          "entity.duplicate_id",
          first.id,
          [
            "walls[0].id",
            `walls[${String(last)}].id`,
            `walls[${String(last + 1)}].id`,
          ],
        ],
        ["entity.duplicate_id", "same", ["openings[0].id", "openings[1].id"]],
      ]);
  });

  it("valor não finito, em memória e no texto", () => {
    const issue = { code: "number.not_finite", field: "walls[0].height.value" };
    expect(
      serializeDraft({
        ...draft,
        walls: [
          { ...first, height: { ...first.height, value: Number.NaN } } as never,
          second,
          ...others,
        ],
      }),
    ).toMatchObject({ ok: false, issues: [issue] });
    expect(
      deserializeDraft(write(draft).replace("2700", "1e999")),
    ).toMatchObject({ ok: false, issues: [issue] });
  });

  it("as barreiras antes do schema valem para rascunhos", () => {
    expect(issuesOf(deserializeDraft("{"))).toMatchObject([
      { code: "json.invalid" },
    ]);
    expect(
      issuesOf(deserializeDraft(" ".repeat(MAX_JSON_LENGTH + 1))),
    ).toMatchObject([{ code: "limit.exceeded" }]);
    const cyclic: Record<string, unknown> = { ...draft };
    cyclic.rooms = [cyclic];
    expect(issuesOf(validateDraft(cyclic))).toMatchObject([
      { code: "schema.circular_reference" },
    ]);
    for (const input of [null, undefined, 1, "draft", []])
      expect(validateDraft(input).ok).toBe(false);
  });

  it("um rascunho grande demais para a leitura não é gravado", () => {
    const walls = Array.from({ length: 200 }, (_, index) =>
      buildWall(
        `w${String(index).padStart(3, "0")}${"\u0001".repeat(60)}`,
        [0, index * 400],
        [1000, index * 400],
        100,
      ),
    );
    const left = walls.map(({ id }) => id);
    const rooms = Array.from({ length: 20 }, (_, index) =>
      buildRoom(`r${String(index)}`, "Sala", { left }),
    );
    const input: Draft = {
      ...buildProject("p", "Textos longos", walls, rooms),
      kind: "draft",
    };
    expect(validateDraft(input).ok).toBe(true);
    expect(issuesOf(serializeDraft(input))).toMatchObject([
      { code: "limit.exceeded", details: { maximum: MAX_JSON_LENGTH } },
    ]);
  });
});

// O JSON não distingue −0 de 0, que são a mesma medida.
const finite = fc
  .double({ noNaN: true, noDefaultInfinity: true })
  .map((value) => value + 0);
const coordinate = fc
  .double({ min: -100_000, max: 100_000, noNaN: true })
  .map((value) => value + 0);

const measureOf = <T>(value: fc.Arbitrary<T>) =>
  fc.oneof(
    fc.record({
      value,
      source: fc.constantFrom("plan", "user", "inferred", "derived"),
      status: fc.constantFrom("confirmed", "unconfirmed"),
    }),
    fc.constant(UNKNOWN),
  );
const length = measureOf(finite);
const point = measureOf(fc.record({ x: coordinate, y: coordinate }));
/** Poucos nomes, para as referências ora existirem, ora não. Inclui nomes que são armadilhas em objetos. */
const id = fc.oneof(
  fc.constantFrom("a", "b", "c", "constructor", "__proto__", "ç\u0000"),
  fc.string({ minLength: 1, maxLength: 64 }),
);
const name = fc.string({ minLength: 1, maxLength: 100 });
const face = fc.record({ wallId: id, side: fc.constantFrom("left", "right") });
const listOf = <T extends { id: string }>(item: fc.Arbitrary<T>) =>
  fc.uniqueArray(item, { maxLength: 6, selector: (entity) => entity.id });

const anyDraft: fc.Arbitrary<Draft> = fc.record({
  schemaVersion: fc.constant(1 as const),
  kind: fc.constant("draft" as const),
  id,
  name,
  unit: fc.constant("mm" as const),
  walls: listOf(
    fc.record({
      id,
      start: point,
      end: point,
      thickness: length,
      height: length,
      baseElevation: length,
    }),
  ),
  rooms: listOf(
    fc.record({
      id,
      name,
      walls: fc.uniqueArray(face, {
        maxLength: 6,
        selector: ({ wallId, side }) => `${side}:${wallId}`,
      }),
    }),
  ),
  openings: listOf(
    fc.record({
      id,
      type: fc.constantFrom("door", "window", "passage"),
      wallId: id,
      offset: length,
      width: length,
      height: length,
      elevation: length,
    }),
  ),
  virtualBoundaries: listOf(
    fc.record({ id, start: point, end: point, roomIds: fc.tuple(id, id) }),
  ),
  dimensions: listOf(
    fc.record({
      id,
      from: face,
      to: face,
      value: finite,
      source: fc.constantFrom("plan", "user", "inferred"),
      status: fc.constantFrom("confirmed", "unconfirmed"),
    }),
  ),
});

describe("ida e volta de rascunhos gerados (FR-107, FR-142)", () => {
  it("nenhum valor muda, e o rascunho nunca vira projeto", () => {
    fc.assert(
      fc.property(anyDraft, (value) => {
        const text = write(value);
        const restored = read(text);
        expect(restored).toEqual(value);
        expect(areEquivalent(restored, value)).toBe(true);
        expect(write(restored)).toBe(text);
        expect(validateProject(restored).ok).toBe(false);
      }),
      { seed: 11, numRuns: 500 },
    );
  });
});
