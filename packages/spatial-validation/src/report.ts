import type { WallSide } from "@repo/geometry/project";
import type { Point } from "@repo/geometry/shapes";

/** O relatório da análise (SPEC-006, data-model.md § Relatório e § Resultado). Sem textos: eles são da tela (FR-110). */

export interface ElementRef {
  readonly entity: "object" | "wall" | "opening";
  readonly id: string;
}

export type Severity = "conflict" | "attention" | "info";
export type Certainty = "identified" | "possible";

/** Gravidade e certeza de cada categoria (P-04). O que é possível nunca é conflito (FR-102). */
const CATEGORIES = {
  "K-01": ["conflict", "identified"],
  "K-02": ["attention", "possible"],
  "K-03": ["info", "identified"],
  "K-04": ["conflict", "identified"],
  "K-05": ["conflict", "identified"],
  "K-06": ["attention", "identified"],
  "K-07": ["attention", "identified"],
  "K-08": ["attention", "identified"],
  "K-09": ["attention", "identified"],
  "K-10": ["attention", "possible"],
  "K-11": ["info", "identified"],
  "K-12": ["info", "identified"],
} as const satisfies Record<string, readonly [Severity, Certainty]>;

export type Category = keyof typeof CATEGORIES;

export interface Measure {
  readonly name:
    | "separation"
    | "sharedHeight"
    | "freeWidth"
    | "occupiedWidth"
    | "occupiedHeight"
    | "frontDistance"
    | "requested"
    | "objectTop"
    | "wallTop"
    | "floorDistance";
  /** Sem arredondar (FR-022). */
  readonly valueMm: number;
  /** De qual elemento é a medida, quando o resultado cita vários. */
  readonly of?: ElementRef;
}

export interface Place {
  readonly point: Point;
  /** Ambientes que algum dos elementos ocupa. */
  readonly roomIds: readonly string[];
}

export interface Finding {
  /** Categoria e elementos que a definem, com tipo. Não muda com a ordem das listas (FR-111). */
  readonly key: string;
  readonly category: Category;
  readonly severity: Severity;
  readonly certainty: Certainty;
  readonly elements: readonly ElementRef[];
  readonly measures: readonly Measure[];
  readonly place: Place;
  /** Só no K-05. */
  readonly extent?: "whole" | "partial";
  /** Só no K-07. */
  readonly side?: WallSide;
}

export interface SpatialReport {
  /** `no-rooms`: sem ambiente declarado, não há área para comparar, e não há K-08 nem K-09 (EC-36). */
  readonly limits: "checked" | "no-rooms";
  /** `incomplete` quando algum elemento não pôde ser analisado por inteiro (FR-181). */
  readonly status: "complete" | "incomplete";
  readonly findings: readonly Finding[];
  /** Sempre o total real. */
  readonly counts: Readonly<Record<Severity, number>>;
  readonly unanalyzed: readonly ElementRef[];
}

/**
 * Os elementos já vêm na ordem que define a identidade: um par, em ordem; um tapete, antes do objeto. `identity` são
 * os que a definem, quando não são todos (data-model.md § Resultado).
 */
export function findingOf(
  category: Category,
  elements: readonly ElementRef[],
  measures: readonly Measure[],
  place: Place,
  identity: readonly ElementRef[] = elements,
): Finding {
  const [severity, certainty] = CATEGORIES[category];
  return {
    key: keyOf(category, identity),
    category,
    severity,
    certainty,
    elements,
    measures,
    place,
  };
}

/** Em JSON, para uma identidade com separadores não se confundir com duas. */
function keyOf(category: Category, elements: readonly ElementRef[]): string {
  return JSON.stringify([
    category,
    ...elements.flatMap(({ entity, id }) => [entity, id]),
  ]);
}

const SEVERITY_ORDER: Readonly<Record<Severity, number>> = {
  conflict: 0,
  attention: 1,
  info: 2,
};

/** Ordena, tira repetições e conta (FR-112, FR-113). */
export function reportOf(
  findings: readonly Finding[],
  unanalyzed: readonly ElementRef[],
  limits: SpatialReport["limits"],
): SpatialReport {
  const unique = [...new Map(findings.map((f) => [f.key, f])).values()];
  const ordered = unique.sort(
    (a, b) =>
      SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] ||
      byText(a.category, b.category) ||
      byText(a.key, b.key),
  );
  const counts = { conflict: 0, attention: 0, info: 0 };
  for (const { severity } of ordered) counts[severity] += 1;
  const missing = [
    ...new Map(
      unanalyzed.map((ref) => [JSON.stringify([ref.entity, ref.id]), ref]),
    ),
  ]
    .sort(([a], [b]) => byText(a, b))
    .map(([, ref]) => ref);
  return {
    limits,
    status: missing.length === 0 ? "complete" : "incomplete",
    findings: ordered,
    counts,
    unanalyzed: missing,
  };
}

/** Comparação simples, sem o idioma do navegador (NFR-002). */
export function byText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
