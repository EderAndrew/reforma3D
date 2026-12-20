import type { Issue } from "@repo/geometry/issues";
import type { AppearanceProblem } from "./appearance.ts";
import {
  EMPTY_OBJECTS,
  type House,
  type ObjectsProblem,
  openHouse,
} from "./house.ts";
import { MAX_HOUSE_CHARACTERS, MAX_HOUSE_FILE_BYTES } from "./limits.ts";

/**
 * A casa gravada no navegador e a exportada em arquivo: o mesmo texto (R-11, R-12). Contrato:
 * specs/004-interactive-residential-editor/contracts/house-file.md e, para a versão 2,
 * specs/005-parametric-furniture-decoration/contracts/house-file-v2.md. Função pura: o que vem de fora entra só por
 * `readHouse`, e a primeira falha para tudo, sem corrigir nem aproveitar em parte (SEC-002, EC-49).
 */

export const FILE_FORMAT = "reforma3d-house";
/** A versão que se grava. A leitura aceita também a 1, que é lida como casa sem objetos (ADR-0012). */
export const FILE_FORMAT_VERSION = 2;

export type ReadHouseResult =
  | { readonly ok: true; readonly house: House }
  | {
      readonly ok: false;
      readonly reason:
        "too-large" | "not-a-house" | "unsupported-version" | "damaged";
    }
  | {
      readonly ok: false;
      readonly reason: "invalid-project";
      /** `incomplete` quando só faltam medidas. */
      readonly outcome: "incomplete" | "invalid";
      readonly issues: readonly Issue[];
      readonly truncated: boolean;
    }
  | {
      readonly ok: false;
      readonly reason: "invalid-appearance";
      readonly problem: AppearanceProblem;
    }
  | {
      readonly ok: false;
      readonly reason: "invalid-objects";
      readonly problem: ObjectsProblem;
    };

export type WriteHouseResult =
  | { readonly ok: true; readonly text: string }
  | { readonly ok: false; readonly reason: "too-large" };

/** Passo 0, só do arquivo: confere o tamanho antes de ler o conteúdo (SEC-013). */
export const isFileTooLarge = (sizeBytes: number): boolean =>
  sizeBytes > MAX_HOUSE_FILE_BYTES;

/** As chaves do envelope de cada versão lida. */
const ENVELOPE_KEYS: Readonly<Record<number, readonly string[]>> = {
  1: ["format", "formatVersion", "project", "appearance"],
  2: ["format", "formatVersion", "project", "appearance", "objects"],
};

/** Texto de qualquer origem → casa válida em conjunto, ou o primeiro motivo da recusa (house-file.md § Leitura). */
export function readHouse(text: string): ReadHouseResult {
  if (text.length > MAX_HOUSE_CHARACTERS)
    return { ok: false, reason: "too-large" };

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    // Texto que não é JSON, ou aninhado além do que o interpretador aguenta.
    return { ok: false, reason: "not-a-house" };
  }

  if (!isPlainObject(parsed) || parsed.format !== FILE_FORMAT)
    return { ok: false, reason: "not-a-house" };
  const { formatVersion } = parsed;
  const expected =
    formatVersion === 1 || formatVersion === 2
      ? ENVELOPE_KEYS[formatVersion]
      : undefined;
  if (!expected) return { ok: false, reason: "unsupported-version" };

  const keys = Object.keys(parsed);
  if (
    keys.length !== expected.length ||
    !expected.every((key) => keys.includes(key)) ||
    !isPlainObject(parsed.appearance) ||
    (formatVersion === 2 && !Array.isArray(parsed.objects))
  )
    return { ok: false, reason: "damaged" };

  // A versão 1 não tem objetos: o passo 8 recebe a lista vazia (house-file-v2.md § Leitura).
  const opened = openHouse(
    parsed.project,
    parsed.appearance,
    formatVersion === 1 ? EMPTY_OBJECTS : parsed.objects,
  );
  return opened.ok ? { ok: true, house: opened.house } : opened;
}

/**
 * Casa já validada → texto. Chaves em ordem fixa e listas já ordenadas: a mesma casa dá o mesmo texto, qualquer que
 * tenha sido a ordem em que os objetos foram montados. Recusa o que a leitura recusaria por tamanho.
 */
export function writeHouse(house: House): WriteHouseResult {
  const text =
    `{"format":${JSON.stringify(FILE_FORMAT)},"formatVersion":${String(FILE_FORMAT_VERSION)},` +
    `"project":${canonicalJson(house.project)},"appearance":${canonicalJson(house.appearance)},` +
    `"objects":${canonicalJson(house.objects)}}`;
  return text.length > MAX_HOUSE_CHARACTERS
    ? { ok: false, reason: "too-large" }
    : { ok: true, text };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** JSON com as chaves de cada objeto em ordem. Como `JSON.stringify`, ignora o que for `undefined` em objetos. */
function canonicalJson(value: unknown): string {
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
