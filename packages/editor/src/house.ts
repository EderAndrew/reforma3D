import type { Issue } from "@repo/geometry/issues";
import {
  checkObject,
  type FurnitureObject,
  furnitureObjectSchema,
  type ObjectIssue,
} from "@repo/furniture/object";
import { MAX_OBJECTS } from "@repo/furniture/limits";
import {
  type BudgetProblem,
  checkBudget,
  EMPTY_BUDGET,
} from "@repo/materials-budget/budget";
import { type AppearanceProblem, EMPTY_APPEARANCE } from "./appearance.ts";
import { assembleHouse, type CheckedHouse } from "./assemble.ts";
import { budgetRefsOf, emptied } from "./budget-refs.ts";
import { openParts } from "./open.ts";
import { byId } from "./order.ts";

/** A casa que se edita: projeto, aparência, objetos, orçamento e análise, sempre válidos em conjunto (SPEC-004 a 007). */
export type House = CheckedHouse;

/** Sempre a mesma referência para uma casa sem objetos. */
export const EMPTY_OBJECTS: readonly FurnitureObject[] = Object.freeze([]);

/** O primeiro problema da lista de objetos. Nunca traz o nome de um objeto (SEC-006). */
export type ObjectsProblem =
  | { readonly kind: "too-many" }
  | { readonly kind: "duplicate-id"; readonly index: number }
  | {
      readonly kind: "object";
      readonly index: number;
      readonly issue: ObjectIssue | "structure";
    };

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

/** Única entrada de dados de qualquer origem. Guarda uma cópia e não altera o que recebe. */
export function openHouse(
  project: unknown,
  appearance: unknown = EMPTY_APPEARANCE,
  objects: unknown = EMPTY_OBJECTS,
  budget: unknown = EMPTY_BUDGET,
): OpenHouseResult {
  const parts = openParts(project, appearance);
  if (!parts.ok) return parts;
  const checkedObjects = checkObjects(objects);
  if (!checkedObjects.ok)
    return {
      ok: false,
      reason: "invalid-objects",
      problem: checkedObjects.problem,
    };
  // Por último: as aplicações e os preços citam os trechos, os ambientes e os objetos já conferidos.
  const checkedBudget = checkBudget(
    budget,
    budgetRefsOf(parts.project, parts.analysis, checkedObjects.objects),
  );
  if (!checkedBudget.ok)
    return {
      ok: false,
      reason: "invalid-budget",
      problem: checkedBudget.problem,
    };
  return {
    ok: true,
    house: assembleHouse(
      parts.project,
      parts.analysis,
      parts.appearance,
      checkedObjects.objects,
      emptied(checkedBudget.budget),
    ),
  };
}

type ObjectsCheck =
  | { readonly ok: true; readonly objects: readonly FurnitureObject[] }
  | { readonly ok: false; readonly problem: ObjectsProblem };

/** Quantidade, depois cada um por estrutura e significado, depois identidades únicas (house-file-v2.md § Leitura). */
function checkObjects(input: unknown): ObjectsCheck {
  if (!Array.isArray(input))
    return failed({ kind: "object", index: 0, issue: "structure" });
  if (input.length > MAX_OBJECTS) return failed({ kind: "too-many" });
  if (input.length === 0) return { ok: true, objects: EMPTY_OBJECTS };
  const checked: FurnitureObject[] = [];
  for (const [index, item] of (input as readonly unknown[]).entries()) {
    const parsed = furnitureObjectSchema.safeParse(item);
    if (!parsed.success)
      return failed({ kind: "object", index, issue: "structure" });
    const meaning = checkObject(parsed.data);
    if (!meaning.ok)
      return failed({ kind: "object", index, issue: shortened(meaning.issue) });
    checked.push(meaning.value);
  }
  const seen = new Set<string>();
  for (const [index, { id }] of checked.entries()) {
    if (seen.has(id)) return failed({ kind: "duplicate-id", index });
    seen.add(id);
  }
  return { ok: true, objects: Object.freeze(checked.toSorted(byId)) };
}

/** Um tipo desconhecido vem de fora: entra no motivo só como texto, cortado em 40 caracteres (EC-42, SEC-006). */
const shortened = (issue: ObjectIssue): ObjectIssue =>
  issue.code === "unknown-type"
    ? { ...issue, type: issue.type.slice(0, 40) }
    : issue;

const failed = (problem: ObjectsProblem): ObjectsCheck => ({
  ok: false,
  problem,
});
