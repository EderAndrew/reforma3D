import { describe, expect, it } from "vitest";
import { parseDecimal, parsePrice } from "./input.ts";

const ok = (value: number) => ({ ok: true, value });
const refused = (reason: string) => ({ ok: false, reason });

describe("parsePrice (R-09, J7)", () => {
  it.each([
    ["R$ 1.234,56", 123_456],
    ["1.234,56", 123_456],
    ["95,5", 9_550],
    ["95.50", 9_550],
    ["95", 9_500],
    ["R$ 95,00", 9_500],
    ["R$95", 9_500],
    ["R$\u00a095,00", 9_500],
    ["  95,00  ", 9_500],
    ["0", 0],
    ["0,01", 1],
    ["1234,00", 123_400],
    ["1.234.567,8", 123_456_780],
    ["0,29", 29],
  ])("%s → %i centavos", (text, cents) => {
    expect(parsePrice(text)).toEqual(ok(cents));
  });

  it.each(["1.234", "R$ 1.234", "12.345.678"])("%s é ambíguo", (text) => {
    expect(parsePrice(text)).toEqual(refused("ambiguous"));
  });

  it.each(["1,234", "95,001", "1.2345", "1.234,567"])(
    "%s tem casas demais",
    (text) => {
      expect(parsePrice(text)).toEqual(refused("too-many-decimals"));
    },
  );

  it.each([
    "1,234.56",
    "-1",
    "+1",
    "1e3",
    "",
    "   ",
    "R$",
    "r$ 1",
    "US$ 1",
    "abc",
    "1 000",
    "12.34,5",
    "1,",
    ",5",
    "NaN",
    "Infinity",
    "0x10",
    "١٢",
    "9".repeat(40),
    `${"0".repeat(40)}1`,
  ])("recusa %j", (text) => {
    expect(parsePrice(text)).toEqual(refused("not-a-number"));
  });
});

describe("parseDecimal (R-09)", () => {
  it.each([
    ["10", 1_000, 10_000],
    ["3,6", 1_000, 3_600],
    ["2.40", 1_000, 2_400],
    ["1.234", 1_000, 1_234],
    ["12,5", 10, 125],
    ["2", 1, 2],
    ["0,01", 100, 1],
    ["0,29", 100, 29],
    ["1,005", 1_000, 1_005],
    [" 7 ", 1, 7],
  ] as const)("%s em %i avos → %i", (text, units, value) => {
    expect(parseDecimal(text, units)).toEqual(ok(value));
  });

  it.each([
    ["1,5", 1],
    ["12,55", 10],
    ["1,234", 100],
    ["1,2340", 1_000],
  ] as const)("%s em %i avos tem casas demais", (text, units) => {
    expect(parseDecimal(text, units)).toEqual(refused("too-many-decimals"));
  });

  it.each([
    "1.234,56",
    "1,234.56",
    "-1",
    "1e3",
    "",
    "R$ 1",
    "1,",
    "9".repeat(40),
  ])("recusa %j", (text) => {
    expect(parseDecimal(text, 1_000)).toEqual(refused("not-a-number"));
  });
});
