import type { SpatialReport } from "@repo/spatial-validation/analyze";
import { describe, expect, it } from "vitest";

import type { Situation } from "./check-state";
import { summaryOf } from "./spatial-texts";

/**
 * Os textos do resumo (SPEC-006, contracts/ui-spatial.md § Resumo, FR-131, FR-138, FR-163, SC-023, EC-69). Enquanto só
 * móveis são conferidos, a ressalva do G-02 acompanha todo resumo.
 */

const report = (
  conflict: number,
  attention: number,
  info: number,
  unanalyzed: readonly string[] = [],
): SpatialReport => ({
  limits: "checked",
  status: unanalyzed.length === 0 ? "complete" : "incomplete",
  findings: [],
  counts: { conflict, attention, info },
  unanalyzed: unanalyzed.map((id) => ({ entity: "object", id })),
});

const ready = (value: SpatialReport): Situation => ({
  status: value.status,
  report: value,
});

const textOf = (situation: Situation, objectCount = 3) =>
  summaryOf(situation, objectCount, (id) => `Sofá "${id}"`);

describe("summaryOf", () => {
  it.each([
    [2, 1, "2 conflitos e 1 ponto de atenção."],
    [2, 0, "2 conflitos."],
    [1, 0, "1 conflito."],
    [0, 1, "1 ponto de atenção."],
    [0, 2, "2 pontos de atenção."],
    [0, 0, "Nenhum conflito encontrado no que o sistema confere."],
  ])(
    "%i conflitos e %i atenções: a quantidade zero não é escrita",
    (conflict, attention, sentence) => {
      expect(textOf(ready(report(conflict, attention, 0)))).toEqual({
        headline: sentence,
        details: [],
      });
    },
  );

  it("sem ambiente declarado, diz que os limites da casa não foram comparados (EC-36)", () => {
    expect(
      textOf(ready({ ...report(0, 0, 0), limits: "no-rooms" })).details,
    ).toEqual(["Não há ambientes para comparar os limites da casa."]);
  });

  it("as informações vêm à parte, com a quantidade", () => {
    expect(textOf(ready(report(1, 0, 4))).details).toEqual(["4 informações"]);
    expect(textOf(ready(report(0, 0, 1))).details).toEqual(["1 informação"]);
  });

  it("incompleta diz o mínimo encontrado e cita o que ficou de fora", () => {
    expect(textOf(ready(report(2, 0, 0, ["Sofá 2"])))).toEqual({
      headline: `Conferência incompleta: ao menos 2 conflitos.`,
      details: ['Não foi possível conferir: Sofá "Sofá 2"'],
    });
  });

  it("incompleta sem resultado nunca diz que não há conflito (SC-023)", () => {
    const text = textOf(ready(report(0, 0, 0, ["a"])));
    expect(text.headline).toBe(`Conferência incompleta.`);
    expect(JSON.stringify(text)).not.toMatch(/nenhum/i);
  });

  it("corta uma lista longa do que ficou de fora, sem esconder a quantidade", () => {
    const [detail] = textOf(
      ready(report(0, 0, 0, ["1", "2", "3", "4", "5", "6", "7"])),
    ).details;
    expect(detail).toBe(
      'Não foi possível conferir: Sofá "1", Sofá "2", Sofá "3", Sofá "4", Sofá "5" e mais 2',
    );
  });

  it("em edição, avisa e mantém os números de antes", () => {
    expect(textOf({ status: "editing", report: report(1, 0, 0) })).toEqual({
      headline:
        "Você está mudando a posição de um objeto. Estes números são de antes da mudança.",
      details: [`1 conflito.`],
    });
  });

  it("em andamento e indisponível", () => {
    expect(textOf({ status: "running" }).headline).toBe(`Conferindo o espaço…`);
    const failed = textOf({ status: "unavailable" });
    expect(failed.headline).toBe(
      `Não foi possível conferir o espaço. A casa e a gravação continuam normais.`,
    );
    expect(JSON.stringify(failed)).not.toMatch(/nenhum/i);
  });

  it("sem móveis, não há o que conferir (EC-69)", () => {
    expect(textOf({ status: "running" }, 0)).toEqual({
      headline: `Nada a conferir: a casa ainda não tem móveis.`,
      details: [],
    });
  });
});
