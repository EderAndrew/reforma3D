import {
  copyPositionOf,
  moveBy,
  resized,
  restoredSize,
} from "@repo/furniture/frame";
import { isFurnitureTypeId, typeOf } from "@repo/furniture/catalog";
import { MAX_OBJECTS, MOVE_STEPS_MM } from "@repo/furniture/limits";
import {
  checkObject,
  type FurnitureObject,
  normalizeRotation,
  type ObjectIssue,
} from "@repo/furniture/object";
import type { FurnitureTypeId } from "@repo/furniture/catalog";
import { MAX_NAME_LENGTH } from "@repo/geometry/limits";
import {
  type Budget,
  checkBudget,
  type ObjectPrice,
} from "@repo/materials-budget/budget";
import { assembleHouse } from "./assemble.ts";
import { isColor } from "./appearance.ts";
import { budgetRefsOf, emptied } from "./budget-refs.ts";
import type { EditEffects, EditResult, Rejection } from "./edits.ts";
import type { House } from "./house.ts";
import { differencesOf } from "./intent.ts";
import { byId } from "./order.ts";
import {
  insertionPointOf,
  nextObjectId,
  nextObjectName,
  type ObjectRef,
} from "./objects.ts";

/**
 * Operações sobre os objetos (SPEC-005, contracts/editor-api.md § `/edits`). Não passam pelo Geometry Core: a casa nova
 * reúne o mesmo projeto, a mesma análise, a mesma aparência e os mesmos objetos que não foram citados (SC-013, R-05).
 * Cada operação monta o objeto candidato, confere o significado (`checkObject`) e depois a intenção (ADR-0009).
 */

export type ObjectChange =
  | "inserted"
  | "removed"
  | "duplicated"
  | "moved"
  | "rotated"
  | "resized"
  | "restored"
  | "elevated"
  | "painted"
  | "renamed";

export type MoveDirection = "front" | "back" | "left" | "right";

export type ObjectEdit =
  | { type: "object-insert"; objectType: FurnitureTypeId; roomId: string }
  | { type: "object-remove"; objectId: string }
  | { type: "object-move"; objectId: string; to: { xMm: number; yMm: number } }
  | {
      type: "object-move";
      objectId: string;
      step: { direction: MoveDirection; distanceMm: 100 | 10 };
    }
  | { type: "object-to-room"; objectId: string; roomId: string }
  | { type: "object-rotate"; objectId: string; toDeg: number }
  | { type: "object-rotate"; objectId: string; turn: "left" | "right" }
  | {
      type: "object-size";
      objectId: string;
      dimension: "width" | "depth" | "height";
      valueMm: number;
    }
  | { type: "object-restore-size"; objectId: string }
  | { type: "object-elevation"; objectId: string; valueMm: number }
  | { type: "object-color"; objectId: string; color: string | null }
  | { type: "object-name"; objectId: string; name: string }
  | { type: "object-duplicate"; objectId: string };

export const isObjectEdit = (edit: {
  readonly type: string;
}): edit is ObjectEdit => edit.type.startsWith("object-");

/** Como uma operação cita um ambiente que não existe. */
export interface RoomRef {
  readonly entity: "room";
  readonly id: string;
}

type Outcome =
  /** O objeto novo, ou o que ficou depois da operação; `null` quando o objeto sai. */
  | { readonly after: FurnitureObject | null; readonly change: ObjectChange }
  | Rejection;

const reject = (
  reason: Rejection["reason"],
  by: Rejection["by"],
  limits: Rejection["limits"] = null,
): Rejection => ({ reason, by, limits, issues: [] });

const refOf = (id: string): ObjectRef => ({ entity: "object", id });

const isWhole = (value: number): boolean => Number.isInteger(value);

const SAME_FIELDS: readonly (keyof FurnitureObject)[] = [
  "id",
  "type",
  "typeVersion",
  "name",
  "widthMm",
  "depthMm",
  "heightMm",
  "sizeOrigin",
  "position",
  "rotationDeg",
  "elevationMm",
  "color",
];

const sameValue = (a: unknown, b: unknown): boolean =>
  JSON.stringify(a) === JSON.stringify(b);

/** Os campos que diferem, em ordem fixa. */
function changedFields(
  before: FurnitureObject,
  after: FurnitureObject,
): readonly (keyof FurnitureObject)[] {
  return SAME_FIELDS.filter((field) => !sameValue(before[field], after[field]));
}

const clean = (value: number): number => value + 0;

const SIZE_FIELDS: readonly (keyof FurnitureObject)[] = [
  "widthMm",
  "depthMm",
  "heightMm",
];

/** Só a medida conta: a origem (`sizeOrigin`) e a posição podem mudar sem pedir conferência (G-11). */
const sizeChanged = (
  before: FurnitureObject,
  after: FurnitureObject,
): boolean =>
  changedFields(before, after).some((field) => SIZE_FIELDS.includes(field));

const priceIn = (house: House, objectId: string): ObjectPrice | undefined =>
  house.budget.objectPrices.find((item) => item.objectId === objectId);

/** Todo item tem preço ou marca: comparar os três campos também separa "sem item" de "com item". */
const samePrice = (a?: ObjectPrice, b?: ObjectPrice): boolean =>
  a?.priceCents === b?.priceCents &&
  a?.needsReview === b?.needsReview &&
  a?.notBuying === b?.notBuying;

/** No orçamento, uma operação de objeto só muda o preço do objeto citado, e como o ciclo do preço manda. */
function keptBudget(
  before: House,
  after: House,
  edit: ObjectEdit,
  target: string,
): boolean {
  const { materials, walls, rooms, links, objectPrices } = differencesOf(
    before.budget,
    after.budget,
  );
  if (
    [materials, walls, rooms, links].some((part) => part.changed.length > 0) ||
    objectPrices.changed.some(({ objectId }) => objectId !== target)
  )
    return false;
  const old = priceIn(before, target);
  const current = priceIn(after, target);
  switch (edit.type) {
    case "object-insert":
    case "object-remove":
      return current === undefined;
    case "object-duplicate":
      return samePrice(current, priceIn(before, edit.objectId));
    case "object-size":
    case "object-restore-size": {
      const was = before.objects.find(({ id }) => id === target);
      const now = after.objects.find(({ id }) => id === target);
      const review =
        was !== undefined &&
        now !== undefined &&
        old?.priceCents !== undefined &&
        sizeChanged(was, now);
      return samePrice(current, review ? { ...old, needsReview: true } : old);
    }
    default:
      return samePrice(current, old);
  }
}

/** Todos os desvios ficam aqui: o que cada operação pode mudar no objeto citado (data-model.md § Edit). */
function allowedFields(edit: ObjectEdit): readonly (keyof FurnitureObject)[] {
  switch (edit.type) {
    case "object-move":
    case "object-to-room":
      return ["position"];
    case "object-rotate":
      return ["rotationDeg"];
    case "object-size":
      return edit.dimension === "depth"
        ? ["depthMm", "sizeOrigin", "position"]
        : [edit.dimension === "width" ? "widthMm" : "heightMm", "sizeOrigin"];
    case "object-restore-size":
      return ["widthMm", "depthMm", "heightMm", "sizeOrigin", "position"];
    case "object-elevation":
      return ["elevationMm"];
    case "object-color":
      return ["color"];
    case "object-name":
      return ["name"];
    case "object-duplicate":
      return ["id", "name", "position"];
    case "object-insert":
    case "object-remove":
      return [];
  }
}

/**
 * Segunda conferência de uma alteração de objeto (ADR-0009): o projeto, a análise e a aparência são os mesmos; só o
 * objeto citado (ou o novo, ou o removido) é diferente, e só nos campos que a operação declara. No orçamento, só muda
 * o preço dele. `true` = respeitou.
 */
export function checkObjectIntent(
  before: House,
  after: House,
  edit: ObjectEdit,
): boolean {
  if (
    after.project !== before.project ||
    after.analysis !== before.analysis ||
    after.appearance !== before.appearance
  )
    return false;
  const was = new Map(before.objects.map((object) => [object.id, object]));
  const now = new Map(after.objects.map((object) => [object.id, object]));
  const adds =
    edit.type === "object-insert" || edit.type === "object-duplicate";
  const target =
    edit.type === "object-insert" || edit.type === "object-duplicate"
      ? [...now.keys()].find((id) => !was.has(id))
      : edit.objectId;
  if (target === undefined || !keptBudget(before, after, edit, target))
    return false;
  const expectedSize =
    before.objects.length + (adds ? 1 : edit.type === "object-remove" ? -1 : 0);
  if (after.objects.length !== expectedSize || now.size !== expectedSize)
    return false;
  for (const [id, object] of now)
    if (id !== target && was.get(id) !== object) return false;
  for (const id of was.keys()) if (id !== target && !now.has(id)) return false;
  const [old, current] = [was.get(target), now.get(target)];
  switch (edit.type) {
    case "object-insert":
      return old === undefined && current !== undefined;
    case "object-remove":
      return old !== undefined && current === undefined;
    case "object-duplicate": {
      const source = was.get(edit.objectId);
      return (
        source !== undefined &&
        current !== undefined &&
        old === undefined &&
        changedFields(source, current).every((field) =>
          allowedFields(edit).includes(field),
        ) &&
        changedFields(source, current).length >= 1
      );
    }
    default: {
      if (!old || !current) return false;
      const allowed = allowedFields(edit);
      return changedFields(old, current).every((field) =>
        allowed.includes(field),
      );
    }
  }
}

function rejectionOf(
  issue: ObjectIssue,
  edit: ObjectEdit,
  candidate: FurnitureObject,
): Rejection {
  // Na cópia, o objeto citado é o original: o novo ainda não existe para a pessoa.
  const by = refOf(
    edit.type === "object-duplicate" ? edit.objectId : candidate.id,
  );
  switch (issue.code) {
    case "out-of-range":
      return reject("out-of-range", by, {
        minimumMm: issue.min,
        maximumMm: issue.max,
      });
    case "top-too-high": {
      if (edit.type === "object-elevation")
        return reject("out-of-range", by, {
          minimumMm: 0,
          maximumMm: issue.max - issue.heightMm,
        });
      const height = typeOf(candidate.type).height;
      return reject("out-of-range", by, {
        minimumMm: height.minMm,
        maximumMm: Math.min(height.maxMm, issue.max - issue.elevationMm),
      });
    }
    case "outside-envelope":
      return reject("outside-envelope", by, {
        minimumMm: -issue.limitMm,
        maximumMm: issue.limitMm,
      });
    case "invalid-name":
      return reject("invalid-name", by, {
        minimumMm: 1,
        maximumMm: MAX_NAME_LENGTH,
      });
    case "invalid-color":
      return reject("invalid-color", by);
    case "unknown-type":
    case "unknown-type-version":
      return reject("invalid-value", by);
  }
}

const patched = (
  source: FurnitureObject,
  patch: Partial<FurnitureObject>,
): FurnitureObject => ({ ...source, ...patch });

/** O resultado pedido, ainda por conferir. */
function outcomeOf(house: House, edit: ObjectEdit): Outcome {
  const { objects } = house;
  const rooms = house.project.rooms;
  const roomRef = (id: string): RoomRef => ({ entity: "room", id });

  if (edit.type === "object-insert") {
    if (!isFurnitureTypeId(edit.objectType))
      return reject("invalid-value", null);
    if (!rooms.some(({ id }) => id === edit.roomId))
      return reject("not-found", roomRef(edit.roomId));
    if (objects.length >= MAX_OBJECTS)
      return reject("too-many-objects", null, {
        minimumMm: 0,
        maximumMm: MAX_OBJECTS,
      });
    const point = insertionPointOf(house, edit.roomId);
    if (!point) return reject("no-insertion-point", roomRef(edit.roomId));
    const type = typeOf(edit.objectType);
    return {
      change: "inserted",
      after: {
        id: nextObjectId(objects),
        type: type.id,
        typeVersion: type.version,
        name: nextObjectName(objects, type.name),
        widthMm: type.width.defaultMm,
        depthMm: type.depth.defaultMm,
        heightMm: type.height.defaultMm,
        sizeOrigin: { width: "catalog", depth: "catalog", height: "catalog" },
        position: { xMm: clean(point.x), yMm: clean(point.y) },
        rotationDeg: 0,
        elevationMm: type.defaultElevationMm,
      },
    };
  }

  const object = objects.find(({ id }) => id === edit.objectId);
  if (!object) return reject("not-found", refOf(edit.objectId));
  const by = refOf(object.id);
  const invalid = reject("invalid-value", by);

  switch (edit.type) {
    case "object-remove":
      return { change: "removed", after: null };
    case "object-move": {
      if ("to" in edit) {
        if (!Number.isFinite(edit.to.xMm) || !Number.isFinite(edit.to.yMm))
          return invalid;
        return {
          change: "moved",
          after: patched(object, {
            position: { xMm: clean(edit.to.xMm), yMm: clean(edit.to.yMm) },
          }),
        };
      }
      const { direction, distanceMm } = edit.step;
      if (
        !["front", "back", "left", "right"].includes(direction) ||
        !(MOVE_STEPS_MM as readonly number[]).includes(distanceMm)
      )
        return invalid;
      return {
        change: "moved",
        after: patched(object, {
          position: moveBy(object, direction, distanceMm),
        }),
      };
    }
    case "object-to-room": {
      if (!rooms.some(({ id }) => id === edit.roomId))
        return reject("not-found", roomRef(edit.roomId));
      const point = insertionPointOf(house, edit.roomId);
      if (!point) return reject("no-insertion-point", roomRef(edit.roomId));
      return {
        change: "moved",
        after: patched(object, {
          position: { xMm: clean(point.x), yMm: clean(point.y) },
        }),
      };
    }
    case "object-rotate": {
      let toDeg: number;
      if ("turn" in edit) {
        toDeg = object.rotationDeg + (edit.turn === "left" ? 90 : -90);
      } else {
        if (!Number.isFinite(edit.toDeg) || !isWhole(edit.toDeg))
          return invalid;
        ({ toDeg } = edit);
      }
      return {
        change: "rotated",
        after: patched(object, { rotationDeg: normalizeRotation(toDeg) }),
      };
    }
    case "object-size": {
      if (!Number.isFinite(edit.valueMm) || !isWhole(edit.valueMm))
        return invalid;
      if (!["width", "depth", "height"].includes(edit.dimension))
        return invalid;
      return {
        change: "resized",
        after: resized(object, edit.dimension, clean(edit.valueMm)),
      };
    }
    case "object-restore-size":
      return { change: "restored", after: restoredSize(object) };
    case "object-elevation":
      if (!Number.isFinite(edit.valueMm) || !isWhole(edit.valueMm))
        return invalid;
      return {
        change: "elevated",
        after: patched(object, { elevationMm: clean(edit.valueMm) }),
      };
    case "object-color": {
      if (
        edit.color !== null &&
        (typeof edit.color !== "string" || !isColor(edit.color))
      )
        return reject("invalid-color", by);
      const rest = Object.fromEntries(
        Object.entries(object).filter(([key]) => key !== "color"),
      ) as unknown as FurnitureObject;
      return {
        change: "painted",
        after: edit.color === null ? rest : { ...rest, color: edit.color },
      };
    }
    case "object-name":
      if (typeof edit.name !== "string")
        return reject("invalid-name", by, {
          minimumMm: 1,
          maximumMm: MAX_NAME_LENGTH,
        });
      return {
        change: "renamed",
        after: patched(object, { name: edit.name.trim() }),
      };
    case "object-duplicate": {
      if (objects.length >= MAX_OBJECTS)
        return reject("too-many-objects", null, {
          minimumMm: 0,
          maximumMm: MAX_OBJECTS,
        });
      return {
        change: "duplicated",
        after: patched(object, {
          id: nextObjectId(objects),
          name: nextObjectName(objects, typeOf(object.type).name),
          position: copyPositionOf(object),
        }),
      };
    }
  }
}

/** Mesma lista com o objeto trocado, posto ou tirado. Os outros ficam como a mesma referência. */
function withChange(
  objects: readonly FurnitureObject[],
  target: string,
  after: FurnitureObject | null,
): readonly FurnitureObject[] {
  const rest = objects.filter(({ id }) => id !== target);
  return Object.freeze((after ? [...rest, after] : rest).toSorted(byId));
}

/**
 * data-model.md § Ciclo do preço de um objeto: o único lugar em que uma operação de objeto mexe no orçamento, no mesmo
 * passo (R-05). Sem nada a ajustar, devolve o mesmo orçamento. `null`: a cópia não passou na conferência.
 */
function budgetAfter(
  house: House,
  edit: ObjectEdit,
  objects: readonly FurnitureObject[],
  target: string,
): Budget | null {
  const { budget } = house;
  const withPrices = (objectPrices: readonly ObjectPrice[]): Budget =>
    emptied({ ...budget, objectPrices });
  switch (edit.type) {
    case "object-remove": {
      const item = priceIn(house, target);
      return item
        ? withPrices(budget.objectPrices.filter((other) => other !== item))
        : budget;
    }
    case "object-duplicate": {
      const source = priceIn(house, edit.objectId);
      if (!source) return budget;
      // A ordem das identidades é a do modelo: quem a dá é a própria conferência.
      const checked = checkBudget(
        {
          ...budget,
          objectPrices: [
            ...budget.objectPrices,
            { ...source, objectId: target },
          ],
        },
        budgetRefsOf(house.project, house.analysis, objects),
      );
      return checked.ok ? checked.budget : null;
    }
    case "object-size":
    case "object-restore-size": {
      const item = priceIn(house, target);
      const was = house.objects.find(({ id }) => id === target);
      const now = objects.find(({ id }) => id === target);
      if (
        item?.priceCents === undefined ||
        item.needsReview ||
        !was ||
        !now ||
        !sizeChanged(was, now)
      )
        return budget;
      return withPrices(
        budget.objectPrices.map((other) =>
          other === item ? { ...item, needsReview: true } : other,
        ),
      );
    }
    default:
      return budget;
  }
}

const EMPTY_EFFECTS = {
  resizedRoomIds: [],
  repositionedOpeningIds: [],
  unconfirmed: [],
  relinkedOpeningIds: [],
  divergentDimensionIds: [],
} as const;

export function proposeObjectEdit(house: House, edit: ObjectEdit): EditResult {
  const outcome = outcomeOf(house, edit);
  if ("reason" in outcome) return { ok: false, rejection: outcome };
  const { after, change } = outcome;
  const targetId =
    after !== null &&
    (edit.type === "object-insert" || edit.type === "object-duplicate")
      ? after.id
      : (edit as { objectId: string }).objectId;
  const before = house.objects.find(({ id }) => id === targetId);

  if (after) {
    const checked = checkObject(after);
    if (!checked.ok)
      return { ok: false, rejection: rejectionOf(checked.issue, edit, after) };
    if (before && changedFields(before, after).length === 0)
      return { ok: true, unchanged: true };
  }

  const unintended = (): EditResult => ({
    ok: false,
    rejection: reject("unintended-change", refOf(targetId)),
  });
  const objects = withChange(house.objects, targetId, after);
  const budget = budgetAfter(house, edit, objects, targetId);
  if (!budget) return unintended();
  const next = assembleHouse(
    house.project,
    house.analysis,
    house.appearance,
    objects,
    budget,
  );
  if (!checkObjectIntent(house, next, edit)) return unintended();
  const effects: EditEffects = {
    kind: "objects",
    ...EMPTY_EFFECTS,
    object: { id: targetId, change },
  };
  return { ok: true, unchanged: false, house: next, effects };
}
