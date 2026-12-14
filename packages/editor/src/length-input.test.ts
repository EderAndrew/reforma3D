import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { parseMeters } from "./length-input.ts";

describe("parseMeters: o que a pessoa digita vira milímetros inteiros (FR-045)", () => {
  it.each([
    ["2,75", 2750],
    ["2.75", 2750],
    ["2", 2000],
    ["0,001", 1],
    ["3,975", 3975],
    ["  2,75  ", 2750],
    ["2,75\n", 2750],
    ["2,5", 2500],
    ["2,50", 2500],
    ["0", 0],
    // Um separador só, com três casas: é decimal, nunca milhar (EC-14).
    ["1.500", 1500],
    ["1,500", 1500],
    // Dígitos de 0,1 + 0,2 que a conta binária erra.
    ["0,3", 300],
    ["1,005", 1005],
    ["4,35", 4350],
  ])("%j → %d mm", (text, expected) => {
    expect(parseMeters(text)).toEqual({ ok: true, valueMm: expected });
  });

  it.each([
    ["1.234,5", "dois separadores, o que seria milhar (EC-14)"],
    ["1,234.5", "dois separadores"],
    ["1.234.567", "dois separadores"],
    ["2,7501", "quatro casas (EC-15)"],
    ["2.7501", "quatro casas"],
    ["-2,75", "sinal"],
    ["+2,75", "sinal"],
    ["2e3", "expoente"],
    ["2E3", "expoente"],
    ["1e-3", "expoente"],
    ["NaN", "NaN"],
    ["Infinity", "infinito"],
    ["", "vazio"],
    ["   ", "só espaços"],
    ["abc", "texto"],
    ["2,75 m", "unidade"],
    ["2 75", "espaço no meio"],
    ["2,", "separador sem casas"],
    [",75", "separador sem inteiro"],
    ["0x10", "hexadecimal"],
    ["2,7,5", "dois separadores"],
    ["２,７５", "dígitos de outro alfabeto"],
    ["٢,٧٥", "dígitos arábico-índicos"],
  ])("recusa %j (%s)", (text) => {
    expect(parseMeters(text)).toEqual({ ok: false });
  });

  it("recusa um texto de milhares de caracteres sem percorrê-lo (SEC-001)", () => {
    expect(parseMeters("1".repeat(5000))).toEqual({ ok: false });
    expect(parseMeters(`2,${"7".repeat(5000)}`)).toEqual({ ok: false });
    expect(parseMeters(" ".repeat(5000) + "2")).toEqual({ ok: false });
  });

  it("recusa um número grande demais para ser milímetro exato", () => {
    expect(parseMeters("99999999999999999999")).toEqual({ ok: false });
  });

  it("o valor de qualquer texto aceito é inteiro e seguro", () => {
    fc.assert(
      fc.property(fc.string(), (text) => {
        const result = parseMeters(text);
        if (result.ok) {
          expect(Number.isSafeInteger(result.valueMm)).toBe(true);
          expect(result.valueMm).toBeGreaterThanOrEqual(0);
        }
      }),
      { numRuns: 500 },
    );
  });

  it("metros com até três casas voltam exatamente em milímetros, sem erro binário", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 999_999 }), (mm) => {
        const meters = Math.floor(mm / 1000);
        const rest = String(mm % 1000).padStart(3, "0");
        expect(parseMeters(`${String(meters)},${rest}`)).toEqual({
          ok: true,
          valueMm: mm,
        });
        expect(parseMeters(`${String(meters)}.${rest}`)).toEqual({
          ok: true,
          valueMm: mm,
        });
      }),
    );
  });
});
