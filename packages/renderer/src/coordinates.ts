import type { Bounds } from "@repo/geometry/shapes";

/**
 * Única transformação entre o Geometry Core e a cena (FR-020 a FR-023, R-04, ADR-0004).
 *
 * - Projeto: milímetros, X para a direita e Y para cima na planta, Z como elevação.
 * - Cena: metros, Y para cima, como no Three.js.
 * - `(x, y, z) → (x − cx, z, −(y − cy)) ÷ 1000`. É uma rotação de −90° em torno de X com mudança de escala: não
 *   espelha a planta, e a esquerda de uma parede continua à esquerda.
 *
 * O centro é subtraído ainda em milímetros e em precisão dupla, antes de dividir, para que a precisão simples da
 * GPU erre no máximo 0,1 mm em toda a faixa do Geometry Core (NFR-001). A elevação não é deslocada. Nada é
 * arredondado (FR-023).
 */

/** data-model.md `SceneOrigin`: centro dos limites do projeto, em mm. Único deslocamento da casa (FR-022). */
export interface SceneOrigin {
  readonly xMm: number;
  readonly yMm: number;
}

/** Ponto do projeto, em mm. `z` é a elevação. */
export interface ProjectPoint {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** Ponto da cena, em metros, na ordem do Three.js. */
export type ScenePoint = readonly [x: number, y: number, z: number];

const MM_PER_METER = 1000;

/** Sem limites, como num projeto vazio, a cena fica na origem do projeto. */
export function sceneOriginOf(bounds: Bounds | null): SceneOrigin {
  if (bounds === null) return { xMm: 0, yMm: 0 };
  return {
    xMm: (bounds.min.x + bounds.max.x) / 2,
    yMm: (bounds.min.y + bounds.max.y) / 2,
  };
}

export function toScene(
  { x, y, z }: ProjectPoint,
  { xMm, yMm }: SceneOrigin,
): ScenePoint {
  return [
    (x - xMm) / MM_PER_METER,
    z / MM_PER_METER,
    -(y - yMm) / MM_PER_METER,
  ];
}

/** Inversa de `toScene`. */
export function toProject(
  [x, y, z]: ScenePoint,
  { xMm, yMm }: SceneOrigin,
): ProjectPoint {
  return {
    x: x * MM_PER_METER + xMm,
    y: -z * MM_PER_METER + yMm,
    z: y * MM_PER_METER,
  };
}
