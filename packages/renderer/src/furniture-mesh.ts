import { MAX_OBJECT_TRIANGLES } from "@repo/furniture/limits";
import type { FurnitureObject } from "@repo/furniture/object";
import { shapeOf } from "@repo/furniture/shapes";
import { type SceneOrigin, type ScenePoint, toScene } from "./coordinates.ts";
import {
  buildShapeMesh,
  type FurnitureMesh,
  type FurnitureMeshResult,
  type FurniturePart,
} from "./mesh/furniture-shape.ts";

/**
 * A malha de um objeto de mobília e o lugar dele na cena (SPEC-005, contracts/renderer-furniture.md). A malha fica no
 * espaço local do objeto e depende só do tipo e das medidas: mover e girar mudam só `placementOf` (FR-089). Nada é
 * guardado.
 */

export type { FurnitureMesh, FurnitureMeshResult, FurniturePart };

/** Triângulos sem índice, um trecho por primitiva. O teto é conferido antes de alocar (SEC-004). */
export function buildFurnitureMesh(
  object: FurnitureObject,
): FurnitureMeshResult {
  return buildShapeMesh(shapeOf(object), object.id, MAX_OBJECT_TRIANGLES);
}

export interface FurniturePlacement {
  /** `toScene` do centro da base, com a elevação. */
  readonly position: ScenePoint;
  /** O anti-horário da vista superior é o giro positivo em torno do `Y` da cena. */
  readonly rotationY: number;
}

export function placementOf(
  object: FurnitureObject,
  origin: SceneOrigin,
): FurniturePlacement {
  return {
    position: toScene(
      { x: object.position.xMm, y: object.position.yMm, z: object.elevationMm },
      origin,
    ),
    rotationY: (object.rotationDeg * Math.PI) / 180,
  };
}
