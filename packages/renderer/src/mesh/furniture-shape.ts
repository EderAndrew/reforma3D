import type { Paint, Primitive, Shape } from "@repo/furniture/shapes";

/**
 * Primitivas de uma forma → triângulos sem índice, em metros e nos eixos da cena (contracts/renderer-furniture.md).
 * Uso interno: o teto entra como parâmetro para o teste chegar a `too-complex` sem um tipo real que passe dele.
 */

type Vec3 = readonly [number, number, number];

/** Lados do prisma que aproxima o cilindro elíptico (research.md, R-07). */
const SIDES = 16;

const TRIANGLES: Readonly<Record<Primitive["kind"], number>> = {
  box: 12,
  ellipticCylinder: 4 * SIDES - 4,
};

export interface FurniturePart {
  readonly role: "object";
  readonly origin: { readonly objectId: string; readonly paint: Paint };
  /** Trecho de vértices contíguos: de `start` a `start + count − 1`. */
  readonly start: number;
  readonly count: number;
}

export interface FurnitureMesh {
  /** Metros, espaço local do objeto, eixos da cena. */
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly parts: readonly FurniturePart[];
}

export type FurnitureMeshResult =
  | { readonly ok: true; readonly mesh: FurnitureMesh }
  | { readonly ok: false; readonly reason: "too-complex" };

/** Só lê o tipo de cada primitiva. */
export const countShapeTriangles = (shape: Shape): number =>
  shape.reduce((sum, { kind }) => sum + TRIANGLES[kind], 0);

/** `(x, y, z)` local em mm → cena em metros: a mesma troca de eixos de `toScene`. */
const toLocalScene = ([x, y, z]: Vec3): Vec3 => [
  x / 1000 + 0,
  z / 1000 + 0,
  -y / 1000 + 0,
];

type Triangle = readonly [Vec3, Vec3, Vec3];

/** As seis faces, cada uma com a ordem anti-horária vista de fora. */
function boxTriangles({ min, max }: Primitive): Triangle[] {
  const triangles: Triangle[] = [];
  for (const axis of [0, 1, 2] as const) {
    const [b, c] = [(axis + 1) % 3, (axis + 2) % 3];
    for (const outward of [false, true]) {
      const at = (bHigh: boolean, cHigh: boolean): Vec3 => {
        const point = [0, 0, 0];
        point[axis] = outward ? max[axis] : min[axis];
        point[b] = bHigh ? (max[b] ?? 0) : (min[b] ?? 0);
        point[c] = cHigh ? (max[c] ?? 0) : (min[c] ?? 0);
        return point as unknown as Vec3;
      };
      // `b × c` aponta para +axis: nessa ordem a face olha para fora no lado `max`.
      const quad = [
        at(false, false),
        at(true, false),
        at(true, true),
        at(false, true),
      ];
      const [p0, p1, p2, p3] = outward ? quad : quad.toReversed();
      if (!p0 || !p1 || !p2 || !p3) continue;
      triangles.push([p0, p1, p2], [p0, p2, p3]);
    }
  }
  return triangles;
}

/** Prisma de 16 lados inscrito na caixa, eixo vertical, tocando as quatro faces da caixa. */
function cylinderTriangles({ min, max }: Primitive): Triangle[] {
  const [cx, cy] = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2];
  const [rx, ry] = [(max[0] - min[0]) / 2, (max[1] - min[1]) / 2];
  const ring = Array.from({ length: SIDES }, (_, k) => {
    const angle = (2 * Math.PI * k) / SIDES;
    // Exatos nos quatro pontos em que o prisma toca a caixa.
    const cos =
      k === 0
        ? 1
        : k === SIDES / 2
          ? -1
          : k * 4 === SIDES || k * 4 === SIDES * 3
            ? 0
            : Math.cos(angle);
    const sin =
      k * 4 === SIDES
        ? 1
        : k * 4 === SIDES * 3
          ? -1
          : k === 0 || k === SIDES / 2
            ? 0
            : Math.sin(angle);
    return [cx + rx * cos, cy + ry * sin] as const;
  });
  const bottom = ring.map(([x, y]): Vec3 => [x, y, min[2]]);
  const top = ring.map(([x, y]): Vec3 => [x, y, max[2]]);
  const triangles: Triangle[] = [];
  for (let k = 0; k < SIDES; k += 1) {
    const next = (k + 1) % SIDES;
    const [b0, b1, t0, t1] = [bottom[k], bottom[next], top[k], top[next]];
    if (!b0 || !b1 || !t0 || !t1) continue;
    triangles.push([b0, b1, t1], [b0, t1, t0]);
  }
  const [b0, t0] = [bottom[0], top[0]];
  for (let k = 1; k < SIDES - 1; k += 1) {
    const [bk, bn, tk, tn] = [bottom[k], bottom[k + 1], top[k], top[k + 1]];
    if (!b0 || !t0 || !bk || !bn || !tk || !tn) continue;
    triangles.push([t0, tk, tn], [b0, bn, bk]);
  }
  return triangles;
}

function unitNormal([a, b, c]: Triangle): Vec3 {
  const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n: Vec3 = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  const length = Math.hypot(...n);
  return [n[0] / length + 0, n[1] / length + 0, n[2] / length + 0];
}

export function buildShapeMesh(
  shape: Shape,
  objectId: string,
  maxTriangles: number,
): FurnitureMeshResult {
  const count = countShapeTriangles(shape);
  if (count > maxTriangles) return { ok: false, reason: "too-complex" };
  const positions = new Float32Array(count * 9);
  const normals = new Float32Array(count * 9);
  const parts: FurniturePart[] = [];
  let vertex = 0;
  for (const primitive of shape) {
    const start = vertex;
    const local =
      primitive.kind === "box"
        ? boxTriangles(primitive)
        : cylinderTriangles(primitive);
    for (const triangle of local) {
      const scene = triangle.map(toLocalScene) as unknown as Triangle;
      const normal = unitNormal(scene);
      for (const point of scene) {
        positions.set(point, vertex * 3);
        normals.set(normal, vertex * 3);
        vertex += 1;
      }
    }
    parts.push({
      role: "object",
      origin: { objectId, paint: primitive.paint },
      start,
      count: vertex - start,
    });
  }
  return { ok: true, mesh: { positions, normals, parts } };
}
