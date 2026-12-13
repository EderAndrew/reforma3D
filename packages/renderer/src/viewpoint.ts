import { innermostPoint } from "@repo/geometry/primitives";
import type { Point, Polygon } from "@repo/geometry/shapes";
import { type SceneOrigin, type ScenePoint, toScene } from "./coordinates.ts";
import { EYE_HEIGHT_MM, MIN_VIEWPOINT_CLEARANCE_MM } from "./limits.ts";

/**
 * De onde a visão interna olha cada ambiente (FR-113, FR-119, R-06). A falta de ponto é uma restrição de câmera, e não
 * um erro do projeto nem uma medida de circulação.
 */
export type Viewpoint =
  | {
      readonly available: true;
      /** Na altura dos olhos. */
      readonly position: ScenePoint;
      /** Para onde olha ao abrir: horizontal, de comprimento 1. */
      readonly direction: ScenePoint;
    }
  | { readonly available: false; readonly reason: "too-narrow" };

/** Distâncias que diferem menos que isto, em mm, são um empate: quase todo ambiente tem dois cantos iguais. */
const TIE_MM = 1;

/**
 * O ponto mais distante das bordas do ambiente, olhando para o vértice mais distante. Só depende da forma, e não da
 * ordem dos vértices: num empate, vale o menor vértice em (x, y). Nunca usa um ponto aproximado.
 */
export function viewpointOf(
  { polygon }: { readonly polygon: Polygon },
  origin: SceneOrigin,
): Viewpoint {
  const innermost = innermostPoint(polygon);
  if (!innermost.ok || innermost.value.clearanceMm < MIN_VIEWPOINT_CLEARANCE_MM)
    return { available: false, reason: "too-narrow" };

  const { point } = innermost.value;
  const { x, y } = farthestVertex(point, polygon);
  const distance = distanceBetween(point, { x, y });
  return {
    available: true,
    position: toScene({ ...point, z: EYE_HEIGHT_MM }, origin),
    // O Y da planta é −Z na cena.
    direction: [(x - point.x) / distance, 0, (point.y - y) / distance],
  };
}

function farthestVertex(from: Point, polygon: Polygon): Point {
  const farthest = Math.max(
    ...polygon.map((vertex) => distanceBetween(from, vertex)),
  );
  return polygon
    .filter((vertex) => farthest - distanceBetween(from, vertex) <= TIE_MM)
    .reduce((first, vertex) =>
      (vertex.x - first.x || vertex.y - first.y) < 0 ? vertex : first,
    );
}

const distanceBetween = (a: Point, b: Point): number =>
  Math.hypot(a.x - b.x, a.y - b.y);
