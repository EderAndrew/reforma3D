import type { Analysis } from "@repo/geometry/analysis";
import type { Project } from "@repo/geometry/project";
import type { FurnitureObject } from "@repo/furniture/object";
import type { Budget } from "@repo/materials-budget/budget";
import type { Appearance } from "./appearance.ts";

/** A marca de uma casa conferida. Uso interno: só quem valida pode montar uma. */

declare const checked: unique symbol;

export interface CheckedHouse {
  readonly project: Project;
  /** Derivada do projeto, e nunca gravada (FR-004). */
  readonly analysis: Analysis;
  readonly appearance: Appearance;
  /** Em ordem de identidade. Não passam pelo Geometry Core e não dependem do projeto (SC-013). */
  readonly objects: readonly FurnitureObject[];
  /** Só o que a pessoa informou. Quantidades e custos são derivados e não entram aqui (SPEC-007, ADR-0015). */
  readonly budget: Budget;
  readonly [checked]: true;
}

/**
 * Junta partes **já conferidas**. A marca evita engano no código, e não prova nada sobre dados de fora, que sempre
 * passam por `openHouse` (SEC-002).
 */
export const assembleHouse = (
  project: Project,
  analysis: Analysis,
  appearance: Appearance,
  objects: readonly FurnitureObject[],
  budget: Budget,
): CheckedHouse =>
  ({ project, analysis, appearance, objects, budget }) as CheckedHouse;
