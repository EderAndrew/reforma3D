import { describe, expect, it } from "vitest";
import {
  collectIssues,
  createIssue,
  ISSUE_CODES,
  type IssueCategory,
  type IssueCode,
} from "./issues.ts";

/** Copiado à mão de `contracts/errors.md`. Mudar ou remover um código é quebra de contrato. */
const CONTRACT: Record<IssueCategory, string[]> = {
  syntax: ["json.invalid"],
  structural: [
    "schema.missing_version",
    "schema.unsupported_version",
    "schema.missing_field",
    "schema.invalid_type",
    "schema.invalid_value",
    "schema.unexpected_field",
    "schema.not_plain_data",
    "schema.circular_reference",
    "number.not_finite",
    "entity.duplicate_id",
  ],
  limit: ["limit.exceeded"],
  semantic: [
    "measurement.unknown",
    "wall.invalid_thickness",
    "wall.invalid_height",
    "wall.invalid_base_elevation",
    "opening.invalid_size",
    "opening.invalid_elevation",
    "opening.invalid_offset",
    "opening.elevation_not_zero",
    "opening.virtual_boundary_host",
    "virtual_boundary.same_room",
    "dimension.invalid_value",
  ],
  referential: ["reference.not_found"],
  geometric: [
    "segment.zero_length",
    "polygon.too_few_points",
    "polygon.repeated_points",
    "polygon.self_intersecting",
    "polygon.zero_area",
    "wall.too_short",
    "wall.duplicate",
    "wall.overlap",
    "wall.body_overlap",
    "junction.ambiguous",
    "junction.misaligned",
    "room.boundary_open",
    "room.boundary_mismatch",
    "room.boundary_ambiguous",
    "room.degenerate",
    "room.overlap",
    "virtual_boundary.zero_length",
    "virtual_boundary.duplicate",
    "virtual_boundary.dangling",
    "virtual_boundary.overlaps_wall",
    "virtual_boundary.overlaps_virtual",
    "virtual_boundary.crossing",
    "virtual_boundary.room_mismatch",
    "opening.out_of_bounds",
    "opening.overlap",
    "opening.junction_conflict",
    "dimension.ambiguous_reference",
  ],
  unsupported: ["junction.angle_unsupported", "room.hole_unsupported"],
  dimensional: ["dimension.divergent", "dimension.conflict"],
};

describe("createIssue", () => {
  it("devolve todos os campos do contrato", () => {
    expect(
      createIssue({
        code: "wall.too_short",
        entity: "wall",
        entityId: "w1",
        field: "walls[0].end",
        details: { lengthMm: 4, minimumMm: 10 },
      }),
    ).toEqual({
      code: "wall.too_short",
      category: "geometric",
      entity: "wall",
      entityId: "w1",
      field: "walls[0].end",
      message: "A parede é mais curta que o mínimo aceito.",
      details: { lengthMm: 4, minimumMm: 10 },
    });
  });

  it("usa null e detalhes vazios quando não há o que informar", () => {
    expect(createIssue({ code: "json.invalid", entity: "project" })).toEqual({
      code: "json.invalid",
      category: "syntax",
      entity: "project",
      entityId: null,
      field: null,
      message: "O texto não é um JSON válido.",
      details: {},
    });
  });

  it("conhece exatamente os códigos do contrato, cada um na sua categoria", () => {
    const byCategory: Record<string, string[]> = {};
    for (const code of ISSUE_CODES) {
      const { category } = createIssue({ code, entity: "project" });
      (byCategory[category] ??= []).push(code);
    }
    for (const codes of Object.values(byCategory)) codes.sort();
    const expected = Object.fromEntries(
      Object.entries(CONTRACT).map(([key, codes]) => [key, codes.toSorted()]),
    );
    expect(byCategory).toEqual(expected);
  });

  it("tem uma mensagem própria e completa para cada código", () => {
    const messages = ISSUE_CODES.map(
      (code) => createIssue({ code, entity: "project" }).message,
    );
    expect(new Set(messages).size).toBe(ISSUE_CODES.length);
    for (const message of messages) expect(message).toMatch(/^\p{Lu}.+\.$/u);
  });

  it("corta em 64 caracteres todo texto vindo da entrada", () => {
    const exact = "a".repeat(64);
    const long = `${exact}b`;
    const issue = createIssue({
      code: "schema.unexpected_field",
      entity: "wall",
      entityId: long,
      field: long,
      details: { received: long, ids: [long, "curto"], count: 65 },
    });
    expect(issue.entityId).toBe(exact);
    expect(issue.field).toBe(exact);
    expect(issue.details).toEqual({
      received: exact,
      ids: [exact, "curto"],
      count: 65,
    });
    expect(
      createIssue({ code: "wall.overlap", entity: "wall", entityId: exact })
        .entityId,
    ).toBe(exact);
  });

  it("não deixa metade de um caractere composto no corte", () => {
    const issue = createIssue({
      code: "schema.invalid_value",
      entity: "project",
      details: { received: `${"a".repeat(63)}😀` },
    });
    expect(issue.details.received).toBe("a".repeat(63));
  });

  it("não altera nem compartilha a entrada e não expõe stack", () => {
    const ids = Object.freeze(["w2", "w1"]);
    const details = Object.freeze({ ids });
    const issue = createIssue({
      code: "wall.overlap",
      entity: "wall",
      details,
    });
    expect(issue.details).not.toBe(details);
    expect(issue.details).toEqual({ ids: ["w2", "w1"] });
    expect(issue).not.toBeInstanceOf(Error);
    expect(Object.keys(issue)).not.toContain("stack");
  });
});

describe("collectIssues", () => {
  const issue = (
    code: IssueCode,
    entity: "project" | "wall" | "room" | "dimension" = "wall",
    entityId: string | null = "w1",
    field: string | null = null,
    details: Record<string, number> = {},
  ) => createIssue({ code, entity, entityId, field, details });

  const ordered = [
    issue("json.invalid", "project", null),
    issue("limit.exceeded", "project", null),
    issue("entity.duplicate_id", "wall"),
    issue("wall.invalid_height", "wall"),
    issue("reference.not_found", "room", "r1"),
    issue("wall.overlap", "wall", null),
    issue("wall.duplicate", "wall", "w1"),
    issue("wall.overlap", "wall", "w1", "walls[0]"),
    issue("wall.overlap", "wall", "w1", "walls[1]", { distanceMm: 1 }),
    issue("wall.overlap", "wall", "w1", "walls[1]", { distanceMm: 2 }),
    issue("wall.duplicate", "wall", "w2"),
    issue("room.degenerate", "room", "r1"),
    issue("room.hole_unsupported", "room", "r1"),
    issue("dimension.divergent", "dimension", "d1"),
  ];

  it("ordena por nível, entidade, identificador, código, campo e detalhes", () => {
    expect(collectIssues(ordered.toReversed())).toEqual({
      issues: ordered,
      truncated: false,
    });
  });

  it("não depende da ordem recebida nem a altera", () => {
    const shuffled = Object.freeze([
      ...ordered.filter((_, index) => index % 2 === 1),
      ...ordered.filter((_, index) => index % 2 === 0),
    ]);
    const before = [...shuffled];
    expect(collectIssues(shuffled).issues).toEqual(ordered);
    expect(shuffled).toEqual(before);
  });

  it.each([
    [0, 0, false],
    [100, 100, false],
    [101, 100, true],
  ])("com %i erros devolve %i e truncated %s", (count, kept, truncated) => {
    const issues = Array.from({ length: count }, (_, index) =>
      issue("wall.too_short", "wall", `w${String(index).padStart(3, "0")}`),
    );
    const result = collectIssues(issues.toReversed());
    expect(result.truncated).toBe(truncated);
    expect(result.issues).toEqual(issues.slice(0, kept));
  });
});
