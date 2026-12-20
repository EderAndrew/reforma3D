import type { FurnitureObject } from "@repo/furniture/object";
import { innermostPoint } from "@repo/geometry/primitives";
import { classifyPointInPolygon } from "@repo/geometry/relations";
import type { House } from "./house.ts";
import { byId } from "./order.ts";

/**
 * Perguntas sobre os objetos e a casa (SPEC-005, contracts/editor-api.md § `/objects`). Só leem `house.analysis`, já
 * pronta, e as funções públicas do Geometry Core: nada valida nem analisa o projeto (SC-013).
 */

/** Como uma operação cita um objeto. A identidade sozinha nunca basta: ela vale só com o tipo da entidade (R-03). */
export interface ObjectRef {
  readonly entity: "object";
  readonly id: string;
}

interface Point {
  readonly x: number;
  readonly y: number;
}

const compare = (a: string, b: string): number => a.localeCompare(b, "pt-BR");

/** `[id, polygon]` dos ambientes com medidas, em ordem de identidade. */
function measuredRooms(
  house: House,
): readonly (readonly [string, readonly Point[]])[] {
  return house.analysis.rooms
    .flatMap((room) =>
      room.available ? [[room.id, room.polygon] as const] : [],
    )
    .toSorted(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
}

/**
 * O primeiro ambiente, em ordem de identidade, cujo polígono interno contém o ponto ou o tem na borda. `null` é "Fora
 * dos ambientes" (O2).
 */
export function referenceRoomOf(house: House, point: Point): string | null {
  for (const [id, polygon] of measuredRooms(house)) {
    const located = classifyPointInPolygon(point, polygon);
    if (located.ok && located.value !== "outside") return id;
  }
  return null;
}

/** O ponto interno mais distante dos lados, ou `null` se o ambiente não existe ou não tem medidas (P-05). */
export function insertionPointOf(house: House, roomId: string): Point | null {
  const found = measuredRooms(house).find(([id]) => id === roomId);
  if (!found) return null;
  const inner = innermostPoint(found[1]);
  return inner.ok ? inner.value.point : null;
}

export interface ObjectGroup {
  /** `null` é "Fora dos ambientes", sempre o último. */
  readonly roomId: string | null;
  readonly objects: readonly FurnitureObject[];
}

/** Ambientes por nome (`pt-BR`) e depois por identidade; dentro do grupo, por nome e depois por identidade. */
export function objectsByRoom(house: House): readonly ObjectGroup[] {
  const groups = new Map<string | null, FurnitureObject[]>();
  for (const object of house.objects) {
    const roomId = referenceRoomOf(house, {
      x: object.position.xMm,
      y: object.position.yMm,
    });
    groups.set(roomId, [...(groups.get(roomId) ?? []), object]);
  }
  const names = new Map(house.project.rooms.map(({ id, name }) => [id, name]));
  const nameOf = (roomId: string): string => names.get(roomId) ?? roomId;
  return [...groups]
    .toSorted(([a], [b]) => {
      if (a === null) return b === null ? 0 : 1;
      if (b === null) return -1;
      return compare(nameOf(a), nameOf(b)) || (a < b ? -1 : a > b ? 1 : 0);
    })
    .map(([roomId, objects]) => ({
      roomId,
      objects: objects.toSorted(
        (a, b) => compare(a.name, b.name) || byId(a, b),
      ),
    }));
}

/** `objeto-N` com o menor `N` livre. Com no máximo 200 objetos, sempre há um (R-03). */
export function nextObjectId(
  objects: readonly { readonly id: string }[],
): string {
  const used = new Set(objects.map(({ id }) => id));
  let n = 1;
  while (used.has(`objeto-${String(n)}`)) n += 1;
  return `objeto-${String(n)}`;
}

/** O nome do tipo, se livre; senão "Tipo N" com o menor `N ≥ 2` livre (R-06). */
export function nextObjectName(
  objects: readonly { readonly name: string }[],
  typeName: string,
): string {
  const used = new Set(objects.map(({ name }) => name));
  if (!used.has(typeName)) return typeName;
  let n = 2;
  while (used.has(`${typeName} ${String(n)}`)) n += 1;
  return `${typeName} ${String(n)}`;
}
