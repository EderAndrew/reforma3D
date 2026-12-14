/**
 * A ponta que fica parada e o sentido de crescimento de uma abertura, para mostrar na cena antes de aplicar (SPEC-004,
 * FR-063, P-07). Na largura, fica parada a borda de início, a que a posição usa; ao mudar a altura, a parte de baixo. Só
 * linhas: nada do modelo muda. Em metros, na cena, pela única transformação do projeto (FR-020).
 */
import { toScene, type SceneOrigin } from "@repo/renderer/coordinates";
import type { Project } from "@repo/geometry/project";

export type GuideField = "width" | "height";

export interface EditGuide {
  /** Segmentos, de dois em dois pontos: a ponta que fica parada. */
  readonly fixed: Float32Array;
  /** Segmentos da seta: a haste e duas asas. */
  readonly arrow: Float32Array;
}

/** A seta começa na borda que se move e aponta para fora do vão: dentro dele, pareceria parte da porta. */
const ARROW_MM = 600;
const WING_MM = 260;
/** Abertura das asas em relação à haste: cerca de 30 graus. */
const WING_ALONG = 0.87;
const WING_ACROSS = 0.5;

type Point = readonly [x: number, y: number, z: number];

export function editGuideOf(
  { walls, openings }: Pick<Project, "walls" | "openings">,
  openingId: string,
  field: GuideField,
  origin: SceneOrigin,
): EditGuide | null {
  const opening = openings.find(({ id }) => id === openingId);
  const wall = walls.find(({ id }) => id === opening?.wallId);
  if (!opening || !wall) return null;

  const [start, end] = [wall.start.value, wall.end.value];
  const length = Math.hypot(end.x - start.x, end.y - start.y);
  if (length === 0) return null;
  const along = {
    x: (end.x - start.x) / length,
    y: (end.y - start.y) / length,
  };
  const [offset, width, height, floor] = [
    opening.offset.value,
    opening.width.value,
    opening.height.value,
    opening.elevation.value,
  ];

  /** Um ponto da parede: `at` mm do começo, na elevação `z`. */
  const at = (distance: number, z: number): Point =>
    toScene(
      {
        x: start.x + along.x * distance,
        y: start.y + along.y * distance,
        z,
      },
      origin,
    );
  const segments = (...points: readonly Point[]) =>
    Float32Array.from(points.flat());

  if (field === "width") {
    const middle = floor + height / 2;
    const edge = offset + width;
    return {
      fixed: segments(at(offset, floor), at(offset, floor + height)),
      arrow: segments(
        at(edge, middle),
        at(edge + ARROW_MM, middle),
        ...wings(edge + ARROW_MM, middle, 1),
      ),
    };
  }

  const centre = offset + width / 2;
  const top = floor + height;
  return {
    fixed: segments(at(offset, floor), at(offset + width, floor)),
    arrow: segments(
      at(centre, top),
      at(centre, top + ARROW_MM),
      ...wings(centre, top + ARROW_MM, 0),
    ),
  };

  /**
   * As duas asas da ponta, no plano vertical da parede. `lengthwise` 1 é uma seta ao longo da parede, e 0 é uma seta
   * para cima.
   */
  function wings(distance: number, z: number, lengthwise: 0 | 1): Point[] {
    const tip = at(distance, z);
    const back = (sign: 1 | -1): Point => {
      const [back, aside] = [
        WING_MM * WING_ALONG,
        WING_MM * WING_ACROSS * sign,
      ];
      return lengthwise === 1
        ? at(distance - back, z + aside)
        : at(distance + aside, z - back);
    };
    return [tip, back(1), tip, back(-1)];
  }
}
