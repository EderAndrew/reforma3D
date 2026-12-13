import type { Analysis } from "@repo/geometry/analysis";
import type { Wall } from "@repo/geometry/project";
import { type SceneOrigin, type ScenePoint, toScene } from "../coordinates.ts";

type Surface = Analysis["surfaces"][number];

/** Lado de fora de uma parede externa, na cena e no plano do piso. */
export interface Outward {
  /** Meio da face externa. */
  readonly point: ScenePoint;
  /** Vetor unitário, perpendicular à face. */
  readonly direction: ScenePoint;
}

/**
 * Para onde a parede dá, se ela for externa: um lado só voltado para o exterior, e o outro sem nenhum trecho exterior
 * (P-13, R-06). `null` nas demais, como a que separa dois ambientes, a que é externa só em parte (EC-49) e a isolada
 * (EC-50). Quem diz o que é exterior é a análise.
 */
export function outwardOf(
  { start, end }: Wall,
  surfaces: readonly Surface[],
  origin: SceneOrigin,
): Outward | null {
  const left = surfaces.filter(({ side }) => side === "left");
  const right = surfaces.filter(({ side }) => side === "right");
  const isOutside = ({ space }: Surface) => space.kind === "exterior";
  const faces = [left, right].find((side) => side.every(isOutside));
  const others = faces === left ? right : left;
  if (!faces?.length || others.length === 0 || others.some(isOutside))
    return null;

  const dx = end.value.x - start.value.x;
  const dy = end.value.y - start.value.y;
  const length = Math.hypot(dx, dy);
  // A esquerda de quem percorre a parede, ou a direita. Na cena, o Y da planta é −Z.
  const turn = faces === left ? 1 : -1;
  const points = faces
    .flatMap((face) => [face.start, face.end])
    .sort((a, b) => (a.x - b.x) * dx + (a.y - b.y) * dy);
  const [first, last] = [points[0], points.at(-1)];
  if (!first || !last) return null;
  return {
    point: toScene(
      { x: (first.x + last.x) / 2, y: (first.y + last.y) / 2, z: 0 },
      origin,
    ),
    direction: [(-turn * dy) / length, 0, (-turn * dx) / length],
  };
}
