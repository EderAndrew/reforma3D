import { createIssue, failure, type Result } from "../issues.ts";
import { COMPUTATION_EPSILON_MM, MAX_COORDINATE_MM } from "../limits.ts";
import { checkPoint, checkPolygon, checkSegment } from "./checks.ts";
import {
  areSegmentsCollinear,
  cross,
  distanceBetween,
  dot,
  edgesOf,
  isPointOnSegment,
  lengthOf,
  projectOnLine,
  signedArea,
  subtract,
} from "./planar.ts";
import type {
  Bounds,
  Orientation,
  Point,
  Polygon,
  Segment,
  Vector,
} from "./shapes.ts";

/**
 * Operações com pontos, vetores, segmentos e polígonos. Comprimentos em mm, áreas em mm² e ângulos em
 * radianos. Toda entrada é conferida: sem resultado definido, a função devolve erros, e nunca `NaN` (FR-034).
 */

/** Distância entre dois pontos. É também o comprimento do segmento que os liga. */
export function distance(a: Point, b: Point): Result<number> {
  const issues = [...checkPoint(a, "a"), ...checkPoint(b, "b")];
  if (issues.length > 0) return failure(issues);
  return { ok: true, value: distanceBetween(a, b) };
}

export function midpoint(a: Point, b: Point): Result<Point> {
  const issues = [...checkPoint(a, "a"), ...checkPoint(b, "b")];
  if (issues.length > 0) return failure(issues);
  return { ok: true, value: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
}

/** Mesma direção, com tamanho 1. */
export function normalize(vector: Vector): Result<Vector> {
  // A diferença entre dois pontos aceitos tem até o dobro do limite de uma coordenada.
  const issues = checkPoint(vector, "vector", 2 * MAX_COORDINATE_MM);
  if (issues.length > 0) return failure(issues);
  const length = lengthOf(vector);
  if (length <= COMPUTATION_EPSILON_MM)
    return failure([
      createIssue({
        code: "segment.zero_length",
        entity: "primitive",
        field: "vector",
      }),
    ]);
  return { ok: true, value: { x: vector.x / length, y: vector.y / length } };
}

/** Vetor de tamanho 1, do início para o fim do segmento. */
export function direction(segment: Segment): Result<Vector> {
  const issues = checkSegment(segment, "segment");
  if (issues.length > 0) return failure(issues);
  return normalize(subtract(segment.end, segment.start));
}

/** Giro de `a` até `b`, em (−π, π]. Positivo no sentido anti-horário. */
export function angleBetween(a: Segment, b: Segment): Result<number> {
  const issues = [...checkSegment(a, "a"), ...checkSegment(b, "b")];
  if (issues.length > 0) return failure(issues);
  const u = subtract(a.end, a.start);
  const v = subtract(b.end, b.start);
  // Somar zero troca −0 por 0, para sentidos opostos darem π, e não −π.
  return { ok: true, value: Math.atan2(cross(u, v) + 0, dot(u, v)) };
}

export interface Projection {
  /** Ponto mais próximo na **reta** do segmento. */
  readonly point: Point;
  /** Distância do início até `point`. Negativa antes do início. */
  readonly offsetMm: number;
  /** Distância do ponto original até a reta. */
  readonly distanceMm: number;
  /** `point` está no segmento, com tolerância de 1 mm nas pontas. */
  readonly isOnSegment: boolean;
}

export function projectPointOnSegment(
  point: Point,
  segment: Segment,
): Result<Projection> {
  const issues = [
    ...checkPoint(point, "point"),
    ...checkSegment(segment, "segment"),
  ];
  if (issues.length > 0) return failure(issues);
  const projection = projectOnLine(point, segment);
  return {
    ok: true,
    value: {
      ...projection,
      isOnSegment: isPointOnSegment(projection.point, segment),
    },
  };
}

/** As quatro pontas estão na mesma reta, com 0,001 rad e 1 mm de tolerância. */
export function areCollinear(a: Segment, b: Segment): Result<boolean> {
  const issues = [...checkSegment(a, "a"), ...checkSegment(b, "b")];
  if (issues.length > 0) return failure(issues);
  return { ok: true, value: areSegmentsCollinear(a, b) };
}

/** Confere se o polígono é simples e devolve os mesmos pontos, sem corrigir nada. O(n²). */
export function validatePolygon(points: Polygon): Result<Polygon> {
  const issues = checkPolygon(points, "points");
  return issues.length > 0 ? failure(issues) : { ok: true, value: points };
}

/** Área em mm², sempre positiva. */
export function polygonArea(points: Polygon): Result<number> {
  const polygon = validatePolygon(points);
  if (!polygon.ok) return polygon;
  return { ok: true, value: Math.abs(signedArea(polygon.value)) };
}

export function polygonPerimeter(points: Polygon): Result<number> {
  const polygon = validatePolygon(points);
  if (!polygon.ok) return polygon;
  return {
    ok: true,
    value: edgesOf(polygon.value).reduce(
      (sum, { start, end }) => sum + distanceBetween(start, end),
      0,
    ),
  };
}

export function polygonOrientation(points: Polygon): Result<Orientation> {
  const polygon = validatePolygon(points);
  if (!polygon.ok) return polygon;
  return {
    ok: true,
    value: signedArea(polygon.value) > 0 ? "counterclockwise" : "clockwise",
  };
}

/** Retângulo que envolve todos os pontos. `null` sem pontos. */
export function boundsOf(points: readonly Point[]): Result<Bounds | null> {
  const issues = points.flatMap((point, index) =>
    checkPoint(point, `points[${String(index)}]`),
  );
  if (issues.length > 0) return failure(issues);
  const [first, ...rest] = points;
  if (!first) return { ok: true, value: null };
  return {
    ok: true,
    value: rest.reduce<Bounds>(
      ({ min, max }, { x, y }) => ({
        min: { x: Math.min(min.x, x), y: Math.min(min.y, y) },
        max: { x: Math.max(max.x, x), y: Math.max(max.y, y) },
      }),
      { min: first, max: first },
    ),
  };
}
