import { analyzeProject } from "@repo/geometry/analysis";
import type { Issue } from "@repo/geometry/issues";
import { validateProject } from "@repo/geometry/validation";
import {
  type AppearanceProblem,
  checkAppearance,
  EMPTY_APPEARANCE,
} from "./appearance.ts";
import { assembleHouse, type CheckedHouse } from "./assemble.ts";

/** A casa que se edita: projeto, aparência e análise, sempre válidos em conjunto (SPEC-004, data-model.md). */
export type House = CheckedHouse;

export type OpenHouseResult =
  | { readonly ok: true; readonly house: House }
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

/** Única entrada de dados de qualquer origem. Guarda uma cópia e não altera o que recebe. */
export function openHouse(
  project: unknown,
  appearance: unknown = EMPTY_APPEARANCE,
): OpenHouseResult {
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
    house: assembleHouse(validated.value, analysis, colors.appearance),
  };
}
