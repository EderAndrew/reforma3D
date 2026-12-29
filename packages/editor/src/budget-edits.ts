import {
  type Budget,
  type BudgetLimits,
  type BudgetProblem,
  checkBudget,
  checkMaterial,
  type Material,
  type MaterialType,
  nextMaterialId,
  type ObjectPrice,
  type StretchRef,
} from "@repo/materials-budget/budget";
import { assembleHouse } from "./assemble.ts";
import { budgetRefsOf, emptied } from "./budget-refs.ts";
import type { EditResult, Rejection } from "./edits.ts";
import type { House } from "./house.ts";
import { checkBudgetIntent, differencesOf } from "./intent.ts";
import { canonicalJson, houseText } from "./house-text.ts";
import { MAX_HOUSE_CHARACTERS } from "./limits.ts";
import { keyOfStretch } from "./stretches.ts";

/**
 * Operações do orçamento (SPEC-007, contracts/editor-budget.md). Não validam, não analisam nem refazem o resto da casa:
 * projeto, análise, aparência e objetos são as mesmas referências (FR-122). Cada uma monta o orçamento candidato inteiro,
 * confere com `checkBudget`, depois a intenção (ADR-0009) e o tamanho (A-10).
 */

type WithoutId<Item> = Item extends unknown ? Omit<Item, "id"> : never;

/** Um material como a pessoa o informa: a identidade é da casa. */
export type MaterialDraft = WithoutId<Material>;

export type BudgetEdit =
  | { type: "budget-material-add"; material: MaterialDraft }
  | {
      type: "budget-material-edit";
      materialId: string;
      material: MaterialDraft;
    }
  | { type: "budget-material-remove"; materialId: string }
  | {
      type: "budget-apply-walls";
      materialId: string;
      stretches: readonly StretchRef[];
      /** Só no revestimento, e com um só trecho. Sem ela, o trecho inteiro. */
      areaMm2?: number;
    }
  | { type: "budget-apply-room"; materialId: string; roomId: string }
  | {
      type: "budget-clear-walls";
      stretches: readonly StretchRef[];
      materialType: MaterialType;
    }
  | {
      type: "budget-clear-room";
      roomId: string;
      materialType: MaterialType;
    }
  | {
      type: "budget-link";
      auxiliaryId: string;
      materialId: string;
      linked: boolean;
    }
  | {
      type: "budget-object-price";
      objectId: string;
      priceCents: number | null;
    }
  | { type: "budget-object-reviewed"; objectId: string }
  | { type: "budget-object-buying"; objectId: string; buying: boolean };

export interface BudgetEffects {
  /** O material citado: no novo, em cadastrar. `null` quando a operação não cita um. */
  readonly materialId: string | null;
  /** Materiais cujas aplicações deram lugar a outro do mesmo tipo, sem repetir (FR-022). */
  readonly replacedMaterialIds: readonly string[];
  readonly removedApplications: number;
  readonly removedLinks: number;
}

export const isBudgetEdit = (edit: {
  readonly type: string;
}): edit is BudgetEdit => edit.type.startsWith("budget-");

/** Os reais são o padrão. Um limite reduzido serve aos testes, pela mesma função (G-15). */
export interface BudgetEditLimits {
  readonly counts?: BudgetLimits;
  readonly characters: number;
}

const LIMITS: BudgetEditLimits = { characters: MAX_HOUSE_CHARACTERS };

const reject = (
  reason: Rejection["reason"],
  by: Rejection["by"] = null,
): Rejection => ({ reason, by, limits: null, issues: [] });

const WALL_TYPES: readonly MaterialType[] = ["paint", "covering"];
const ROOM_TYPES: readonly MaterialType[] = ["floor", "baseboard"];
/** Só piso e revestimento recebem um auxiliar (data-model.md § AuxiliaryLink). */
const LINKABLE: readonly MaterialType[] = ["floor", "covering"];

type Candidate =
  | { readonly budget: Budget; readonly materialId: string | null }
  | "unchanged"
  | Rejection;

const typesOf = (
  ...budgets: readonly Budget[]
): ReadonlyMap<string, MaterialType> =>
  new Map(
    budgets.flatMap(({ materials }) =>
      materials.map(({ id, type }) => [id, type] as const),
    ),
  );

/** O orçamento pedido, ainda por conferir. */
function candidateOf(house: House, edit: BudgetEdit): Candidate {
  const { budget } = house;
  const refs = budgetRefsOf(house.project, house.analysis, house.objects);
  const types = typesOf(budget);
  const found = (id: string) => budget.materials.find((item) => item.id === id);
  const missingStretch = (stretches: readonly StretchRef[]) =>
    stretches.find((stretch) => !refs.hasStretch(stretch));
  const next = (
    patch: Partial<Budget>,
    materialId: string | null = null,
  ): Candidate => ({ budget: { ...budget, ...patch }, materialId });

  switch (edit.type) {
    case "budget-material-add": {
      // A identidade por último: a que vier no pedido não vale.
      const checked = checkMaterial({
        ...edit.material,
        id: nextMaterialId(budget.materials),
      });
      if (!checked.ok) return reject("invalid-material");
      return next(
        { materials: [...budget.materials, checked.material] },
        checked.material.id,
      );
    }
    case "budget-material-edit": {
      const current = found(edit.materialId);
      if (!current) return reject("not-found");
      const checked = checkMaterial({ ...edit.material, id: current.id });
      if (!checked.ok) return reject("invalid-material");
      if (checked.material.type !== current.type)
        return reject("wrong-material-type");
      return next(
        {
          materials: budget.materials.map((item) =>
            item === current ? checked.material : item,
          ),
        },
        current.id,
      );
    }
    case "budget-material-remove": {
      const { materialId } = edit;
      if (!found(materialId)) return reject("not-found");
      return next(
        {
          materials: budget.materials.filter(({ id }) => id !== materialId),
          walls: budget.walls.filter((item) => item.materialId !== materialId),
          rooms: budget.rooms.filter((item) => item.materialId !== materialId),
          links: budget.links.filter(
            (item) =>
              item.materialId !== materialId && item.auxiliaryId !== materialId,
          ),
        },
        materialId,
      );
    }
    case "budget-apply-walls": {
      const material = found(edit.materialId);
      if (!material) return reject("not-found");
      if (!WALL_TYPES.includes(material.type))
        return reject("wrong-material-type");
      const targets = new Map(
        edit.stretches.map((stretch) => [keyOfStretch(stretch), stretch]),
      );
      const { areaMm2 } = edit;
      if (
        areaMm2 !== undefined &&
        (material.type !== "covering" || targets.size !== 1)
      )
        return reject("invalid-value");
      const missing = missingStretch(edit.stretches);
      if (missing)
        return reject("not-found", { entity: "wall", id: missing.wallId });
      return next(
        {
          walls: [
            ...budget.walls.filter(
              (item) =>
                !targets.has(keyOfStretch(item)) ||
                types.get(item.materialId) !== material.type,
            ),
            ...[...targets.values()].map(({ wallId, side, roomId }) => ({
              wallId,
              side,
              roomId,
              materialId: material.id,
              ...(areaMm2 === undefined ? {} : { areaMm2 }),
            })),
          ],
        },
        material.id,
      );
    }
    case "budget-apply-room": {
      const material = found(edit.materialId);
      if (!material) return reject("not-found");
      if (!ROOM_TYPES.includes(material.type))
        return reject("wrong-material-type");
      if (!refs.roomIds.has(edit.roomId))
        return reject("not-found", { entity: "room", id: edit.roomId });
      return next(
        {
          rooms: [
            ...budget.rooms.filter(
              (item) =>
                item.roomId !== edit.roomId ||
                types.get(item.materialId) !== material.type,
            ),
            { roomId: edit.roomId, materialId: material.id },
          ],
        },
        material.id,
      );
    }
    case "budget-clear-walls": {
      const missing = missingStretch(edit.stretches);
      if (missing)
        return reject("not-found", { entity: "wall", id: missing.wallId });
      const targets = new Set(edit.stretches.map(keyOfStretch));
      return next({
        walls: budget.walls.filter(
          (item) =>
            !targets.has(keyOfStretch(item)) ||
            types.get(item.materialId) !== edit.materialType,
        ),
      });
    }
    case "budget-clear-room":
      if (!refs.roomIds.has(edit.roomId))
        return reject("not-found", { entity: "room", id: edit.roomId });
      return next({
        rooms: budget.rooms.filter(
          (item) =>
            item.roomId !== edit.roomId ||
            types.get(item.materialId) !== edit.materialType,
        ),
      });
    case "budget-link": {
      const { auxiliaryId, materialId, linked } = edit;
      const [auxiliary, material] = [found(auxiliaryId), found(materialId)];
      if (!auxiliary || !material) return reject("not-found");
      if (auxiliary.type !== "auxiliary" || !LINKABLE.includes(material.type))
        return reject("wrong-material-type");
      const others = budget.links.filter(
        (item) =>
          item.auxiliaryId !== auxiliaryId || item.materialId !== materialId,
      );
      return next(
        {
          links: linked ? [...others, { auxiliaryId, materialId }] : others,
        },
        materialId,
      );
    }
    case "budget-object-price":
    case "budget-object-reviewed":
    case "budget-object-buying": {
      const { objectId } = edit;
      if (!refs.objectIds.has(objectId))
        return reject("not-found", { entity: "object", id: objectId });
      const current = budget.objectPrices.find(
        (item) => item.objectId === objectId,
      );
      const price = changedPrice(current ?? { objectId }, edit);
      return next({
        objectPrices: [
          ...budget.objectPrices.filter((item) => item !== current),
          // Sem preço e sem marca, o objeto não tem item.
          ...(price.priceCents === undefined && !price.notBuying
            ? []
            : [price]),
        ],
      });
    }
  }
}

/** data-model.md § Ciclo do preço de um objeto. */
function changedPrice(
  { objectId, priceCents, needsReview, notBuying }: ObjectPrice,
  edit: Extract<BudgetEdit, { type: `budget-object-${string}` }>,
): ObjectPrice {
  const price =
    edit.type === "budget-object-price"
      ? (edit.priceCents ?? undefined)
      : priceCents;
  // Informar, retirar e confirmar o preço encerram o "a conferir".
  const review = edit.type === "budget-object-buying" ? needsReview : undefined;
  const outside =
    edit.type === "budget-object-buying" ? !edit.buying : notBuying === true;
  return {
    objectId,
    ...(price === undefined ? {} : { priceCents: price }),
    ...(review ? { needsReview: true as const } : {}),
    ...(outside ? { notBuying: true as const } : {}),
  };
}

function rejectionOf(problem: BudgetProblem): Rejection {
  switch (problem.kind) {
    case "too-many":
      return reject(
        problem.part === "materials"
          ? "too-many-materials"
          : problem.part === "links"
            ? "too-many-links"
            : "too-many-applications",
      );
    case "invalid":
      return reject("invalid-value");
    case "unknown-reference":
      return reject("not-found");
    case "malformed":
    case "repeated":
      // Nenhuma operação monta um orçamento assim.
      return reject("unintended-change");
  }
}

function effectsOf(
  before: Budget,
  after: Budget,
  materialId: string | null,
): BudgetEffects {
  const { walls, rooms, links, replacedMaterialIds } = differencesOf(
    before,
    after,
  );
  return {
    materialId,
    replacedMaterialIds,
    removedApplications: walls.removed.length + rooms.removed.length,
    removedLinks: links.removed.length,
  };
}

/**
 * A-10: aceita se o texto novo cabe no máximo, ou se é menor que o atual. O atual só é montado quando o novo não cabe.
 */
function tooLarge(
  before: House,
  after: House,
  maximum: number,
): Rejection | null {
  const size = houseText(after).length;
  if (size <= maximum) return null;
  const current = houseText(before).length;
  return size < current
    ? null
    : { ...reject("house-too-large"), alreadyTooLarge: current > maximum };
}

export function proposeBudgetEdit(
  house: House,
  edit: BudgetEdit,
  limits: BudgetEditLimits = LIMITS,
): EditResult {
  const candidate = candidateOf(house, edit);
  if (candidate === "unchanged") return { ok: true, unchanged: true };
  if ("reason" in candidate) return { ok: false, rejection: candidate };

  const checked = checkBudget(
    candidate.budget,
    budgetRefsOf(house.project, house.analysis, house.objects),
    limits.counts,
  );
  if (!checked.ok)
    return { ok: false, rejection: rejectionOf(checked.problem) };
  // Os dois vêm na ordem do modelo: o mesmo conteúdo dá o mesmo texto.
  if (canonicalJson(checked.budget) === canonicalJson(house.budget))
    return { ok: true, unchanged: true };

  const next = assembleHouse(
    house.project,
    house.analysis,
    house.appearance,
    house.objects,
    emptied(checked.budget),
  );
  if (!checkBudgetIntent(house, next, edit))
    return { ok: false, rejection: reject("unintended-change") };
  const refused = tooLarge(house, next, limits.characters);
  if (refused) return { ok: false, rejection: refused };

  return {
    ok: true,
    unchanged: false,
    house: next,
    effects: {
      kind: "budget",
      resizedRoomIds: [],
      repositionedOpeningIds: [],
      unconfirmed: [],
      relinkedOpeningIds: [],
      divergentDimensionIds: [],
      object: null,
      budget: effectsOf(house.budget, next.budget, candidate.materialId),
    },
  };
}
