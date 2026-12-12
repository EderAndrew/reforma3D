import { describe, expect, it } from "vitest";
import { COMPUTATION_EPSILON_MM, MAX_DIMENSION_VALUE_MM } from "./limits.ts";
import {
  fromMillimeters,
  type LengthUnit,
  toMillimeters,
  toSquareMeters,
} from "./units.ts";

const UNITS: LengthUnit[] = ["mm", "cm", "m"];

describe("conversão de comprimentos", () => {
  it.each([
    [2.7, "m"],
    [270, "cm"],
    [2700, "mm"],
  ] as const)("%d %s é 2700 mm, nos dois sentidos", (value, unit) => {
    expect(toMillimeters(value, unit)).toEqual({ ok: true, value: 2700 });
    expect(fromMillimeters(2700, unit)).toEqual({ ok: true, value });
  });

  it.each(UNITS)("ida e volta em %s preserva toda a faixa aceita", (unit) => {
    const samples = [0, 0.1, 1 / 3, 10, 2699.999, 123_456.789];
    for (const mm of [...samples, MAX_DIMENSION_VALUE_MM]) {
      for (const signed of [mm, -mm]) {
        const converted = fromMillimeters(signed, unit);
        if (!converted.ok) throw new Error("conversão recusada");
        const back = toMillimeters(converted.value, unit);
        if (!back.ok) throw new Error("conversão recusada");
        expect(Math.abs(back.value - signed)).toBeLessThan(
          COMPUTATION_EPSILON_MM,
        );
      }
    }
  });

  it("não arredonda", () => {
    expect(fromMillimeters(1234.5678, "mm")).toEqual({
      ok: true,
      value: 1234.5678,
    });
    expect(toMillimeters(0.0001, "cm")).toEqual({ ok: true, value: 0.001 });
  });
});

describe("conversão de áreas", () => {
  it.each([
    [20_000_000, 20],
    [7_920_000, 7.92],
    [1, 0.000001],
    [0, 0],
  ])("%d mm² são %d m²", (squareMm, squareM) => {
    expect(toSquareMeters(squareMm)).toEqual({ ok: true, value: squareM });
  });
});

describe("valores não finitos (EC-01)", () => {
  it.each([NaN, Infinity, -Infinity])("rejeita %d", (value) => {
    for (const result of [
      toMillimeters(value, "m"),
      fromMillimeters(value, "m"),
      toSquareMeters(value),
    ]) {
      expect(result).toMatchObject({
        ok: false,
        issues: [{ code: "number.not_finite", entity: "primitive" }],
      });
    }
  });

  it("rejeita um valor finito cujo resultado não é", () => {
    expect(toMillimeters(1e308, "m")).toMatchObject({
      ok: false,
      issues: [{ code: "number.not_finite" }],
    });
  });
});
