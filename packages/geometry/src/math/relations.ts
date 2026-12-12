import { failure, type Result } from "../issues.ts";
import { checkPoint, checkPolygon, checkSegment } from "./checks.ts";
import { locatePoint, relateSegments } from "./planar.ts";
import type {
  Point,
  PointLocation,
  Polygon,
  Segment,
  SegmentRelation,
} from "./shapes.ts";

/** Relações classificadas, em vez de um simples sim ou não (FR-032, FR-033). */

/**
 * Uma entre sete relações. O resultado é idêntico em qualquer ordem e sentido dos segmentos.
 * Um contato a até 1 mm de uma ponta é toque, e não cruzamento (EC-08).
 */
export function classifySegments(
  a: Segment,
  b: Segment,
): Result<SegmentRelation> {
  const issues = [...checkSegment(a, "a"), ...checkSegment(b, "b")];
  if (issues.length > 0) return failure(issues);
  return { ok: true, value: relateSegments(a, b) };
}

/** A até 1 mm de um lado, o ponto está no limite. */
export function classifyPointInPolygon(
  point: Point,
  points: Polygon,
): Result<PointLocation> {
  const issues = [
    ...checkPoint(point, "point"),
    ...checkPolygon(points, "points"),
  ];
  if (issues.length > 0) return failure(issues);
  return { ok: true, value: locatePoint(point, points) };
}
