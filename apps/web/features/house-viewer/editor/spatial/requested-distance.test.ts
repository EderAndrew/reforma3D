import { describe, expect, it } from "vitest";

import { requestedFrom } from "./requested-distance";

/** `EstadoDaTela.requestedMm`: vazio, ou de 10 a 10.000 mm (SPEC-006, FR-066, FR-068, EC-83). */
describe("o que o campo da distância pedida aceita", () => {
  it("metros, com vírgula ou ponto e até três casas", () => {
    for (const [text, requestedMm] of [
      ["0,6", 600],
      [" 0.605 ", 605],
      ["1", 1000],
      ["0,01", 10],
      ["10,00", 10_000],
    ] as const)
      expect(requestedFrom(text, null), text).toEqual({
        requestedMm,
        error: null,
      });
  });

  it("vazio desliga o aviso", () => {
    for (const text of ["", "   "])
      expect(requestedFrom(text, 600)).toEqual({
        requestedMm: null,
        error: null,
      });
  });

  it("o que não é número é recusado, e o valor anterior fica", () => {
    for (const text of ["abc", "-1", "0,6001", "1e2", "0,6 m"])
      expect(requestedFrom(text, 600), text).toEqual({
        requestedMm: 600,
        error: "Digite só números, como 2,75, com até 3 casas.",
      });
  });

  it("fora de 0,01 a 10,00 m também, sem apresentar os limites como recomendação", () => {
    for (const text of ["0", "0,009", "10,001", "11"]) {
      const { requestedMm, error } = requestedFrom(text, null);
      expect(requestedMm, text).toBeNull();
      expect(error).toBe("O campo aceita valores de 0,01 a 10,00 m.");
    }
  });
});
