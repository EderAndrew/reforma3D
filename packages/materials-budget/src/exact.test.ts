import { describe, expect, it } from "vitest";
import { countPackages, splitCents } from "./exact.ts";

/**
 * A fração é "embalagens por mm² (ou mm)". Piso e revestimento: (1000 + margem) ÷ (1000 × mm² da caixa).
 * Valores de contracts/fixtures.md § J, feitos à mão.
 */
const boxes = (base: number, coverageMm2: bigint, marginPerMille = 0n) =>
  countPackages(base, 1, 1_000n + marginPerMille, 1_000n * coverageMm2);
/** C2: quarto de 14 m², caixa de 2,2 m², margem 10%. */
const c2 = (base: number) => boxes(base, 2_200_000n, 100n);
const ok = (packages: number) => ({ ok: true, packages });

describe("embalagens (contracts/precision.md)", () => {
  it("J1 a J3: o resíduo de 1 mm²", () => {
    expect(c2(14_000_000)).toEqual(ok(7));
    expect(c2(14_000_001)).toEqual(ok(7));
    expect(c2(14_000_002)).toEqual(ok(8));
    expect(c2(13_999_998)).toEqual(ok(7));
  });

  it("um ruído de ponto flutuante não compra uma caixa a mais", () => {
    expect(c2(14_000_000.000_000_2)).toEqual(ok(7));
  });

  it("J6 e J11: 100.000 ainda é calculado, 100.001 é grande demais, sem número", () => {
    expect(boxes(100_000_000_000, 1_000_000n)).toEqual(ok(100_000));
    expect(boxes(100_001_000_000, 1_000_000n)).toEqual({
      ok: false,
      reason: "too-many",
    });
  });

  it("J8: três bases quebradas somam 4 m²", () => {
    const third = 4_000_000 / 3;
    expect(boxes(third + third + third, 2_000_000n)).toEqual(ok(2));
  });

  it("J9: rodapé, com o resíduo de 0,001 mm", () => {
    const pieces = (base: number) => countPackages(base, 0.001, 1n, 2_400n);
    expect(pieces(4_800)).toEqual(ok(2));
    expect(pieces(4_800.001)).toEqual(ok(2));
    expect(pieces(4_800.002)).toEqual(ok(3));
  });

  it("J10: a maior base, com 1.000 m² por caixa", () => {
    const base = 1_200_000_000_000;
    expect(boxes(base, 1_000_000_000n)).toEqual(ok(1_200));
    expect(boxes(base + 1, 1_000_000_000n)).toEqual(ok(1_200));
    expect(boxes(base + 2, 1_000_000_000n)).toEqual(ok(1_201));
  });

  it("J12 e A-11: consumo positivo nunca dá zero", () => {
    expect(c2(1)).toEqual(ok(1));
    expect(c2(2)).toEqual(ok(1));
    expect(c2(0.001)).toEqual(ok(1));
  });

  it("base zero depois da grade não compra nada", () => {
    expect(c2(0)).toEqual(ok(0));
    expect(c2(0.000_000_002)).toEqual(ok(0));
  });

  it("base não finita, negativa ou fora do inteiro seguro não vira número", () => {
    for (const base of [
      Number.NaN,
      Number.POSITIVE_INFINITY,
      -1,
      10_000_000_000_000,
    ])
      expect(c2(base)).toEqual({ ok: false, reason: "not-computable" });
  });
});

describe("centavos por lugar (contracts/precision.md)", () => {
  const share = (key: string | null, base: number) => ({ key, base });
  const cents = (key: string | null, value: number) => ({ key, cents: value });

  it("E3 e J13: o centavo que falta vai para a menor identidade, em qualquer ordem", () => {
    const shares = ["c", "a", "b"].map((key) => share(key, 1_000_000));
    const expected = [cents("a", 3_334), cents("b", 3_333), cents("c", 3_333)];
    expect(splitCents(10_000, shares)).toEqual(expected);
    expect(splitCents(10_000, shares.toReversed())).toEqual(expected);
  });

  it("E4: 2 L e 1 L dividem R$ 95,00", () => {
    expect(
      splitCents(9_500, [share("a", 2_000_000), share("b", 1_000_000)]),
    ).toEqual([cents("a", 6_333), cents("b", 3_167)]);
  });

  it("J14: o lado de fora vem por último", () => {
    expect(splitCents(10_001, [share(null, 5), share("zz", 5)])).toEqual([
      cents("zz", 5_001),
      cents(null, 5_000),
    ]);
  });

  it("o maior resto ganha o centavo (E6)", () => {
    expect(
      splitCents(153_000, [
        share("kitchen", 13_570_000),
        share("living", 22_300_000),
      ]),
    ).toEqual([cents("kitchen", 57_882), cents("living", 95_118)]);
  });

  it("a identidade é comparada pelo código, sem regra de idioma", () => {
    expect(
      splitCents(1, [share("a", 1), share("B", 1)]).map(({ key }) => key),
    ).toEqual(["B", "a"]);
  });

  it("J16: todo consumo zero sai 0 e 0, sempre na ordem de identidade", () => {
    const expected = [cents("a", 0), cents("b", 0)];
    expect(splitCents(0, [share("a", 0), share("b", 0)])).toEqual(expected);
    expect(splitCents(0, [share("b", 0), share("a", 0)])).toEqual(expected);
  });

  it("peso zero nunca ganha centavo", () => {
    expect(splitCents(1, [share("a", 0), share("b", 1)])).toEqual([
      cents("a", 0),
      cents("b", 1),
    ]);
  });

  it("o maior custo de um material se divide sem perder centavo", () => {
    const total = 9_999_999_900_000;
    const parts = splitCents(total, [
      share("a", 1_130_000_000_000),
      share("b", 1_130_000_000_000),
      share("c", 7),
    ]);
    expect(parts.reduce((sum, part) => sum + part.cents, 0)).toBe(total);
  });
});
