import type { MeasurementRef, Project } from "@repo/geometry/project";
import type { Budget, MaterialType } from "@repo/materials-budget/budget";
import type { BudgetEdit } from "./budget-edits.ts";
import type { House } from "./house.ts";
import { canonicalJson } from "./house-text.ts";
import { keyOfStretch } from "./stretches.ts";

/**
 * Segunda conferência de uma alteração: o que mudou no projeto é só o que a operação declarou (FR-053, ADR-0009). A
 * validação do Geometry Core aceita plantas válidas que ninguém pediu. Uso interno.
 */

/** Uma medida, ou outro campo de qualquer entidade do projeto. */
export interface DeclaredChange {
  readonly entity: MeasurementRef["entity"] | "room" | "dimension" | "project";
  readonly id: string;
  readonly field: string;
}

const keyOf = ({ entity, id, field }: DeclaredChange): string =>
  JSON.stringify([entity, id, field]);

/** Tudo o que o projeto guarda, campo a campo, sem depender da ordem das listas. */
function contentsOf(project: Project): ReadonlyMap<string, string> {
  const contents = new Map<string, string>();
  const put = (
    entity: DeclaredChange["entity"],
    id: string,
    fields: Readonly<Record<string, unknown>>,
  ) => {
    for (const [field, value] of Object.entries(fields))
      contents.set(keyOf({ entity, id, field }), textOf(value));
  };
  const {
    walls,
    rooms,
    openings,
    virtualBoundaries,
    dimensions,
    ...properties
  } = project;
  put("project", "", properties);
  for (const { id, ...fields } of walls) put("wall", id, { id, ...fields });
  for (const { id, ...fields } of openings)
    put("opening", id, { id, ...fields });
  for (const { id, ...fields } of virtualBoundaries)
    put("virtualBoundary", id, { id, ...fields });
  for (const { id, ...fields } of dimensions)
    put("dimension", id, { id, ...fields });
  for (const { id, name, walls: faces } of rooms)
    put("room", id, {
      id,
      name,
      walls: faces.map(({ wallId, side }) => `${side}:${wallId}`).sort(),
    });
  return contents;
}

/** Um texto igual para o mesmo conteúdo, em qualquer ordem dos campos. */
const textOf = (value: unknown): string =>
  JSON.stringify(value, (_, item: unknown) =>
    typeof item === "object" && item !== null && !Array.isArray(item)
      ? Object.fromEntries(
          Object.entries(item).sort(([a], [b]) => (a < b ? -1 : 1)),
        )
      : item,
  );

/** Campos que mudaram, surgiram ou sumiram sem terem sido declarados. Vazio quando a intenção foi respeitada. */
export function undeclaredChanges(
  before: Project,
  after: Project,
  declared: readonly DeclaredChange[],
): readonly string[] {
  const allowed = new Set(declared.map(keyOf));
  const [old, current] = [contentsOf(before), contentsOf(after)];
  return [...new Set([...old.keys(), ...current.keys()])].filter(
    (key) => old.get(key) !== current.get(key) && !allowed.has(key),
  );
}

const typesOf = (
  ...budgets: readonly Budget[]
): ReadonlyMap<string, MaterialType> =>
  new Map(
    budgets.flatMap(({ materials }) =>
      materials.map(({ id, type }) => [id, type] as const),
    ),
  );

/** Os itens que entraram, saíram ou mudaram, dos dois lados. */
function differences<Item>(
  before: readonly Item[],
  after: readonly Item[],
  keyOf: (item: Item) => string,
): { readonly changed: readonly Item[]; readonly removed: readonly Item[] } {
  const textsOf = (items: readonly Item[]) =>
    new Map(items.map((item) => [keyOf(item), canonicalJson(item)]));
  const [was, now] = [textsOf(before), textsOf(after)];
  const differs = (item: Item) => was.get(keyOf(item)) !== now.get(keyOf(item));
  return {
    changed: [...before.filter(differs), ...after.filter(differs)],
    removed: before.filter((item) => !now.has(keyOf(item))),
  };
}

export function differencesOf(before: Budget, after: Budget) {
  const types = typesOf(before, after);
  const typeOf = (materialId: string) => types.get(materialId) ?? "";
  return {
    materials: differences(before.materials, after.materials, ({ id }) => id),
    walls: differences(before.walls, after.walls, (item) =>
      JSON.stringify([keyOfStretch(item), typeOf(item.materialId)]),
    ),
    rooms: differences(before.rooms, after.rooms, (item) =>
      JSON.stringify([item.roomId, typeOf(item.materialId)]),
    ),
    links: differences(before.links, after.links, (item) =>
      JSON.stringify([item.auxiliaryId, item.materialId]),
    ),
    objectPrices: differences(
      before.objectPrices,
      after.objectPrices,
      ({ objectId }) => objectId,
    ),
    replacedMaterialIds: replacedIn(before, after, typeOf),
    typeOf,
  };
}

/** Os materiais cuja aplicação deu lugar a outro do mesmo tipo no mesmo lugar. Retirar não é substituir. */
function replacedIn(
  before: Budget,
  after: Budget,
  typeOf: (materialId: string) => string,
): readonly string[] {
  const placesOf = ({ walls, rooms }: Budget) =>
    new Map([
      ...walls.map(
        (item) =>
          [
            JSON.stringify([keyOfStretch(item), typeOf(item.materialId)]),
            item.materialId,
          ] as const,
      ),
      ...rooms.map(
        (item) =>
          [
            JSON.stringify([item.roomId, typeOf(item.materialId)]),
            item.materialId,
          ] as const,
      ),
    ]);
  const now = placesOf(after);
  return [
    ...new Set(
      [...placesOf(before)].flatMap(([place, materialId]) => {
        const current = now.get(place);
        return current === undefined || current === materialId
          ? []
          : [materialId];
      }),
    ),
  ].sort();
}

/**
 * Segunda conferência (ADR-0009): o resto da casa é o mesmo, e no orçamento só mudou o que a operação cita.
 * `true` = respeitou.
 */
export function checkBudgetIntent(
  before: House,
  after: House,
  edit: BudgetEdit,
): boolean {
  if (
    after.project !== before.project ||
    after.analysis !== before.analysis ||
    after.appearance !== before.appearance ||
    after.objects !== before.objects
  )
    return false;
  const { materials, walls, rooms, links, objectPrices, typeOf } =
    differencesOf(before.budget, after.budget);
  const only = <Item>(
    { changed }: { readonly changed: readonly Item[] },
    allowed: (item: Item) => boolean = () => false,
  ) => changed.every(allowed);
  const known = new Set(before.budget.materials.map(({ id }) => id));
  const targets = new Set(
    "stretches" in edit ? edit.stretches.map(keyOfStretch) : [],
  );
  const cites = (materialId: string) =>
    "materialId" in edit && edit.materialId === materialId;

  switch (edit.type) {
    case "budget-material-add":
      return (
        only(materials, ({ id }) => !known.has(id)) &&
        materials.changed.length === 1 &&
        only(walls) &&
        only(rooms) &&
        only(links) &&
        only(objectPrices)
      );
    case "budget-material-edit":
      return (
        only(materials, ({ id }) => cites(id)) &&
        only(walls) &&
        only(rooms) &&
        only(links) &&
        only(objectPrices)
      );
    case "budget-material-remove":
      return (
        only(materials, ({ id }) => cites(id)) &&
        only(walls, ({ materialId }) => cites(materialId)) &&
        only(rooms, ({ materialId }) => cites(materialId)) &&
        only(
          links,
          ({ auxiliaryId, materialId }) =>
            cites(auxiliaryId) || cites(materialId),
        ) &&
        only(objectPrices)
      );
    case "budget-apply-walls":
    case "budget-clear-walls": {
      const type =
        edit.type === "budget-clear-walls"
          ? edit.materialType
          : typeOf(edit.materialId);
      return (
        only(
          walls,
          (item) =>
            targets.has(keyOfStretch(item)) && typeOf(item.materialId) === type,
        ) &&
        only(materials) &&
        only(rooms) &&
        only(links) &&
        only(objectPrices)
      );
    }
    case "budget-apply-room":
    case "budget-clear-room": {
      const type =
        edit.type === "budget-clear-room"
          ? edit.materialType
          : typeOf(edit.materialId);
      return (
        only(
          rooms,
          (item) =>
            item.roomId === edit.roomId && typeOf(item.materialId) === type,
        ) &&
        only(materials) &&
        only(walls) &&
        only(links) &&
        only(objectPrices)
      );
    }
    case "budget-link":
      return (
        only(
          links,
          ({ auxiliaryId, materialId }) =>
            auxiliaryId === edit.auxiliaryId && cites(materialId),
        ) &&
        only(materials) &&
        only(walls) &&
        only(rooms) &&
        only(objectPrices)
      );
    case "budget-object-price":
    case "budget-object-reviewed":
    case "budget-object-buying":
      return (
        only(objectPrices, ({ objectId }) => objectId === edit.objectId) &&
        only(materials) &&
        only(walls) &&
        only(rooms) &&
        only(links)
      );
  }
}
