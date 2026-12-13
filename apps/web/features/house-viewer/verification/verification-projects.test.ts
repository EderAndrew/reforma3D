import { openProject } from "@repo/renderer/open-project";
import { describe, expect, it } from "vitest";

import { defaultProject } from "./default-project";
import { VERIFICATION_GROUPS } from "./verification-projects";

/** As casas de teste são as que o V9 precisa abrir (FR-162). A situação de cada G é conferida na página e no renderer. */
const all = VERIFICATION_GROUPS.flatMap(({ projects }) => projects);

const kindsOf = (group: number) =>
  VERIFICATION_GROUPS[group]?.projects.map(
    ({ project }) => openProject(project).kind,
  );

describe("casas de teste", () => {
  it("identificadores e nomes não se repetem, e a Fixture F está na lista", () => {
    expect(new Set(all.map(({ id }) => id)).size).toBe(all.length);
    expect(new Set(all.map(({ label }) => label)).size).toBe(all.length);
    expect(all).toContain(defaultProject);
  });

  it("as do primeiro grupo aparecem", () => {
    expect(new Set(kindsOf(0))).toEqual(new Set(["ready"]));
  });

  it("as do segundo são a vazia, a incompleta e o rascunho", () => {
    expect(kindsOf(1)).toEqual(["ready", "incomplete", "draft"]);
  });

  it("as do terceiro são as 20 entradas de projeto da Fixture G, e nenhuma aparece", () => {
    expect(kindsOf(2)).toHaveLength(20);
    expect(kindsOf(2)).not.toContain("ready");
  });
});
