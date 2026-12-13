import type { Point, Polygon } from "@repo/geometry/shapes";
import type { ScenePoint } from "../coordinates.ts";
import type { Triangle } from "./part-mesh.ts";

/**
 * Emendas entre superfícies (R-03). Um vértice no meio da borda de um triângulo vizinho abre, na precisão da GPU,
 * pontos claros de um pixel, vistos em GPU real na etapa 003.5. A forma não muda: a borda só é dividida ali.
 */

/** Distância até a borda e até as pontas dela, em metros: 1 µm. */
const ON_EDGE_M = 1e-6;

/** Os mesmos triângulos, divididos em cada ponto que cai no meio de uma borda. A ordem dos pontos não importa. */
export function splitAtPoints(
  triangles: readonly Triangle[],
  points: readonly ScenePoint[],
): Triangle[] {
  // Um ponto que já é vértice daqui não está no meio de nenhuma borda: os triângulos recebidos se encontram bem.
  const own = new Set(triangles.flat().map(keyOf));
  const inOrder = points
    .filter((point) => !own.has(keyOf(point)))
    .sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  const done: Triangle[] = [];
  const pending = triangles
    .toReversed()
    .map((triangle) => ({ triangle, next: 0 }));
  for (let item = pending.pop(); item !== undefined; item = pending.pop()) {
    const { triangle, next } = item;
    const split = firstSplit(triangle, inOrder, next);
    if (!split) {
      done.push(triangle);
      continue;
    }
    // Um ponto fora das bordas do triângulo também está fora das bordas das metades: a busca segue adiante.
    for (const half of split.halves)
      pending.push({ triangle: half, next: split.index + 1 });
  }
  return done;
}

/** Vértices alinhados que o triangulador descartou. Espera triângulos feitos com os pontos do polígono. */
export function skippedVertices(
  polygon: Polygon,
  triangles: readonly (readonly Point[])[],
): Point[] {
  const used = new Set(triangles.flat());
  return polygon.filter((point) => !used.has(point));
}

function firstSplit(
  [a, b, c]: Triangle,
  points: readonly ScenePoint[],
  from: number,
): {
  readonly halves: readonly [Triangle, Triangle];
  readonly index: number;
} | null {
  for (let index = from; index < points.length; index += 1) {
    const point = points[index];
    if (!point) continue;
    if (isInside(point, a, b))
      return {
        index,
        halves: [
          [a, point, c],
          [point, b, c],
        ],
      };
    if (isInside(point, b, c))
      return {
        index,
        halves: [
          [a, b, point],
          [a, point, c],
        ],
      };
    if (isInside(point, c, a))
      return {
        index,
        halves: [
          [a, b, point],
          [point, b, c],
        ],
      };
  }
  return null;
}

/** Se o ponto fica sobre o segmento, longe das duas pontas. */
function isInside(
  [px, py, pz]: ScenePoint,
  [ax, ay, az]: ScenePoint,
  [bx, by, bz]: ScenePoint,
): boolean {
  const [dx, dy, dz] = [bx - ax, by - ay, bz - az];
  const [vx, vy, vz] = [px - ax, py - ay, pz - az];
  // Quase todo ponto cai aqui: está longe da caixa do segmento.
  if (isOutside(px, ax, bx) || isOutside(py, ay, by) || isOutside(pz, az, bz))
    return false;
  const length = Math.hypot(dx, dy, dz);
  const along = (vx * dx + vy * dy + vz * dz) / length;
  if (along <= ON_EDGE_M || along >= length - ON_EDGE_M) return false;
  const ratio = along / length;
  return (
    Math.hypot(vx - dx * ratio, vy - dy * ratio, vz - dz * ratio) <= ON_EDGE_M
  );
}

const isOutside = (value: number, a: number, b: number): boolean =>
  value < Math.min(a, b) - ON_EDGE_M || value > Math.max(a, b) + ON_EDGE_M;

const keyOf = (point: ScenePoint): string => point.join(":");
