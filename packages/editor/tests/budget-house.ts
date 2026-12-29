import { furnishedHouse } from "@repo/furniture/fixtures";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import type { Budget } from "@repo/materials-budget/budget";
import {
  KITCHEN_STRETCHES,
  LIVING_STRETCHES,
  paintA,
} from "@repo/materials-budget/fixtures";
import { type Edit, proposeEdit } from "../src/edits.ts";
import { type House, openHouse } from "../src/house.ts";

/** Casas de teste do orçamento: a Casa F, com móveis, e as fixtures E1 e F2 da SPEC-007. */

export const objects = furnishedHouse.objects.map(({ object }) => object);
export const firstObjectId = objects[0]?.id ?? "";

export function openWith(
  budget?: unknown,
  project: unknown = referenceHouse.project,
): House {
  const opened = openHouse(project, undefined, objects, budget);
  if (!opened.ok) throw new Error(JSON.stringify(opened));
  return opened.house;
}

export function apply(house: House, ...edits: readonly Edit[]): House {
  return edits.reduce((current, edit) => {
    const result = proposeEdit(current, edit);
    if (!result.ok) throw new Error(result.rejection.reason);
    if (result.unchanged) throw new Error(`Sem alteração: ${edit.type}`);
    return result.house;
  }, house);
}

/** A Tinta A como a pessoa a informa: sem identidade. */
export const paint = {
  type: paintA.type,
  name: paintA.name,
  yieldMm2: paintA.yieldMm2,
  yieldPer: paintA.yieldPer,
  yieldBasis: paintA.yieldBasis,
  coats: paintA.coats,
  contentMl: paintA.contentMl,
  marginPerMille: paintA.marginPerMille,
  priceCents: paintA.priceCents,
};

export const addPaint: Edit = { type: "budget-material-add", material: paint };
export const applyE1: Edit = {
  type: "budget-apply-walls",
  materialId: "material-1",
  stretches: [...LIVING_STRETCHES, ...KITCHEN_STRETCHES],
};

/** E1: a Tinta A na sala e na cozinha. F2: um móvel a R$ 2.500,00. */
export const e1f2 = (): House =>
  apply(openWith(), addPaint, applyE1, {
    type: "budget-object-price",
    objectId: firstObjectId,
    priceCents: 250_000,
  });

export const budgetE1F2 = (): Budget => e1f2().budget;
