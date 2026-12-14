/**
 * Texto digitado em metros → milímetros inteiros (SPEC-004, FR-045). Aceita espaços nas pontas, dígitos de 0 a 9 e **um**
 * separador decimal, vírgula ou ponto, com até três casas. Recusa sinal, expoente, milhar, texto, vazio e qualquer outro
 * alfabeto. O valor é montado pelos dígitos, sem conta binária: `2,75` → 2750 (EC-14 a EC-17, SEC-001).
 */

export type MetersResult =
  { readonly ok: true; readonly valueMm: number } | { readonly ok: false };

/** Digitar mais que isso nunca é uma medida (SEC-001): o texto nem é percorrido. */
const MAX_CHARACTERS = 32;

/** Até 6 dígitos de metros: 999.999 m, bem acima de qualquer faixa do Geometry Core e exato em milímetros. */
const METERS = /^(\d{1,6})(?:[.,](\d{1,3}))?$/u;

const FAILED: MetersResult = { ok: false };

export function parseMeters(text: string): MetersResult {
  if (text.length > MAX_CHARACTERS) return FAILED;
  const match = METERS.exec(text.trim());
  if (!match) return FAILED;
  const [, meters = "", fraction = ""] = match;
  return {
    ok: true,
    valueMm: Number(meters) * 1000 + Number(fraction.padEnd(3, "0")),
  };
}
