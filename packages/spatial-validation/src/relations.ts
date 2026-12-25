import { frameOf, type ObjectFrame } from "@repo/furniture/frame";

import { relationOf } from "./checks/pairs.ts";
import { SPATIAL_TOLERANCE_MM as TOLERANCE_MM } from "./limits.ts";
import {
  type Face,
  isAlongside,
  isStacked,
  type Surfaces,
} from "./planar/contact.ts";
import { byText, type ElementRef } from "./report.ts";
import type { SpatialInput } from "./same-input.ts";
import { houseSolid } from "./solids/house-solid.ts";
import { objectSolid, surfacesOf } from "./solids/object-solid.ts";
import { roomSolids, roomsUnder } from "./solids/room-solid.ts";

/** De que lado do objeto está o que encosta nele, pelos lados do próprio objeto. */
export type TouchSide = "front" | "back" | "left" | "right" | "above" | "below";

export interface Touching {
  readonly element: ElementRef;
  readonly side: TouchSide;
}

export interface ObjectRelations {
  /** Contato com área (FR-023): móveis e paredes. Não é apoio nem estabilidade. */
  readonly touching: readonly Touching[];
  /** Volumes que se cruzam sem partes que se cruzam: não é resultado (FR-032). */
  readonly partsClear: readonly ElementRef[];
  readonly roomIds: readonly string[];
}

/**
 * O que o painel do objeto selecionado mostra além dos resultados (SPEC-006, FR-032, FR-073, FR-083). Não gera
 * resultado. `null` para o que não é um objeto da casa, ou que não pode ser representado.
 */
export function relationsOf(
  { project, analysis, objects }: SpatialInput,
  element: ElementRef,
): ObjectRelations | null {
  if (element.entity !== "object") return null;
  const object = objects.find(({ id }) => id === element.id);
  const solid = object && objectSolid(object);
  if (!object || !solid) return null;

  const frame = frameOf(object);
  const own = surfacesOf(solid);
  const touching: Touching[] = [];
  const partsClear: ElementRef[] = [];
  const touch = (ref: ElementRef, other: Surfaces) => {
    for (const side of sidesTouching(own, other, frame))
      touching.push({ element: ref, side });
  };

  for (const wall of houseSolid(project, analysis).walls.toSorted((a, b) =>
    byText(a.wallId, b.wallId),
  ))
    touch(
      { entity: "wall", id: wall.wallId },
      { pieces: wall.pieces, faces: wall.sides },
    );

  for (const other of objects.toSorted((a, b) => byText(a.id, b.id))) {
    if (other.id === object.id) continue;
    const otherSolid = objectSolid(other);
    if (!otherSolid) continue;
    const ref: ElementRef = { entity: "object", id: other.id };
    const { kind } = relationOf(solid, otherSolid);
    if (kind === "collision" || kind === "possible-collision") continue;
    if (kind === "parts-clear") partsClear.push(ref);
    touch(ref, surfacesOf(otherSolid));
  }

  return {
    touching,
    partsClear,
    roomIds: roomsUnder(solid.volume, roomSolids(analysis)),
  };
}

/** Os lados do objeto em que há contato, cada um uma vez. */
function sidesTouching(
  own: Surfaces,
  other: Surfaces,
  frame: ObjectFrame,
): ReadonlySet<TouchSide> {
  const sides = new Set<TouchSide>();
  for (const a of own.pieces)
    for (const b of other.pieces) {
      if (!isStacked(a, b)) continue;
      sides.add(
        Math.abs(a.baseMm - b.topMm) <= TOLERANCE_MM ? "below" : "above",
      );
    }
  for (const a of own.faces)
    if (other.faces.some((b) => isAlongside(a, b))) sides.add(sideOf(a, frame));
  return sides;
}

/** O lado do objeto para onde a face mais aponta. */
function sideOf({ nx, ny }: Face, { front, right }: ObjectFrame): TouchSide {
  const ahead = nx * front[0] + ny * front[1];
  const aside = nx * right[0] + ny * right[1];
  if (Math.abs(ahead) >= Math.abs(aside)) return ahead > 0 ? "front" : "back";
  return aside > 0 ? "right" : "left";
}
