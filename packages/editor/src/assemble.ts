import type { Analysis } from "@repo/geometry/analysis";
import type { Project } from "@repo/geometry/project";
import type { FurnitureObject } from "@repo/furniture/object";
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
): CheckedHouse => ({ project, analysis, appearance, objects }) as CheckedHouse;
