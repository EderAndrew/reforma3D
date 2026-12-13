import { analyzeProject } from "@repo/geometry/analysis";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { describe, expect, it } from "vitest";

import { formatArea, formatLength, formatRoomCount } from "./format";

// Espaço que não quebra linha entre o número e a unidade.
const NBSP = "\u00a0";

describe("formatArea", () => {
  it("mostra metros quadrados com vírgula e duas casas", () => {
    expect(formatArea(12_345_678)).toBe(`12,35${NBSP}m²`);
    expect(formatArea(20_000_000)).toBe(`20,00${NBSP}m²`);
    expect(formatArea(1_234_560_000)).toBe(`1.234,56${NBSP}m²`);
  });

  it("mostra os 59,62 m² da casa de referência", () => {
    const { totalUsableArea } = analyzeProject(referenceHouse.project);
    if (!totalUsableArea.complete) throw new Error("total parcial");
    expect(formatArea(totalUsableArea.usableAreaMm2)).toBe(`59,62${NBSP}m²`);
  });

  it("não apresenta como zero uma área que não existe", () => {
    expect(formatArea(null)).toBe("Não calculada");
    expect(formatArea(Number.NaN)).toBe("Não calculada");
  });
});

describe("formatLength", () => {
  it("mostra metros com duas casas, e os milímetros quando existem", () => {
    expect(formatLength(5050)).toBe(`5,05${NBSP}m`);
    expect(formatLength(50)).toBe(`0,05${NBSP}m`);
    expect(formatLength(4992)).toBe(`4,992${NBSP}m`);
    expect(formatLength(12_345.6)).toBe(`12,346${NBSP}m`);
  });

  it("não apresenta como zero um comprimento que não existe", () => {
    expect(formatLength(Number.NaN)).toBe("Não calculado");
  });
});

describe("formatRoomCount", () => {
  it("concorda com a quantidade", () => {
    expect(formatRoomCount(0)).toBe("Nenhum ambiente");
    expect(formatRoomCount(1)).toBe("1 ambiente");
    expect(formatRoomCount(5)).toBe("5 ambientes");
  });
});
