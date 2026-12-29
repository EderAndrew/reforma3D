import type { Analysis } from "@repo/geometry/analysis";
import type { Project } from "@repo/geometry/project";
import type { FurnitureObject } from "@repo/furniture/object";
import {
  type Budget,
  type BudgetRefs,
  EMPTY_BUDGET,
} from "@repo/materials-budget/budget";
import { keyOfStretch, stretchKeysOf } from "./stretches.ts";

/** O que o orçamento pode citar numa casa (SPEC-007, R-05). Uso interno. */
export function budgetRefsOf(
  project: Project,
  analysis: Analysis,
  objects: readonly FurnitureObject[],
): BudgetRefs {
  const stretches = stretchKeysOf(project, analysis);
  return {
    hasStretch: (stretch) => stretches.has(keyOfStretch(stretch)),
    roomIds: new Set(project.rooms.map(({ id }) => id)),
    objectIds: new Set(objects.map(({ id }) => id)),
  };
}

/** Um orçamento sem nada é sempre a mesma referência: o histórico não o mede de novo a cada casa aberta. */
export const emptied = (budget: Budget): Budget =>
  Object.values(budget).every((list: readonly unknown[]) => list.length === 0)
    ? EMPTY_BUDGET
    : budget;

/**
 * Proteção do FR-028: a aplicação cujo trecho ou ambiente deixou de existir sai, e quem chama diz quantas. Sem nada a
 * retirar, devolve o mesmo orçamento.
 */
export function withoutLostSurfaces(
  budget: Budget,
  { hasStretch, roomIds }: BudgetRefs,
): { readonly budget: Budget; readonly removed: number } {
  const walls = budget.walls.filter(hasStretch);
  const rooms = budget.rooms.filter(({ roomId }) => roomIds.has(roomId));
  const removed =
    budget.walls.length - walls.length + budget.rooms.length - rooms.length;
  return removed === 0
    ? { budget, removed }
    : { budget: emptied({ ...budget, walls, rooms }), removed };
}
