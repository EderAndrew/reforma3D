import type { Junction } from "../geometry/contours.ts";
import type { WallShape } from "../geometry/wall-bodies.ts";
import { COMPUTATION_EPSILON_MM } from "../limits.ts";
import { cross, distanceBetween, dot, subtract } from "../math/planar.ts";
import type { Point, Segment } from "../math/shapes.ts";
import type { SurfaceAnalysis } from "./surfaces.ts";

/**
 * Lados do corpo de cada parede, ligados às superfícies que já existem ou ao contato com outra parede (SPEC-003,
 * contrato E1). Não calcula nada novo: só reconhece, em cada lado, o que a análise já informa.
 */

/** Um lado do corpo, no sentido anti-horário do corpo. */
export type BodyEdge = Segment &
  (
    | {
        readonly kind: "surface";
        /** Item de `surfaces`. Tem o sentido oposto, porque deixa o espaço livre à esquerda. */
        readonly surface: SurfaceAnalysis;
      }
    | {
        readonly kind: "contact";
        /** Parede encostada neste lado. */
        readonly wallId: string;
      }
  );

export interface WallBody {
  readonly wallId: string;
  /** Contorno em planta, no sentido anti-horário, sem lado nulo. */
  readonly outline: readonly BodyEdge[];
}

/** Trecho de um lado, de `from` a `to` mm a partir do início dele. */
interface Span {
  readonly from: number;
  readonly to: number;
}

type Owner =
  | { readonly kind: "surface"; readonly surface: SurfaceAnalysis }
  | { readonly kind: "contact"; readonly wallId: string };

interface Side extends Segment {
  readonly wallId: string;
  readonly lengthMm: number;
}

/**
 * Espera os corpos, as junções e as superfícies da mesma geometria, sem erro de parede. O lado de contato já vem
 * com a parede vizinha. O lado da própria parede é dividido entre as superfícies dela. Custo: lados × superfícies
 * da mesma parede.
 */
export function outlineBodies(
  shapes: readonly WallShape[],
  junctions: readonly Junction[],
  surfaces: readonly SurfaceAnalysis[],
): WallBody[] {
  const surfacesByWall = Map.groupBy(surfaces, ({ wallId }) => wallId);
  const nearby = sidesNearby(shapes, junctions);
  return shapes.map(({ wallId, polygon, sides }) => {
    const own = surfacesByWall.get(wallId) ?? [];
    const edges = polygon.flatMap((start, index): BodyEdge[] => {
      const end = polygon[(index + 1) % polygon.length] ?? start;
      const kind = sides[index] ?? { kind: "own" };
      const side: Side = {
        wallId,
        start,
        end,
        lengthMm: distanceBetween(start, end),
      };
      if (side.lengthMm <= COMPUTATION_EPSILON_MM) return [];
      if (kind.kind === "contact")
        return [{ kind: "contact", wallId: kind.wallId, start, end }];
      return piecesOf(side, own, () => nearby(wallId));
    });
    return { wallId, outline: merged(edges) };
  });
}

/**
 * Lados dos corpos das paredes que encontram `wallId` em alguma junção. Só é usado quando um lado da própria
 * parede não está todo coberto por superfícies, o que não ocorre nas plantas testadas, e por isso é calculado sob
 * demanda.
 */
function sidesNearby(
  shapes: readonly WallShape[],
  junctions: readonly Junction[],
): (wallId: string) => readonly Side[] {
  const cache = new Map<string, readonly Side[]>();
  return (wallId) => {
    const known = cache.get(wallId);
    if (known) return known;
    const others = new Set(
      junctions
        .filter(({ wallIds }) => wallIds.includes(wallId))
        .flatMap(({ wallIds }) => wallIds)
        .filter((other) => other !== wallId),
    );
    const found = shapes
      .filter((shape) => others.has(shape.wallId))
      .flatMap(({ wallId: other, polygon }) =>
        polygon.map((start, index): Side => {
          const end = polygon[(index + 1) % polygon.length] ?? start;
          return {
            wallId: other,
            start,
            end,
            lengthMm: distanceBetween(start, end),
          };
        }),
      );
    cache.set(wallId, found);
    return found;
  };
}

/** Partes do lado cobertas por superfícies, e as que sobram, que são contato com outra parede. */
function piecesOf(
  side: Side,
  surfaces: readonly SurfaceAnalysis[],
  nearby: () => readonly Side[],
): BodyEdge[] {
  const covered = surfaces.flatMap((surface) => {
    // Descarta barato as superfícies longe do lado, que são quase todas.
    if (!boxesTouch(side, surface)) return [];
    const span = spanOn(side, surface, -1);
    return span ? [{ span, owner: { kind: "surface", surface } as const }] : [];
  });
  const pieces: { span: Span; owner: Owner }[] = [...covered];
  for (const gap of gapsOf(
    side.lengthMm,
    covered.map(({ span }) => span),
  ))
    pieces.push(...contactsOn(side, gap, nearby()));
  // Cada parte começa exatamente onde a anterior termina, e as pontas são as do lado.
  const sorted = pieces.sort((a, b) => a.span.from - b.span.from);
  let start = side.start;
  return sorted.map(({ span, owner }, index) => {
    const end = index === sorted.length - 1 ? side.end : pointAt(side, span.to);
    const edge = { ...owner, start, end };
    start = end;
    return edge;
  });
}

/** O que fica de `[0, length]` fora dos trechos cobertos. */
function gapsOf(lengthMm: number, spans: readonly Span[]): Span[] {
  const gaps: Span[] = [];
  let cursor = 0;
  for (const { from, to } of [...spans].sort((a, b) => a.from - b.from)) {
    if (from - cursor > COMPUTATION_EPSILON_MM)
      gaps.push({ from: cursor, to: from });
    cursor = Math.max(cursor, to);
  }
  if (lengthMm - cursor > COMPUTATION_EPSILON_MM)
    gaps.push({ from: cursor, to: lengthMm });
  return gaps;
}

/** O trecho sem superfície é dividido entre as paredes cujos lados o encostam, em sentido oposto. */
function contactsOn(
  side: Side,
  gap: Span,
  sides: readonly Side[],
): { span: Span; owner: Owner }[] {
  const touching = sides.flatMap((other) => {
    if (other.wallId === side.wallId) return [];
    const span = spanOn(side, other, -1);
    if (!span) return [];
    const from = Math.max(span.from, gap.from);
    const to = Math.min(span.to, gap.to);
    return to - from > COMPUTATION_EPSILON_MM
      ? [{ span: { from, to }, wallId: other.wallId }]
      : [];
  });
  const missing = gapsOf(
    gap.to - gap.from,
    touching.map(({ span }) => ({
      from: span.from - gap.from,
      to: span.to - gap.from,
    })),
  );
  if (missing.length > 0)
    throw new Error(
      "Todo trecho de corpo sem superfície encosta em outra parede",
    );
  return touching.map(({ span, wallId }) => ({
    span,
    owner: { kind: "contact", wallId },
  }));
}

/**
 * Parte de `side` coberta por `segment`, quando os dois estão na mesma reta e no sentido indicado (`-1`:
 * opostos). `null` quando não se tocam ao longo de um trecho.
 */
function spanOn(side: Side, segment: Segment, sense: 1 | -1): Span | null {
  const along = subtract(side.end, side.start);
  const unit = { x: along.x / side.lengthMm, y: along.y / side.lengthMm };
  const offsetOf = (point: Point) => dot(subtract(point, side.start), unit);
  const awayOf = (point: Point) =>
    Math.abs(cross(unit, subtract(point, side.start)));
  if (
    awayOf(segment.start) > COMPUTATION_EPSILON_MM ||
    awayOf(segment.end) > COMPUTATION_EPSILON_MM
  )
    return null;
  const a = offsetOf(segment.start);
  const b = offsetOf(segment.end);
  if (Math.sign(b - a) !== sense) return null;
  const from = Math.max(0, Math.min(a, b));
  const to = Math.min(side.lengthMm, Math.max(a, b));
  return to - from > COMPUTATION_EPSILON_MM ? { from, to } : null;
}

function boxesTouch(a: Segment, b: Segment): boolean {
  const margin = COMPUTATION_EPSILON_MM;
  return (
    Math.min(a.start.x, a.end.x) - margin <= Math.max(b.start.x, b.end.x) &&
    Math.min(b.start.x, b.end.x) - margin <= Math.max(a.start.x, a.end.x) &&
    Math.min(a.start.y, a.end.y) - margin <= Math.max(b.start.y, b.end.y) &&
    Math.min(b.start.y, b.end.y) - margin <= Math.max(a.start.y, a.end.y)
  );
}

const pointAt = ({ start, end, lengthMm }: Side, offsetMm: number): Point => {
  if (offsetMm <= 0) return start;
  if (offsetMm >= lengthMm) return end;
  const ratio = offsetMm / lengthMm;
  return {
    x: start.x + (end.x - start.x) * ratio,
    y: start.y + (end.y - start.y) * ratio,
  };
};

/** Junta lados vizinhos que são a mesma superfície ou o contato com a mesma parede, inclusive na volta. */
function merged(edges: readonly BodyEdge[]): BodyEdge[] {
  const result: BodyEdge[] = [];
  for (const edge of edges) {
    const last = result.at(-1);
    if (last && isSameOwner(last, edge))
      result[result.length - 1] = { ...last, end: edge.end };
    else result.push(edge);
  }
  const first = result[0];
  const last = result.at(-1);
  if (first && last && result.length > 1 && isSameOwner(last, first)) {
    result[0] = { ...last, end: first.end };
    result.pop();
  }
  return result;
}

const isSameOwner = (a: BodyEdge, b: BodyEdge): boolean =>
  a.kind === "surface"
    ? b.kind === "surface" && a.surface === b.surface
    : b.kind === "contact" &&
      a.wallId === b.wallId &&
      Math.abs(cross(subtract(a.end, a.start), subtract(b.end, b.start))) <=
        COMPUTATION_EPSILON_MM *
          distanceBetween(a.start, a.end) *
          distanceBetween(b.start, b.end);
