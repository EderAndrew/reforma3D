import type { Point } from "../math/shapes.ts";
import type { Project, Wall } from "../project/types.ts";

/** Montagem das fixtures. Uso interno: não faz parte da interface pública. */

const confirmed = <Value>(value: Value) =>
  ({ value, source: "user", status: "confirmed" }) as const;

/** Parede com altura de 2.700 mm a partir do piso. Os pontos ficam no eixo. */
export const buildWall = (
  id: string,
  start: readonly [x: number, y: number],
  end: readonly [x: number, y: number],
  thicknessMm: number,
): Wall => ({
  id,
  start: confirmed(toPoint(start)),
  end: confirmed(toPoint(end)),
  thickness: confirmed(thicknessMm),
  height: confirmed(2700),
  baseElevation: confirmed(0),
});

export const buildProject = (
  id: string,
  name: string,
  walls: readonly Wall[],
): Project => ({
  schemaVersion: 1,
  kind: "project",
  id,
  name,
  unit: "mm",
  walls,
});

const toPoint = ([x, y]: readonly [x: number, y: number]): Point => ({ x, y });
