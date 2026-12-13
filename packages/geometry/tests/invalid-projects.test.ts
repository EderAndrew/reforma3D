import { describe, expect, it } from "vitest";
import {
  type InvalidCase,
  invalidCases,
} from "@repo/geometry/fixtures/invalid";
import type { IssueList, Result } from "@repo/geometry/issues";
import { validatePolygon } from "@repo/geometry/primitives";
import {
  deserializeProject,
  serializeProject,
} from "@repo/geometry/serialization";
import { validateProject } from "@repo/geometry/validation";
import type { Project } from "@repo/geometry/project";

/** Fixture G: specs/002-geometry-core/contracts/fixtures.md (FR-132, SC-003). */

const run = (item: InvalidCase): Result<unknown> => {
  switch (item.kind) {
    case "project":
      return validateProject(item.input);
    case "json":
      return deserializeProject(item.text);
    case "polygon":
      return validatePolygon(item.polygon);
  }
};

const issuesOf = (result: { ok: true } | ({ ok: false } & IssueList)) =>
  result.ok ? "aceito" : result.issues;

describe("Fixture G", () => {
  it("tem um caso por linha do contrato, com NaN em memória e no texto", () => {
    expect(invalidCases).toHaveLength(21);
    expect(new Set(invalidCases.map(({ name }) => name)).size).toBe(21);
  });

  it.each(invalidCases)(
    "$name: $expected.code, e nenhum outro erro",
    (item) => {
      const result = run(item);
      expect(issuesOf(result)).toMatchObject([item.expected]);
      if (item.kind !== "polygon")
        expect(result).toMatchObject({ outcome: "invalid", truncated: false });
    },
  );

  it.each(invalidCases.filter(({ kind }) => kind === "project"))(
    "$name: não é gravado, mesmo com o tipo de projeto",
    (item) => {
      if (item.kind !== "project") return;
      expect(issuesOf(serializeProject(item.input as Project))).toMatchObject([
        item.expected,
      ]);
    },
  );
});
