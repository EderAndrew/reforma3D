import type { ScenePoint } from "../src/coordinates.ts";
import type { MeshPart, PartMesh } from "../src/mesh/part-mesh.ts";

/**
 * Provas da malha sem GPU (R-13, FR-173). Só para testes. Medidas em metros, como na cena. Uma caixa envolvente
 * correta não basta: estas funções olham volume, área por superfície, sobreposição, cantos e vãos.
 */

type Vector = readonly [number, number, number];
export type MeshTriangle = readonly [Vector, Vector, Vector];

/** Teto do NFR-001 para cantos: 0,1 mm, em metros. */
export const CORNER_TOLERANCE_M = 1e-4;

const sub = (a: Vector, b: Vector): Vector => [
  a[0] - b[0],
  a[1] - b[1],
  a[2] - b[2],
];
const cross = (a: Vector, b: Vector): Vector => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a: Vector, b: Vector): number =>
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const length = (a: Vector): number => Math.hypot(a[0], a[1], a[2]);

/** Triângulos da malha inteira ou só das partes escolhidas. */
export function trianglesOf(
  mesh: PartMesh,
  select: (part: MeshPart) => boolean = () => true,
): MeshTriangle[] {
  const vertex = (index: number): Vector => [
    mesh.positions[index * 3] ?? Number.NaN,
    mesh.positions[index * 3 + 1] ?? Number.NaN,
    mesh.positions[index * 3 + 2] ?? Number.NaN,
  ];
  return mesh.parts.filter(select).flatMap(({ start, count }) =>
    Array.from({ length: count / 3 }, (_, index): MeshTriangle => {
      const first = start + index * 3;
      return [vertex(first), vertex(first + 1), vertex(first + 2)];
    }),
  );
}

/** Vetor área (normal × área) de um triângulo, com o sentido da ordem dos vértices. */
const areaVector = ([a, b, c]: MeshTriangle): Vector => {
  const [x, y, z] = cross(sub(b, a), sub(c, a));
  return [x / 2, y / 2, z / 2];
};

export const triangleArea = (triangle: MeshTriangle): number =>
  length(areaVector(triangle));

/** Soma das áreas, em m². */
export const areaOf = (triangles: readonly MeshTriangle[]): number =>
  triangles.reduce((sum, triangle) => sum + triangleArea(triangle), 0);

/**
 * Módulo da soma dos vetores área, em m². Numa superfície fechada é zero, mesmo com faces divididas em faixas e
 * vértices em T. Uma face faltando, invertida ou repetida deixa sobra.
 */
export function openingResidual(triangles: readonly MeshTriangle[]): number {
  const sum = triangles.reduce<Vector>(
    (total, triangle) => {
      const [x, y, z] = areaVector(triangle);
      return [total[0] + x, total[1] + y, total[2] + z];
    },
    [0, 0, 0],
  );
  return length(sum);
}

/** Volume fechado, em m³, pelo teorema da divergência. Só tem sentido com `openingResidual` perto de zero. */
export const enclosedVolume = (triangles: readonly MeshTriangle[]): number =>
  triangles.reduce((sum, [a, b, c]) => sum + dot(a, cross(b, c)) / 6, 0);

/** Pares de triângulos no mesmo plano cujos interiores se sobrepõem em mais de `minAreaM2`. */
export function coplanarOverlaps(
  triangles: readonly MeshTriangle[],
  { planeToleranceM = 1e-6, minAreaM2 = 1e-8 } = {},
): (readonly [number, number])[] {
  const planes = triangles.map((triangle) => {
    const normal = areaVector(triangle);
    const size = length(normal);
    const unit: Vector = [normal[0] / size, normal[1] / size, normal[2] / size];
    return { unit, offset: dot(unit, triangle[0]) };
  });
  const overlaps: (readonly [number, number])[] = [];
  triangles.forEach((first, i) => {
    const plane = planes[i];
    if (plane === undefined) return;
    for (let j = i + 1; j < triangles.length; j += 1) {
      const second = triangles[j];
      const other = planes[j];
      if (second === undefined || other === undefined) continue;
      const alignment = dot(plane.unit, other.unit);
      if (Math.abs(Math.abs(alignment) - 1) > 1e-9) continue;
      const offset = alignment > 0 ? other.offset : -other.offset;
      if (Math.abs(offset - plane.offset) > planeToleranceM) continue;
      const area = intersectionArea(first, second, plane.unit);
      if (area > minAreaM2) overlaps.push([i, j]);
    }
  });
  return overlaps;
}

/**
 * Vértices no meio da borda de outro triângulo, a até `toleranceM`. Onde duas superfícies se encontram, cada um deles
 * pode abrir um ponto claro de um pixel na GPU (R-03).
 */
export function looseVertices(
  triangles: readonly MeshTriangle[],
  toleranceM = 1e-5,
): Vector[] {
  const vertices = [
    ...new Map(triangles.flat().map((point) => [point.join(), point])).values(),
  ];
  return vertices.filter((vertex) =>
    triangles.some((triangle) =>
      triangle.some((start, index) => {
        const edge = sub(triangle[(index + 1) % 3] ?? start, start);
        const size = length(edge);
        const offset = sub(vertex, start);
        const along = dot(offset, edge) / size;
        return (
          along > 10 * toleranceM &&
          along < size - 10 * toleranceM &&
          length(cross(offset, edge)) / size < toleranceM
        );
      }),
    ),
  );
}

/** Cantos esperados que não aparecem entre os vértices, a até `toleranceM`. */
export function missingCorners(
  triangles: readonly MeshTriangle[],
  expected: readonly ScenePoint[],
  toleranceM = CORNER_TOLERANCE_M,
): ScenePoint[] {
  const vertices = triangles.flat();
  return expected.filter(
    (corner) =>
      !vertices.some((vertex) => length(sub(vertex, corner)) <= toleranceM),
  );
}

/**
 * Distâncias, em ordem, em que o raio atravessa alguma superfície (Möller–Trumbore, sem contar o lado). Um raio
 * sobre a aresta comum a dois triângulos bate nos dois na mesma distância: conta uma vez. Superfícies repetidas
 * no mesmo lugar são acusadas por `coplanarOverlaps`.
 */
export function rayHits(
  triangles: readonly MeshTriangle[],
  origin: Vector,
  direction: Vector,
): number[] {
  const hits: number[] = [];
  for (const [a, b, c] of triangles) {
    const edge1 = sub(b, a);
    const edge2 = sub(c, a);
    const p = cross(direction, edge2);
    const determinant = dot(edge1, p);
    if (Math.abs(determinant) < 1e-12) continue;
    const toOrigin = sub(origin, a);
    const u = dot(toOrigin, p) / determinant;
    if (u < 0 || u > 1) continue;
    const q = cross(toOrigin, edge1);
    const v = dot(direction, q) / determinant;
    if (v < 0 || u + v > 1) continue;
    const distance = dot(edge2, q) / determinant;
    if (distance > 0) hits.push(distance);
  }
  return hits
    .sort((x, y) => x - y)
    .filter(
      (hit, index, all) => index === 0 || hit - (all[index - 1] ?? 0) > 1e-9,
    );
}

/** Área comum de dois triângulos no mesmo plano, recortando um pelo outro em 2D. */
function intersectionArea(
  first: MeshTriangle,
  second: MeshTriangle,
  normal: Vector,
): number {
  const axisU = normalize(sub(first[1], first[0]));
  const axisV = cross(normal, axisU);
  const flat = (triangle: MeshTriangle) =>
    counterclockwise(
      triangle.map((point) => [dot(point, axisU), dot(point, axisV)] as const),
    );
  return polygonArea(clip(flat(first), flat(second)));
}

type Flat = readonly (readonly [number, number])[];

const normalize = (a: Vector): Vector => {
  const size = length(a);
  return [a[0] / size, a[1] / size, a[2] / size];
};

const signedArea = (polygon: Flat): number =>
  polygon.reduce((sum, [x1, y1], index) => {
    const [x2, y2] = polygon[(index + 1) % polygon.length] ?? [x1, y1];
    return sum + (x1 * y2 - x2 * y1) / 2;
  }, 0);

const polygonArea = (polygon: Flat): number => Math.abs(signedArea(polygon));

const counterclockwise = (polygon: Flat): Flat =>
  signedArea(polygon) < 0 ? [...polygon].reverse() : polygon;

/** Sutherland–Hodgman: `subject` recortado pelo convexo anti-horário `clipper`. */
function clip(subject: Flat, clipper: Flat): Flat {
  let output = subject;
  clipper.forEach((edgeStart, index) => {
    const edgeEnd = clipper[(index + 1) % clipper.length] ?? edgeStart;
    const side = ([x, y]: readonly [number, number]) =>
      (edgeEnd[0] - edgeStart[0]) * (y - edgeStart[1]) -
      (edgeEnd[1] - edgeStart[1]) * (x - edgeStart[0]);
    const input = output;
    output = [];
    input.forEach((current, i) => {
      const previous = input[(i + input.length - 1) % input.length] ?? current;
      const [sc, sp] = [side(current), side(previous)];
      if (sc >= 0) {
        if (sp < 0) output = [...output, crossing(previous, current, sp, sc)];
        output = [...output, current];
      } else if (sp >= 0) {
        output = [...output, crossing(previous, current, sp, sc)];
      }
    });
  });
  return output;
}

const crossing = (
  from: readonly [number, number],
  to: readonly [number, number],
  fromSide: number,
  toSide: number,
): readonly [number, number] => {
  const t = fromSide / (fromSide - toSide);
  return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
};
