import { type Analysis, analyzeProject } from "@repo/geometry/analysis";
import type { Issue } from "@repo/geometry/issues";
import type { Project } from "@repo/geometry/project";
import { validateProject } from "@repo/geometry/validation";
import {
  type Appearance,
  type AppearanceProblem,
  checkAppearance,
} from "./appearance.ts";

/**
 * Projeto e aparência conferidos em conjunto, ainda sem objetos. Uso interno: `openHouse` acrescenta os objetos de fora,
 * e `proposeEdit` os da casa anterior, já conferidos, montando a casa uma só vez.
 */
export type OpenedParts =
  | {
      readonly ok: true;
      readonly project: Project;
      readonly analysis: Analysis;
      readonly appearance: Appearance;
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
    };

export function openParts(project: unknown, appearance: unknown): OpenedParts {
  const validated = validateProject(project);
  if (!validated.ok) {
    const { outcome, issues, truncated } = validated;
    return { ok: false, reason: "invalid-project", outcome, issues, truncated };
  }
  const analysis = analyzeProject(validated.value);
  const colors = checkAppearance(appearance, validated.value, analysis);
  if (!colors.ok)
    return { ok: false, reason: "invalid-appearance", problem: colors.problem };
  return {
    ok: true,
    project: validated.value,
    analysis,
    appearance: colors.appearance,
  };
}
