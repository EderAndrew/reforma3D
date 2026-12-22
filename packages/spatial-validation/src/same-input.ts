import type { Analysis } from "@repo/geometry/analysis";
import type { Project } from "@repo/geometry/project";
import type { FurnitureObject } from "@repo/furniture/object";

/** A casa já validada (SPEC-006, data-model.md § Entrada). A `House` do editor tem estes três campos. */
export interface SpatialInput {
  readonly project: Project;
  /** Nunca é recalculada aqui (FR-006). */
  readonly analysis: Analysis;
  readonly objects: readonly FurnitureObject[];
}

/** O que não muda nenhuma relação espacial: nomes, cor, origem, confirmação e cotas (FR-121). */
const IRRELEVANT: ReadonlySet<string> = new Set([
  "name",
  "color",
  "sizeOrigin",
  "source",
  "status",
  "dimensions",
]);

/**
 * Se as duas casas dão a mesma análise (R-11). Tudo o que não está em `IRRELEVANT` conta, inclusive um campo novo e a
 * ordem das listas: na dúvida, `false`, que só custa uma análise a mais. A `analysis` deriva do projeto e não é comparada.
 */
export function sameSpatialInput(a: SpatialInput, b: SpatialInput): boolean {
  return isSame(a.project, b.project) && isSame(a.objects, b.objects);
}

function isSame(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (!isObject(a) || !isObject(b)) return false;
  const [keys, others] = [relevantKeys(a), relevantKeys(b)];
  return (
    keys.length === others.length &&
    keys.every((key) => Object.hasOwn(b, key) && isSame(a[key], b[key]))
  );
}

function isObject(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null;
}

const relevantKeys = (value: object) =>
  Object.keys(value).filter((key) => !IRRELEVANT.has(key));
