import { createIssue, type Issue } from "../issues.ts";
import {
  COINCIDENCE_TOLERANCE_MM,
  MAX_COORDINATE_MM,
  MAX_POLYGON_VERTICES,
} from "../limits.ts";
import {
  areCoincident,
  distanceBetween,
  farthestPair,
  isSelfIntersecting,
  projectOnLine,
} from "./planar.ts";
import type { Point, Polygon, Segment } from "./shapes.ts";

/** Verificações comuns às primitivas e às relações. Uso interno. */

/** Coordenadas finitas e dentro do limite. `field` é o nome do argumento, como `a.start`. */
export function checkPoint(
  point: Point,
  field: string,
  maximumMm = MAX_COORDINATE_MM,
): Issue[] {
  return (["x", "y"] as const).flatMap((axis) => {
    const value = point[axis];
    const target = { entity: "primitive", field: `${field}.${axis}` } as const;
    if (!Number.isFinite(value))
      return [createIssue({ ...target, code: "number.not_finite" })];
    if (Math.abs(value) > maximumMm)
      return [
        createIssue({
          ...target,
          code: "limit.exceeded",
          details: { valueMm: value, maximumMm },
        }),
      ];
    return [];
  });
}

/** Um segmento de até 1 mm liga pontos coincidentes e não tem direção (EC-04, EC-05). */
export function checkSegment(segment: Segment, field: string): Issue[] {
  const issues = [
    ...checkPoint(segment.start, `${field}.start`),
    ...checkPoint(segment.end, `${field}.end`),
  ];
  if (issues.length > 0) return issues;
  if (!areCoincident(segment.start, segment.end)) return [];
  return [
    createIssue({
      code: "segment.zero_length",
      entity: "primitive",
      field,
      details: {
        lengthMm: distanceBetween(segment.start, segment.end),
        minimumMm: COINCIDENCE_TOLERANCE_MM,
      },
    }),
  ];
}

/** Devolve só o primeiro problema de forma, porque os seguintes seriam consequência dele. */
export function checkPolygon(polygon: Polygon, field: string): Issue[] {
  const target = { entity: "primitive", field } as const;
  const count = polygon.length;
  if (count > MAX_POLYGON_VERTICES)
    return [
      createIssue({
        ...target,
        code: "limit.exceeded",
        details: { count, maximum: MAX_POLYGON_VERTICES },
      }),
    ];

  const issues = polygon.flatMap((point, index) =>
    checkPoint(point, `${field}[${String(index)}]`),
  );
  if (issues.length > 0) return issues;

  if (count < 3)
    return [
      createIssue({
        ...target,
        code: "polygon.too_few_points",
        details: { count, minimum: 3 },
      }),
    ];
  if (hasRepeatedPoints(polygon))
    return [createIssue({ ...target, code: "polygon.repeated_points" })];
  if (isFlat(polygon))
    return [createIssue({ ...target, code: "polygon.zero_area" })];
  if (isSelfIntersecting(polygon))
    return [createIssue({ ...target, code: "polygon.self_intersecting" })];
  return [];
}

const hasRepeatedPoints = (polygon: Polygon): boolean =>
  polygon.some((point, index) =>
    polygon.slice(index + 1).some((other) => areCoincident(point, other)),
  );

/** Todos os vértices cabem em uma reta. Uma gravata tem soma de áreas zero, mas não é plana. */
function isFlat(polygon: Polygon): boolean {
  const widest = farthestPair(polygon);
  return polygon.every(
    (point) =>
      projectOnLine(point, widest).distanceMm <= COINCIDENCE_TOLERANCE_MM,
  );
}
