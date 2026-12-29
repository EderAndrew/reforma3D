import type { House } from "./house.ts";

/**
 * A casa como é gravada. Uso interno: `writeHouse` e a proteção de tamanho do orçamento (A-10) medem o mesmo texto.
 */

export const FILE_FORMAT = "reforma3d-house";
/** A versão que se grava. A leitura aceita também a 1 e a 2 (ADR-0012, ADR-0015). */
export const FILE_FORMAT_VERSION = 3;

export function isPlainObject(
  value: unknown,
): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** JSON com as chaves de cada objeto em ordem. Como `JSON.stringify`, ignora o que for `undefined` em objetos. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value))
    return `[${value.map((item) => canonicalJson(item ?? null)).join(",")}]`;
  if (isPlainObject(value))
    return `{${Object.keys(value)
      .filter((key) => value[key] !== undefined)
      .toSorted()
      .map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`)
      .join(",")}}`;
  return JSON.stringify(value);
}

/** Chaves em ordem fixa e listas já ordenadas: a mesma casa dá o mesmo texto. Não confere o tamanho. */
export const houseText = (house: House): string =>
  `{"format":${JSON.stringify(FILE_FORMAT)},"formatVersion":${String(FILE_FORMAT_VERSION)},` +
  `"project":${canonicalJson(house.project)},"appearance":${canonicalJson(house.appearance)},` +
  `"objects":${canonicalJson(house.objects)},"budget":${canonicalJson(house.budget)}}`;
