import { frameOf } from "@repo/furniture/frame";
import type { Point, Polygon } from "@repo/geometry/shapes";

import { houseArea, isWhollyOutside } from "./checks/bounds.ts";
import { SPATIAL_TOLERANCE_MM as TOLERANCE_MM } from "./limits.ts";
import { clipped, verticalOverlap } from "./planar/overlap.ts";
import type { Piece } from "./planar/piece.ts";
import { byText, type ElementRef } from "./report.ts";
import type { SpatialInput } from "./same-input.ts";
import { houseSolid } from "./solids/house-solid.ts";
import {
  type ObjectSolid,
  objectSolid,
  surfacesOf,
} from "./solids/object-solid.ts";

/** Quanto sobra em volta de um móvel, pelos lados dele (SPEC-006, FR-080 a FR-085, R-09). */

export type Distance =
  | {
      readonly kind: "free";
      /** Da face do volume até a primeira parte do obstáculo. Zero quando ele está a até τ. */
      readonly valueMm: number;
      readonly obstacle: ElementRef;
    }
  /** O obstáculo cruza o plano da face: já ocupa aquele lado. */
  | { readonly kind: "inside"; readonly obstacle: ElementRef }
  /** Nada até o limite da casa. */
  | { readonly kind: "none" };

export interface DistancesAround {
  readonly front: Distance;
  readonly back: Distance;
  readonly left: Distance;
  readonly right: Distance;
}

interface Obstacle {
  readonly element: ElementRef;
  readonly pieces: readonly Piece[];
}

/** A faixa de uma face: o que está à frente dela, na largura e na altura do objeto. */
interface Band {
  /** O sentido pedido e a perpendicular a ele, na planta. */
  readonly ahead: Point;
  readonly across: Point;
  readonly origin: Point;
  /** Do centro até a face, e meia largura da face. */
  readonly faceMm: number;
  readonly halfMm: number;
}

/**
 * `null` para o que não é um objeto da casa, não pode ser representado ou está todo fora dela. Limites virtuais não são
 * paredes, e os vãos já saíram delas: a medida segue por eles (FR-084).
 */
export function distancesAround(
  { project, analysis, objects }: SpatialInput,
  objectId: string,
): DistancesAround | null {
  const object = objects.find(({ id }) => id === objectId);
  const solid = object && objectSolid(object);
  if (!object || !solid) return null;
  // Sem ambientes, ou com um buraco na área, não há "fora" nem limite da casa.
  const area = project.rooms.length > 0 ? houseArea(project, analysis) : null;
  if (area && isWhollyOutside(solid, area)) return null;

  const obstacles: Obstacle[] = houseSolid(project, analysis)
    .walls.toSorted((a, b) => byText(a.wallId, b.wallId))
    .map(({ wallId, pieces }) => ({
      element: { entity: "wall", id: wallId },
      pieces,
    }));
  for (const other of objects.toSorted((a, b) => byText(a.id, b.id))) {
    const otherSolid = other.id === objectId ? null : objectSolid(other);
    if (otherSolid && !isRugOnFloor(otherSolid))
      obstacles.push({
        element: { entity: "object", id: other.id },
        pieces: surfacesOf(otherSolid).pieces,
      });
  }

  const { front, right } = frameOf(object);
  const origin = { x: object.position.xMm, y: object.position.yMm };
  const toward = ([x, y]: readonly [number, number], sign: 1 | -1) => ({
    x: x * sign,
    y: y * sign,
  });
  const [halfWidth, halfDepth] = [object.widthMm / 2, object.depthMm / 2];
  const measure = (ahead: Point, faceMm: number, halfMm: number): Distance => {
    const band: Band = {
      ahead,
      across: { x: -ahead.y, y: ahead.x },
      origin,
      faceMm,
      halfMm,
    };
    return nearest(band, solid.volume, obstacles, area?.pieces ?? null);
  };

  return {
    front: measure(toward(front, 1), halfDepth, halfWidth),
    back: measure(toward(front, -1), halfDepth, halfWidth),
    left: measure(toward(right, -1), halfWidth, halfDepth),
    right: measure(toward(right, 1), halfWidth, halfDepth),
  };
}

const isRugOnFloor = ({ object, volume }: ObjectSolid) =>
  object.type === "rug" && volume.baseMm <= TOLERANCE_MM;

function nearest(
  band: Band,
  volume: Piece,
  obstacles: readonly Obstacle[],
  area: readonly Piece[] | null,
): Distance {
  // Além do ponto mais distante da casa dentro da faixa, nada conta.
  const endMm = area
    ? Math.max(
        0,
        ...area.map(({ polygon }) => reach(band, polygon)?.to ?? -Infinity),
      )
    : Infinity;
  let found: Distance = { kind: "none" };
  let best = Infinity;
  for (const { element, pieces } of obstacles)
    for (const piece of pieces) {
      if (!(verticalOverlap(volume, piece) > TOLERANCE_MM)) continue;
      const span = reach(band, piece.polygon);
      // Todo atrás do plano da face, ou além da casa.
      if (!span || span.to <= TOLERANCE_MM || span.from > endMm) continue;
      if (span.from < -TOLERANCE_MM)
        return { kind: "inside", obstacle: element };
      const valueMm = span.from <= TOLERANCE_MM ? 0 : span.from;
      // Num empate, fica o primeiro na ordem: a diferença só de erro binário não decide.
      if (valueMm < best - 1e-6) {
        best = valueMm;
        found = { kind: "free", valueMm, obstacle: element };
      }
    }
  return found;
}

/**
 * De onde até onde o contorno vai à frente da face, dentro da faixa. `null` quando ele não entra nela em mais que τ.
 */
function reach(
  { ahead, across, origin, faceMm, halfMm }: Band,
  polygon: Polygon,
): { readonly from: number; readonly to: number } | null {
  const centre = origin.x * across.x + origin.y * across.y;
  const within = clipped(
    clipped(polygon, across.x, across.y, centre + halfMm),
    -across.x,
    -across.y,
    halfMm - centre,
  );
  const sides = within.map(({ x, y }) => x * across.x + y * across.y);
  if (!(Math.max(...sides) - Math.min(...sides) > TOLERANCE_MM)) return null;
  const face = origin.x * ahead.x + origin.y * ahead.y + faceMm;
  const depths = within.map(({ x, y }) => x * ahead.x + y * ahead.y - face);
  return { from: Math.min(...depths), to: Math.max(...depths) };
}
