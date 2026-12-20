import type { FurnitureTypeId } from "./catalog.ts";
import {
  TONES,
  type Paint,
  type Primitive,
  type Shape,
  type Tone,
  type Vec3,
} from "./parts.ts";
import { armchairShape } from "./shapes/armchair.ts";
import { bedShape } from "./shapes/bed.ts";
import { cabinetShape } from "./shapes/cabinet.ts";
import { chairShape } from "./shapes/chair.ts";
import { coffeeTableShape } from "./shapes/coffee-table.ts";
import { dresserShape } from "./shapes/dresser.ts";
import { nightstandShape } from "./shapes/nightstand.ts";
import { pictureShape } from "./shapes/picture.ts";
import { plantShape } from "./shapes/plant.ts";
import { refrigeratorShape } from "./shapes/refrigerator.ts";
import { rugShape } from "./shapes/rug.ts";
import { sofaShape } from "./shapes/sofa.ts";
import { stoveShape } from "./shapes/stove.ts";
import { tableShapeOf } from "./shapes/table.ts";
import { televisionShape } from "./shapes/television.ts";
import { toiletShape } from "./shapes/toilet.ts";
import { tvStandShape } from "./shapes/tv-stand.ts";
import { vanityShape } from "./shapes/vanity.ts";
import { wardrobeShape } from "./shapes/wardrobe.ts";
import { washingMachineShape } from "./shapes/washing-machine.ts";

/**
 * A forma de um objeto: primitivas no espaço local, em mm, derivadas só das três medidas e do tipo (SPEC-005, FR-030
 * a FR-038). Sem arquivo externo, sem chanfro, foscas e de cor sólida. A união das caixas das primitivas é exatamente
 * `[−L/2, L/2] × [−P/2, P/2] × [0, A]` (V-03).
 */
export { TONES };
export type { Paint, Primitive, Shape, Tone };

type ShapeFunction = (
  width: number,
  depth: number,
  height: number,
) => Primitive[];

const SHAPES: Readonly<Record<FurnitureTypeId, ShapeFunction>> = {
  sofa: sofaShape,
  armchair: armchairShape,
  "tv-stand": tvStandShape,
  "coffee-table": coffeeTableShape,
  television: televisionShape,
  bed: bedShape,
  wardrobe: wardrobeShape,
  nightstand: nightstandShape,
  dresser: dresserShape,
  refrigerator: refrigeratorShape,
  stove: stoveShape,
  cabinet: cabinetShape,
  table: tableShapeOf,
  chair: chairShape,
  toilet: toiletShape,
  vanity: vanityShape,
  "washing-machine": washingMachineShape,
  rug: rugShape,
  plant: plantShape,
  picture: pictureShape,
};

export function shapeOf(object: {
  readonly type: FurnitureTypeId;
  readonly widthMm: number;
  readonly depthMm: number;
  readonly heightMm: number;
}): Shape {
  return SHAPES[object.type](object.widthMm, object.depthMm, object.heightMm);
}

/** O menor volume que contém todas as primitivas. */
export function extentsOf(shape: Shape): { min: Vec3; max: Vec3 } {
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (const primitive of shape) {
    for (let axis = 0; axis < 3; axis += 1) {
      min[axis] = Math.min(
        min[axis] ?? Infinity,
        primitive.min[axis] ?? Infinity,
      );
      max[axis] = Math.max(
        max[axis] ?? -Infinity,
        primitive.max[axis] ?? -Infinity,
      );
    }
  }
  return { min, max };
}
