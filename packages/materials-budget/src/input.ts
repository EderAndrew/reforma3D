/**
 * Texto digitado → inteiro na menor unidade (R-09, FR-073), montado pelos dígitos, sem conta binária, como os campos de
 * medida. A faixa é conferida depois, por `checkMaterial`. Nada é corrigido nem arredondado (UN-06).
 */

export type NumberResult =
  | { readonly ok: true; readonly value: number }
  | {
      readonly ok: false;
      readonly reason: "not-a-number" | "ambiguous" | "too-many-decimals";
    };

/** Mais que isso nunca é um número deste formulário (SEC-001): o texto nem é percorrido. */
const MAX_CHARACTERS = 32;

/** Um separador, vírgula ou ponto. Até 12 dígitos inteiros: exato em milésimos, e acima de qualquer faixa. */
const DECIMAL = /^(\d{1,12})(?:[.,](\d+))?$/;
/** Milhar na forma brasileira, sem os centavos: "1.234" pode ser mil ou um. */
const ONLY_THOUSANDS = /^\d{1,3}(?:\.\d{3})+$/;
const THOUSANDS_AND_DECIMALS = /^\d{1,3}(?:\.\d{3})+,\d+$/;

const NOT_A_NUMBER: NumberResult = { ok: false, reason: "not-a-number" };

/** `unitsPerWhole`: 1000 para três casas de litro em mL. */
export function parseDecimal(
  text: string,
  unitsPerWhole: 1 | 10 | 100 | 1000,
): NumberResult {
  if (text.length > MAX_CHARACTERS) return NOT_A_NUMBER;
  const match = DECIMAL.exec(text.trim());
  if (!match) return NOT_A_NUMBER;
  const [, whole = "", fraction = ""] = match;
  const places = String(unitsPerWhole).length - 1;
  if (fraction.length > places)
    return { ok: false, reason: "too-many-decimals" };
  return {
    ok: true,
    value: Number(whole) * unitsPerWhole + Number(fraction.padEnd(places, "0")),
  };
}

/** Preço em centavos. Aceita "R$" e o ponto de milhar só na forma brasileira (EC-20). */
export function parsePrice(text: string): NumberResult {
  if (text.length > MAX_CHARACTERS) return NOT_A_NUMBER;
  const amount = text.trim().replace(/^R\$\s*/, "");
  if (ONLY_THOUSANDS.test(amount)) return { ok: false, reason: "ambiguous" };
  return parseDecimal(
    THOUSANDS_AND_DECIMALS.test(amount) ? amount.replaceAll(".", "") : amount,
    100,
  );
}
