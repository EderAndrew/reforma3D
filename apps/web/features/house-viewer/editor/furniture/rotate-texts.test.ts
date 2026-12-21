import { describe, expect, it } from "vitest";

import {
  parseRotation,
  rotatedText,
  rotationRefusalText,
  turnHistoryLabel,
  understoodText,
} from "./rotate-texts";

/** O giro em texto (SPEC-005, US-005, FR-091, FR-092, EC-15, P-07). */
describe("parseRotation", () => {
  it.each([
    ["370", 370, 10],
    ["-90", -90, 270],
    ["−90", -90, 270],
    ["360", 360, 0],
    ["720", 720, 0],
    ["0", 0, 0],
    ["359", 359, 359],
    [" +45 ", 45, 45],
    ["45,0", 45, 45],
    ["45.00", 45, 45],
    ["999999999", 999999999, 279],
  ])("%s vira %i e é guardado como %i", (text, typedDeg, deg) => {
    expect(parseRotation(text)).toEqual({ ok: true, typedDeg, deg });
  });

  it.each(["45,5", "0.1", "-0,5"])("%s tem fração", (text) => {
    expect(parseRotation(text)).toEqual({ ok: false, reason: "fraction" });
  });

  it.each(["abc", "--5", "+-5", "4 5", "1e2", "45°", "Infinity", "1234567890"])(
    "%s não é um número inteiro",
    (text) => {
      expect(parseRotation(text)).toEqual({ ok: false, reason: "not-number" });
    },
  );

  it("vazio ou só espaços é falta de valor", () => {
    expect(parseRotation("")).toEqual({ ok: false, reason: "empty" });
    expect(parseRotation("   ")).toEqual({ ok: false, reason: "empty" });
  });

  it("o giro guardado nunca é −0", () => {
    for (const text of ["-0", "-360"]) {
      const parsed = parseRotation(text);
      expect(parsed.ok && Object.is(parsed.deg, 0)).toBe(true);
    }
  });
});

describe("textos do giro", () => {
  it("o valor entendido só aparece quando difere do digitado", () => {
    expect(understoodText(370, 10)).toBe("370° vira 10°");
    expect(understoodText(-90, 270)).toBe("−90° vira 270°");
    expect(understoodText(45, 45)).toBeNull();
  });

  it("o aviso e o passo do histórico dizem o objeto e o giro", () => {
    expect(rotatedText("Sofá", 90)).toBe("Sofá girado para 90°");
    expect(turnHistoryLabel("Sofá", "left")).toBe(
      "girar Sofá 90° para a esquerda",
    );
  });

  it("a recusa cita o objeto, o que foi digitado e o que se espera", () => {
    expect(rotationRefusalText("Sofá", " 45,5 ", "fraction")).toBe(
      'Sofá, giro: "45,5" tem fração. Use graus inteiros, de 0 a 359. Nada foi alterado.',
    );
    expect(rotationRefusalText("Sofá", "abc", "not-number")).toBe(
      'Sofá, giro: "abc" não é um número inteiro. Use graus inteiros, de 0 a 359. Nada foi alterado.',
    );
    expect(rotationRefusalText("Sofá", "", "empty")).toBe(
      "Sofá, giro: falta o valor. Use graus inteiros, de 0 a 359. Nada foi alterado.",
    );
  });
});
