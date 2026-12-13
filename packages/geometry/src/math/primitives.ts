import { createIssue, failure, type Result } from "../issues.ts";
import {
  COINCIDENCE_TOLERANCE_MM,
  COMPUTATION_EPSILON_MM,
  MAX_COORDINATE_MM,
} from "../limits.ts";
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

/** Precisão do ponto mais interno. Basta para posicionar uma câmera, e não é tolerância de geometria. */
const INNERMOST_PRECISION_MM = 10;

/**
 * Teto de células examinadas por chamada (SEC-003). Ambientes comuns usam menos de 1.000. Um polígono feito para
 * ser lento, como um pente, pediria dezenas de milhares.
 */
const INNERMOST_MAX_CELLS = 10_000;

/** Ponto interno e a distância dele até o lado mais próximo. */
export interface InnermostPoint {
  readonly point: Point;
  readonly clearanceMm: number;
}

/**
 * Ponto interno mais distante dos lados, com precisão de 10 mm, e essa distância (SPEC-003, contrato E3). Não
 * presume que o centroide esteja dentro. Acima de 10.000 células examinadas, devolve o melhor ponto encontrado:
 * ele continua dentro e com a distância exata, mas pode ficar a mais de 10 mm do ótimo. Recusa os mesmos polígonos que `polygonArea`. O resultado não depende
 * do vértice inicial nem do sentido, porque o polígono é lido sempre a partir do menor vértice em (x, y), no
 * sentido anti-horário.
 *
 * Custo: O(vértices) por célula examinada, até 10.000 células. As células são divididas só onde ainda pode haver
 * ponto melhor.
 */
export function innermostPoint(points: Polygon): Result<InnermostPoint> {
  const polygon = validatePolygon(points);
  if (!polygon.ok) return polygon;
  const normalized = canonicalOf(polygon.value);
  const signedDistance = signedDistanceTo(normalized);
  let examined = 0;
  const cellAt = (x: number, y: number, halfMm: number): Cell => {
    examined += 1;
    const distanceMm = signedDistance({ x, y });
    // Nenhum ponto da célula fica mais longe dos lados que o centro mais a meia diagonal.
    return {
      x,
      y,
      halfMm,
      distanceMm,
      bestMm: distanceMm + halfMm * Math.SQRT2,
    };
  };

  const xs = normalized.map(({ x }) => x);
  const ys = normalized.map(({ y }) => y);
  const [minX, minY] = [Math.min(...xs), Math.min(...ys)];
  const [width, height] = [Math.max(...xs) - minX, Math.max(...ys) - minY];
  const sizeMm = Math.min(width, height);
  const queue = new CellQueue();
  let best = cellAt(minX + width / 2, minY + height / 2, 0);
  // Cada célula examinada já pode ser a melhor, mesmo que o teto impeça de dividi-la.
  const examine = (x: number, y: number, halfMm: number) => {
    const cell = cellAt(x, y, halfMm);
    if (isBetter(cell, best)) best = cell;
    queue.push(cell);
  };
  for (let x = minX; x < minX + width; x += sizeMm)
    for (let y = minY; y < minY + height; y += sizeMm)
      if (examined < INNERMOST_MAX_CELLS)
        examine(x + sizeMm / 2, y + sizeMm / 2, sizeMm / 2);

  for (
    let cell = queue.pop();
    cell && examined < INNERMOST_MAX_CELLS;
    cell = queue.pop()
  ) {
    if (cell.bestMm - best.distanceMm <= INNERMOST_PRECISION_MM) continue;
    const halfMm = cell.halfMm / 2;
    for (const [dx, dy] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const)
      examine(cell.x + dx * halfMm, cell.y + dy * halfMm, halfMm);
  }
  return {
    ok: true,
    value: { point: { x: best.x, y: best.y }, clearanceMm: best.distanceMm },
  };
}

interface Cell {
  readonly x: number;
  readonly y: number;
  readonly halfMm: number;
  /** Do centro ao lado mais próximo, negativa fora do polígono. */
  readonly distanceMm: number;
  /** O máximo que um ponto da célula pode alcançar. */
  readonly bestMm: number;
}

const isBetter = (a: Cell, b: Cell): boolean =>
  a.distanceMm > b.distanceMm ||
  (a.distanceMm === b.distanceMm && (a.x - b.x || a.y - b.y) < 0);

/**
 * Distância até o lado mais próximo, negativa fora do polígono e zero sobre o limite, com a mesma tolerância de
 * `locatePoint`. Um só laço, sem alocação, porque é chamada para cada célula examinada.
 */
function signedDistanceTo(polygon: Polygon): (point: Point) => number {
  const count = polygon.length;
  const xs = Float64Array.from(polygon, ({ x }) => x);
  const ys = Float64Array.from(polygon, ({ y }) => y);
  return ({ x, y }) => {
    let nearestSquared = Number.POSITIVE_INFINITY;
    let inside = false;
    for (let i = 0, j = count - 1; i < count; j = i, i += 1) {
      const [ax, ay, bx, by] = [xs[j] ?? 0, ys[j] ?? 0, xs[i] ?? 0, ys[i] ?? 0];
      // Mesma contagem de `locatePoint`: lados à direita do ponto, com intervalo semiaberto.
      if (ay > y !== by > y && x < ax + ((y - ay) * (bx - ax)) / (by - ay))
        inside = !inside;
      const [dx, dy] = [bx - ax, by - ay];
      const lengthSquared = dx * dx + dy * dy;
      const t =
        lengthSquared === 0
          ? 0
          : Math.max(
              0,
              Math.min(1, ((x - ax) * dx + (y - ay) * dy) / lengthSquared),
            );
      const [px, py] = [ax + t * dx - x, ay + t * dy - y];
      nearestSquared = Math.min(nearestSquared, px * px + py * py);
    }
    const nearest = Math.sqrt(nearestSquared);
    if (nearest <= COINCIDENCE_TOLERANCE_MM) return 0;
    return inside ? nearest : -nearest;
  };
}

/** A partir do menor vértice em (x, y), no sentido anti-horário. */
function canonicalOf(polygon: Polygon): Polygon {
  const ordered = signedArea(polygon) < 0 ? polygon.toReversed() : polygon;
  const first = ordered.reduce((least, point, index) => {
    const current = ordered[least];
    return current && (point.x - current.x || point.y - current.y) < 0
      ? index
      : least;
  }, 0);
  return [...ordered.slice(first), ...ordered.slice(0, first)];
}

/** Fila com prioridade para a célula de maior alcance. Empates seguem a posição, para não depender da ordem. */
class CellQueue {
  readonly #cells: Cell[] = [];

  push(cell: Cell): void {
    const cells = this.#cells;
    cells.push(cell);
    for (let index = cells.length - 1; index > 0;) {
      const parent = (index - 1) >> 1;
      if (!this.#before(index, parent)) break;
      this.#swap(index, parent);
      index = parent;
    }
  }

  pop(): Cell | undefined {
    const cells = this.#cells;
    const top = cells[0];
    const last = cells.pop();
    if (cells.length === 0 || !last) return top;
    cells[0] = last;
    for (let index = 0; ;) {
      const [left, right] = [2 * index + 1, 2 * index + 2];
      let next = index;
      if (left < cells.length && this.#before(left, next)) next = left;
      if (right < cells.length && this.#before(right, next)) next = right;
      if (next === index) break;
      this.#swap(index, next);
      index = next;
    }
    return top;
  }

  #before(a: number, b: number): boolean {
    const [one, other] = [this.#cells[a], this.#cells[b]];
    if (!one || !other) return false;
    return (
      one.bestMm > other.bestMm ||
      (one.bestMm === other.bestMm && (one.x - other.x || one.y - other.y) < 0)
    );
  }

  #swap(a: number, b: number): void {
    const cells = this.#cells;
    const one = cells[a];
    const other = cells[b];
    if (!one || !other) return;
    cells[a] = other;
    cells[b] = one;
  }
}
