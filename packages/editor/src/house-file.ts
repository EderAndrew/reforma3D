import type { Issue } from "@repo/geometry/issues";
import {
  type BudgetProblem,
  EMPTY_BUDGET,
} from "@repo/materials-budget/budget";
import type { AppearanceProblem } from "./appearance.ts";
import {
  EMPTY_OBJECTS,
  type House,
  type ObjectsProblem,
  openHouse,
} from "./house.ts";
import {
  FILE_FORMAT,
  FILE_FORMAT_VERSION,
  houseText,
  isPlainObject,
} from "./house-text.ts";
import { MAX_HOUSE_CHARACTERS, MAX_HOUSE_FILE_BYTES } from "./limits.ts";

/**
 * A casa gravada no navegador e a exportada em arquivo: o mesmo texto (R-11, R-12). Contrato:
 * specs/004-interactive-residential-editor/contracts/house-file.md e, para a versão 2,
 * specs/005-parametric-furniture-decoration/contracts/house-file-v2.md; para a 3,
 * specs/007-materials-budget-engine/contracts/house-file-v3.md. Função pura: o que vem de fora entra só por
 * `readHouse`, e a primeira falha para tudo, sem corrigir nem aproveitar em parte (SEC-002, EC-49).
 */

export { FILE_FORMAT, FILE_FORMAT_VERSION };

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
    }
  | {
      readonly ok: false;
      readonly reason: "invalid-budget";
      readonly problem: BudgetProblem;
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
  3: ["format", "formatVersion", "project", "appearance", "objects", "budget"],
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
    formatVersion === 1 || formatVersion === 2 || formatVersion === 3
      ? ENVELOPE_KEYS[formatVersion]
      : undefined;
  if (!expected) return { ok: false, reason: "unsupported-version" };

  const keys = Object.keys(parsed);
  if (
    keys.length !== expected.length ||
    !expected.every((key) => keys.includes(key)) ||
    !isPlainObject(parsed.appearance) ||
    (formatVersion !== 1 && !Array.isArray(parsed.objects)) ||
    (formatVersion === 3 && !isPlainObject(parsed.budget))
  )
    return { ok: false, reason: "damaged" };

  // A versão 1 não tem objetos, e a 1 e a 2 não têm orçamento: os passos 8 e 9 recebem o vazio.
  const opened = openHouse(
    parsed.project,
    parsed.appearance,
    formatVersion === 1 ? EMPTY_OBJECTS : parsed.objects,
    formatVersion === 3 ? parsed.budget : EMPTY_BUDGET,
  );
  return opened.ok ? { ok: true, house: opened.house } : opened;
}

/**
 * Casa já validada → texto, sempre na versão atual. A mesma casa dá o mesmo texto, qualquer que tenha sido a ordem em
 * que as partes foram montadas. Recusa o que a leitura recusaria por tamanho.
 */
export function writeHouse(house: House): WriteHouseResult {
  const text = houseText(house);
  return text.length > MAX_HOUSE_CHARACTERS
    ? { ok: false, reason: "too-large" }
    : { ok: true, text };
}
