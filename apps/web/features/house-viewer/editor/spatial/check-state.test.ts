import { openHouse } from "@repo/editor/house";
import { furnishedHouse } from "@repo/furniture/fixtures";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import {
  analyzeSpace,
  sameSpatialInput,
  type SpatialInput,
} from "@repo/spatial-validation/analyze";
import { describe, expect, it } from "vitest";

import {
  analysisOf,
  needsAnalysis,
  situationOf,
  type CurrentHouse,
  type SpatialCheck,
} from "./check-state";

/**
 * As transições da "Situação na tela" (SPEC-006, data-model.md, SEC-009, FR-123, FR-126, FR-180 a FR-183, EC-45,
 * EC-46, EC-64, EC-65).
 */
const opened = openHouse(
  JSON.parse(JSON.stringify(referenceHouse.project)),
  undefined,
  furnishedHouse.objects.map(({ object }) => object),
);
if (!opened.ok) throw new Error(opened.reason);
const { project, analysis, objects } = opened.house;

const check: SpatialCheck = { analyzeSpace, sameSpatialInput };
const failing: SpatialCheck = {
  sameSpatialInput,
  analyzeSpace: () => {
    throw new Error("falha simulada");
  },
};

const current = (
  input: Partial<SpatialInput> = {},
  openedCount = 1,
): CurrentHouse => ({
  openedCount,
  input: { project, analysis, objects, ...input },
});

const moved = () =>
  current({
    objects: objects.map((object, index) =>
      index === 0 ? { ...object, position: { xMm: 1234, yMm: 1234 } } : object,
    ),
  });

describe("situationOf", () => {
  it("antes de o pacote chegar, e antes do primeiro relatório, está em andamento", () => {
    expect(situationOf(null, current(), false, null)).toEqual({
      status: "running",
    });
    expect(situationOf(null, current(), false, check)).toEqual({
      status: "running",
    });
  });

  it("com o relatório da casa atual, está pronta", () => {
    const checked = analysisOf(current(), check);
    expect(situationOf(checked, current(), false, check)).toEqual({
      status: "complete",
      report: analyzeSpace(current().input),
    });
  });

  it("o relatório de uma entrada antiga nunca é mostrado", () => {
    const checked = analysisOf(current(), check);
    expect(situationOf(checked, moved(), false, check)).toEqual({
      status: "running",
    });
    // Nem durante um arraste: não há números da casa atual.
    expect(situationOf(checked, moved(), true, check)).toEqual({
      status: "running",
    });
  });

  it("uma mudança que não é espacial mantém o relatório", () => {
    const checked = analysisOf(current(), check);
    const renamed = current({
      objects: objects.map((object) => ({ ...object, name: "Outro nome" })),
    });
    expect(situationOf(checked, renamed, false, check).status).toBe("complete");
    expect(needsAnalysis(checked, renamed, check)).toBe(false);
  });

  it("outra casa descarta o relatório, mesmo com a mesma geometria", () => {
    const checked = analysisOf(current(), check);
    const other = current({}, 2);
    expect(situationOf(checked, other, false, check)).toEqual({
      status: "running",
    });
    expect(needsAnalysis(checked, other, check)).toBe(true);
  });

  it("durante uma edição, os números são os de antes, e cancelar os devolve sem análise", () => {
    const checked = analysisOf(current(), check);
    expect(situationOf(checked, current(), true, check).status).toBe("editing");
    expect(situationOf(checked, current(), false, check).status).toBe(
      "complete",
    );
    expect(needsAnalysis(checked, current(), check)).toBe(false);
  });

  it("uma falha deixa a conferência indisponível, sem repetir sozinha", () => {
    const checked = analysisOf(current(), failing);
    expect(situationOf(checked, current(), false, failing)).toEqual({
      status: "unavailable",
    });
    expect(needsAnalysis(checked, current(), failing)).toBe(false);
    // "Tentar de novo" esquece a falha.
    expect(needsAnalysis(null, current(), check)).toBe(true);
    // Uma alteração da casa também tenta de novo.
    expect(needsAnalysis(checked, moved(), check)).toBe(true);
  });

  it("um elemento sem análise deixa a situação incompleta", () => {
    const partial: SpatialCheck = {
      sameSpatialInput,
      analyzeSpace: (input) => ({
        ...analyzeSpace(input),
        status: "incomplete",
      }),
    };
    const checked = analysisOf(current(), partial);
    expect(situationOf(checked, current(), false, partial).status).toBe(
      "incomplete",
    );
  });
});
