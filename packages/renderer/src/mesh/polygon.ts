import type { Point, Polygon } from "@repo/geometry/shapes";
import { ShapeUtils, Vector2 } from "three";
import { type SceneOrigin, toScene } from "../coordinates.ts";
import type { Triangle } from "./part-mesh.ts";

/** Diferença aceita entre a área triangulada e a do polígono, em mm² (R-05). */
const MAX_AREA_DIFFERENCE_MM2 = 1;

/**
 * Um vértice quase alinhado, como o de um contato no meio de uma face diagonal, gera um triângulo com área só de
 * arredondamento, sem normal definida. Ele é descartado. Com até 1.000 vértices por contorno, o total descartado
 * não passa da diferença aceita acima.
 */
const MIN_TRIANGLE_AREA_MM2 = 1e-3;

/**
 * Triângulos de um polígono simples, sempre no sentido anti-horário em planta. `null` quando a soma das áreas não
 * confere com a do contorno: a falha nunca vira um buraco em silêncio (R-05, EC-26). A conta só confere a
 * triangulação e não é medida da casa (FR-002). `polygonArea` não serve aqui: recusa pontos a menos de 1 mm, e o
 * corpo de uma parede válida pode ter um lado assim. Quando a análise informa a área, é com ela que se confere.
 */
export function triangulate(
  polygon: Polygon,
  { xMm, yMm }: SceneOrigin,
  expectedMm2?: number,
): (readonly [Point, Point, Point])[] | null {
  // Perto da origem, a conta do triangulador perde menos precisão.
  const contour = polygon.map(({ x, y }) => new Vector2(x - xMm, y - yMm));
  const contourMm2 = expectedMm2 ?? Math.abs(ShapeUtils.area(contour));
  let areaMm2 = 0;
  const triangles = ShapeUtils.triangulateShape(contour, []).flatMap(
    (indices) => {
      const [a, b, c] = indices.map((index) => polygon[index]);
      if (!a || !b || !c) return [];
      const signedMm2 =
        ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / 2;
      if (Math.abs(signedMm2) < MIN_TRIANGLE_AREA_MM2) return [];
      areaMm2 += Math.abs(signedMm2);
      return [signedMm2 > 0 ? ([a, b, c] as const) : ([a, c, b] as const)];
    },
  );
  return Math.abs(areaMm2 - contourMm2) <= MAX_AREA_DIFFERENCE_MM2
    ? triangles
    : null;
}

/** Leva triângulos em planta a uma elevação, virados para cima ou para baixo. */
export function horizontal(
  triangles: readonly (readonly [Point, Point, Point])[],
  elevationMm: number,
  facing: "up" | "down",
  origin: SceneOrigin,
): Triangle[] {
  const at = ({ x, y }: Point) => toScene({ x, y, z: elevationMm }, origin);
  return triangles.map(([a, b, c]) =>
    facing === "up" ? [at(a), at(b), at(c)] : [at(a), at(c), at(b)],
  );
}
