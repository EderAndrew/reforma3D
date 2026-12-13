import { unfinishedHouse } from "@repo/geometry/fixtures/draft";
import { invalidCases } from "@repo/geometry/fixtures/invalid";
import { rectangularRoom } from "@repo/geometry/fixtures/rooms";
import type { Issue } from "@repo/geometry/issues";
import { openProject, type OpenedProject } from "@repo/renderer/open-project";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ProjectStatus } from "./project-status";

/** Textos de specs/003-procedural-3d-rendering/contracts/ui-visualization.md § Textos por situação. */
const room = rectangularRoom.project;

const html = (opened: OpenedProject) =>
  renderToStaticMarkup(createElement(ProjectStatus, { opened }));

/** O texto de cada item da lista de problemas, sem marcação. */
const itemsOf = (markup: string) =>
  [...markup.matchAll(/<li[^>]*>(.*?)<\/li>/g)].map(([, item = ""]) =>
    item
      .replaceAll(/<[^>]+>/g, " ")
      .replaceAll(/\s+/g, " ")
      .trim(),
  );

const problem = (message: string, index = 0): Issue => ({
  code: "wall.too_short",
  category: "geometric",
  entity: "wall",
  entityId: `secret-${String(index)}`,
  field: `walls[${String(index)}].start`,
  message,
  details: { lengthMm: 1 },
});

const distinct = (count: number) =>
  Array.from({ length: count }, (_, index) =>
    problem(`Problema ${String(index + 1)}.`, index),
  );

const invalid = (issues: readonly Issue[], truncated = false) =>
  html({ kind: "invalid", issues, truncated });

describe("ProjectStatus: um texto por situação (FR-010)", () => {
  const island = invalidCases.find(
    ({ expected }) => expected.code === "room.hole_unsupported",
  );
  it.each([
    [
      "vazio",
      { ...room, walls: [], rooms: [] },
      "Casa sem paredes",
      "Este projeto ainda não tem paredes nem ambientes.",
    ],
    [
      "incompleto",
      {
        ...room,
        walls: room.walls.map((wall) => ({
          ...wall,
          height: { value: null, source: null, status: "unknown" },
        })),
      },
      "Faltam medidas",
      "Não é possível mostrar a casa sem todas as medidas das paredes e aberturas.",
    ],
    [
      "não suportado",
      island?.kind === "project" ? island.input : null,
      "Ainda não conseguimos mostrar esta casa",
      "O projeto usa um recurso que a visualização ainda não aceita.",
    ],
    [
      "rascunho",
      unfinishedHouse.draft,
      "Este projeto é um rascunho",
      "Ele precisa ser concluído e validado antes de aparecer em 3D.",
    ],
    [
      "inválido",
      {},
      "Este projeto tem problemas",
      "Não é possível mostrar a casa até que eles sejam corrigidos.",
    ],
  ])("%s", (_, input, title, text) => {
    const markup = html(openProject(input));

    expect(markup).toContain(title);
    expect(markup).toContain(text);
  });

  it("rascunho e casa vazia não listam problemas", () => {
    expect(itemsOf(html({ kind: "draft" }))).toEqual([]);
    expect(
      itemsOf(html(openProject({ ...room, walls: [], rooms: [] }))),
    ).toEqual([]);
  });
});

describe("ProjectStatus: lista de problemas", () => {
  it("mostra até 10 mensagens, sem falar em restantes", () => {
    const markup = invalid(distinct(10));

    expect(itemsOf(markup)).toHaveLength(10);
    expect(markup).not.toMatch(/mais|outros/i);
  });

  it("acima de 10, diz quantos problemas ficaram de fora", () => {
    expect(itemsOf(invalid(distinct(11)))).toHaveLength(10);
    expect(invalid(distinct(11))).toContain("Mais 1 problema.");
    expect(invalid(distinct(25))).toContain("Mais 15 problemas.");
  });

  it("uma mensagem repetida aparece uma vez, com a quantidade", () => {
    const repeated = Array.from({ length: 12 }, (_, index) =>
      problem("A parede é mais curta que o mínimo aceito.", index),
    );
    const markup = invalid([...repeated, problem("Há um só destes.")]);

    expect(itemsOf(markup)).toEqual([
      "A parede é mais curta que o mínimo aceito. (12 vezes)",
      "Há um só destes.",
    ]);
    expect(markup).not.toMatch(/Mais \d/);
  });

  it("com a lista cortada pelo Geometry Core, a quantidade é um mínimo", () => {
    expect(invalid(distinct(100), true)).toContain("Mais de 90 problemas.");
    const same = Array.from({ length: 100 }, () => problem("Igual."));
    expect(itemsOf(invalid(same, true))).toEqual([
      "Igual. (pelo menos 100 vezes)",
    ]);
    expect(invalid(same, true)).toContain("Pode haver outros problemas.");
  });

  it("não mostra código, campo nem identificador (SEC-008)", () => {
    expect(invalid(distinct(3))).not.toMatch(/wall|secret|start|lengthMm/);
  });
});
