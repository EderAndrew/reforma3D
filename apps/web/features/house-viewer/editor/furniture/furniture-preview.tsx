import type { FurnitureType } from "@repo/furniture/catalog";
import { shapeOf, TONES, type Shape } from "@repo/furniture/shapes";

/**
 * A prévia de um tipo no catálogo (SPEC-005, FR-014, SEC-009, R-15): o desenho de frente da forma nas medidas padrão,
 * em SVG feito só de elementos React. Nada vem de fora da página, e por isso a CSP não muda.
 */
export interface PreviewRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly fill: string;
}

/**
 * Os retângulos da vista de frente, em mm, com `y` para baixo a partir do topo (a altura menos o `z`). As primitivas
 * de trás vêm primeiro, para as da frente ficarem por cima. Um prisma elíptico visto de frente também é um retângulo.
 */
export function frontRectsOf(
  shape: Shape,
  heightMm: number,
  mainColor: string,
): readonly PreviewRect[] {
  return shape
    .toSorted((a, b) => b.min[1] - a.min[1])
    .map(({ min, max, paint }) => ({
      x: min[0],
      y: heightMm - max[2],
      width: max[0] - min[0],
      height: max[2] - min[2],
      fill: paint.role === "main" ? mainColor : TONES[paint.tone],
    }));
}

export function FurniturePreview({ type }: { type: FurnitureType }) {
  const widthMm = type.width.defaultMm;
  const heightMm = type.height.defaultMm;
  const rects = frontRectsOf(
    shapeOf({
      type: type.id,
      widthMm,
      depthMm: type.depth.defaultMm,
      heightMm,
    }),
    heightMm,
    type.defaultColor,
  );
  return (
    <svg
      role="img"
      aria-label={`Desenho de ${type.name}`}
      viewBox={`${String(-widthMm / 2)} 0 ${String(widthMm)} ${String(heightMm)}`}
      className="h-14 w-20 shrink-0 rounded-md bg-muted p-1"
    >
      {rects.map((rect, index) => (
        <rect
          key={`${String(index)}:${String(rect.x)}:${String(rect.y)}:${String(rect.width)}:${String(rect.height)}:${rect.fill}`}
          {...rect}
          stroke="#00000040"
          strokeWidth={8}
        />
      ))}
    </svg>
  );
}
