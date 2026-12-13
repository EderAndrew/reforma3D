import {
  COINCIDENCE_TOLERANCE_MM,
  COMPUTATION_EPSILON_MM,
  MIN_SHARED_STRETCH_MM,
  PARALLEL_TOLERANCE_RAD,
} from "../limits.ts";
import type {
  Point,
  PointLocation,
  Polygon,
  Segment,
  SegmentRelation,
  Vector,
} from "./shapes.ts";

/**
 * Fórmulas internas, **sem validação**: quem chama garante coordenadas finitas e segmentos não nulos.
 * A interface pública fica em `primitives.ts` e `relations.ts`.
 */

/** A folga de cálculo evita que o erro binário mude a resposta exatamente em 1 mm (EC-09). */
const COINCIDENT_MM = COINCIDENCE_TOLERANCE_MM + COMPUTATION_EPSILON_MM;

export const subtract = (a: Point, b: Point): Vector => ({
  x: a.x - b.x,
  y: a.y - b.y,
});

export const dot = (a: Vector, b: Vector): number => a.x * b.x + a.y * b.y;

/** Positivo quando `b` está no sentido anti-horário em relação a `a`. */
export const cross = (a: Vector, b: Vector): number => a.x * b.y - a.y * b.x;

export const lengthOf = (vector: Vector): number =>
  Math.hypot(vector.x, vector.y);

export const distanceBetween = (a: Point, b: Point): number =>
  lengthOf(subtract(a, b));

export const areCoincident = (a: Point, b: Point): boolean =>
  distanceBetween(a, b) <= COINCIDENT_MM;

/** Ponto a `offsetMm` do início, ao longo da reta do segmento. */
function pointAt({ start, end }: Segment, offsetMm: number): Point {
  const ratio = offsetMm / distanceBetween(start, end);
  return {
    x: start.x + (end.x - start.x) * ratio,
    y: start.y + (end.y - start.y) * ratio,
  };
}

/** Projeção na reta do segmento, que pode cair fora dele. */
export function projectOnLine(
  point: Point,
  segment: Segment,
): { point: Point; offsetMm: number; distanceMm: number } {
  const along = subtract(segment.end, segment.start);
  const offsetMm = dot(subtract(point, segment.start), along) / lengthOf(along);
  const projected = pointAt(segment, offsetMm);
  return {
    point: projected,
    offsetMm,
    distanceMm: distanceBetween(point, projected),
  };
}

/** Inclui as pontas, com a tolerância de coincidência. */
export function isPointOnSegment(point: Point, segment: Segment): boolean {
  if (areCoincident(point, segment.start)) return true;
  if (areCoincident(point, segment.end)) return true;
  const { offsetMm, distanceMm } = projectOnLine(point, segment);
  return (
    distanceMm <= COINCIDENT_MM &&
    offsetMm >= 0 &&
    offsetMm <= distanceBetween(segment.start, segment.end)
  );
}

/** Até o ponto mais próximo do segmento. */
export function distanceToSegment(point: Point, segment: Segment): number {
  const { offsetMm, distanceMm } = projectOnLine(point, segment);
  if (offsetMm <= 0) return distanceBetween(point, segment.start);
  return offsetMm >= distanceBetween(segment.start, segment.end)
    ? distanceBetween(point, segment.end)
    : distanceMm;
}

export function areParallel(a: Segment, b: Segment): boolean {
  const u = subtract(a.end, a.start);
  const v = subtract(b.end, b.start);
  return (
    Math.atan2(Math.abs(cross(u, v)), Math.abs(dot(u, v))) <=
    PARALLEL_TOLERANCE_RAD
  );
}

/** Confere as quatro pontas, para a resposta não depender da ordem (EC-06). */
export function areSegmentsCollinear(a: Segment, b: Segment): boolean {
  const isOnLine = (point: Point, segment: Segment) =>
    projectOnLine(point, segment).distanceMm <= COINCIDENT_MM;
  return (
    areParallel(a, b) &&
    isOnLine(a.start, b) &&
    isOnLine(a.end, b) &&
    isOnLine(b.start, a) &&
    isOnLine(b.end, a)
  );
}

/** Ordem em (x, y): dá um ponto representante que não depende da entrada. */
const comparePoints = (a: Point, b: Point): number => a.x - b.x || a.y - b.y;

function inCanonicalOrder(a: Segment, b: Segment): [Segment, Segment] {
  const forward = ({ start, end }: Segment): Segment =>
    comparePoints(start, end) <= 0
      ? { start, end }
      : { start: end, end: start };
  const first = forward(a);
  const second = forward(b);
  const order =
    comparePoints(first.start, second.start) ||
    comparePoints(first.end, second.end);
  return order <= 0 ? [first, second] : [second, first];
}

export function relateSegments(one: Segment, other: Segment): SegmentRelation {
  // Com a entrada em ordem fixa, até o último bit do resultado é igual em qualquer ordem.
  const [a, b] = inCanonicalOrder(one, other);

  if (
    (areCoincident(a.start, b.start) && areCoincident(a.end, b.end)) ||
    (areCoincident(a.start, b.end) && areCoincident(a.end, b.start))
  )
    return { kind: "coincident" };

  const contacts = [
    ...[a.start, a.end].filter((point) => isPointOnSegment(point, b)),
    ...[b.start, b.end].filter((point) => isPointOnSegment(point, a)),
  ].sort(comparePoints);
  const [contact] = contacts;

  if (contact) {
    const stretch = farthestPair(contacts);
    // Num canto, pontas que passam 1 mm também geram um trecho comum, mas curto.
    if (
      stretch.lengthMm > COINCIDENT_MM &&
      (areParallel(a, b) || stretch.lengthMm >= MIN_SHARED_STRETCH_MM)
    )
      return { kind: "overlap", start: stretch.start, end: stretch.end };

    const shared = [a.start, a.end].some((point) =>
      [b.start, b.end].some((candidate) => areCoincident(point, candidate)),
    );
    return {
      kind: shared ? "shared-endpoint" : "endpoint-on-segment",
      point: contact,
    };
  }

  // Sem contato nas pontas, um cruzamento tem cada segmento dos dois lados do outro.
  if (separates(a, b) && separates(b, a))
    return { kind: "crossing", point: lineIntersection(a, b) };
  return {
    kind: areSegmentsCollinear(a, b) ? "collinear-disjoint" : "disjoint",
  };
}

/** `points` em ordem fixa e não vazio. No empate, fica o primeiro par. */
export function farthestPair(
  points: readonly Point[],
): Segment & { readonly lengthMm: number } {
  const [first] = points;
  if (!first) throw new Error("farthestPair precisa de ao menos um ponto");
  let best = { start: first, end: first, lengthMm: 0 };
  points.forEach((start, index) => {
    for (const end of points.slice(index + 1)) {
      const lengthMm = distanceBetween(start, end);
      if (lengthMm > best.lengthMm) best = { start, end, lengthMm };
    }
  });
  return best;
}

/** Diz se a reta de `line` passa entre as pontas de `segment`. */
function separates(line: Segment, segment: Segment): boolean {
  const along = subtract(line.end, line.start);
  const start = cross(along, subtract(segment.start, line.start));
  const end = cross(along, subtract(segment.end, line.start));
  return (start > 0 && end < 0) || (start < 0 && end > 0);
}

/** Só para retas que se cruzam. */
function lineIntersection(a: Segment, b: Segment): Point {
  const u = subtract(a.end, a.start);
  const v = subtract(b.end, b.start);
  const ratio = cross(subtract(b.start, a.start), v) / cross(u, v);
  return { x: a.start.x + u.x * ratio, y: a.start.y + u.y * ratio };
}

/** Cada lado do polígono, ligando o último vértice ao primeiro. */
export function edgesOf(polygon: Polygon): Segment[] {
  return polygon.flatMap((start, index) => {
    const end = polygon[(index + 1) % polygon.length];
    return end ? [{ start, end }] : [];
  });
}

/** Positiva no sentido anti-horário. Parte do primeiro vértice para manter a precisão longe da origem. */
export function signedArea(polygon: Polygon): number {
  const [origin] = polygon;
  if (!origin) return 0;
  return (
    edgesOf(polygon).reduce(
      (sum, { start, end }) =>
        sum + cross(subtract(start, origin), subtract(end, origin)),
      0,
    ) / 2
  );
}

/** Distância mínima entre as faixas de dois intervalos. Negativa quando elas se sobrepõem. */
const gap = (a1: number, a2: number, b1: number, b2: number): number =>
  Math.max(
    Math.min(a1, a2) - Math.max(b1, b2),
    Math.min(b1, b2) - Math.max(a1, a2),
  );

/** Descarta barato os pares distantes, que são quase todos. */
const areFarApart = (a: Segment, b: Segment): boolean =>
  gap(a.start.x, a.end.x, b.start.x, b.end.x) > COINCIDENT_MM ||
  gap(a.start.y, a.end.y, b.start.y, b.end.y) > COINCIDENT_MM;

/** Compara todos os pares de lados: O(n²). Espera vértices sem repetição. */
export function isSelfIntersecting(polygon: Polygon): boolean {
  const edges = edgesOf(polygon);
  return edges.some((edge, i) =>
    edges.slice(i + 1).some((other, offset) => {
      if (areFarApart(edge, other)) return false;
      const { kind } = relateSegments(edge, other);
      if (kind === "disjoint" || kind === "collinear-disjoint") return false;
      // Lados vizinhos sempre têm um vértice em comum.
      const isNeighbor =
        offset === 0 || (i === 0 && offset === edges.length - 2);
      return !(isNeighbor && kind === "shared-endpoint");
    }),
  );
}

export function locatePoint(point: Point, polygon: Polygon): PointLocation {
  const edges = edgesOf(polygon);
  if (edges.some((edge) => isPointOnSegment(point, edge))) return "boundary";
  // Conta os lados à direita do ponto. O intervalo semiaberto não conta um vértice duas vezes.
  const crossings = edges.filter(
    ({ start, end }) =>
      start.y > point.y !== end.y > point.y &&
      point.x <
        start.x + ((point.y - start.y) * (end.x - start.x)) / (end.y - start.y),
  ).length;
  return crossings % 2 === 1 ? "inside" : "outside";
}
