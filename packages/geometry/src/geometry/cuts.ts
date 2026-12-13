import {
  AREA_EPSILON_MM2,
  COINCIDENCE_TOLERANCE_MM,
  COMPUTATION_EPSILON_MM,
} from "../limits.ts";
import {
  cross,
  distanceBetween,
  distanceToSegment,
  dot,
  projectOnLine,
  signedArea,
  subtract,
} from "../math/planar.ts";
import type { Point, Segment, Vector } from "../math/shapes.ts";
import type { WallFace } from "../project/types.ts";
import {
  type Contour,
  type ContourEdge,
  polygonOf,
  type VirtualEdge,
} from "./contours.ts";

/**
 * Corte dos contornos das paredes pelos limites virtuais (R-06). Cada limite conta só onde sai do corpo
 * das paredes. Depois do corte, os contornos são percorridos de novo, com o espaço livre à esquerda.
 * Uso interno.
 */

/** Distância até a qual uma linha ainda acompanha uma face ou toca uma quina. */
const TOUCH_MM = COINCIDENCE_TOLERANCE_MM + COMPUTATION_EPSILON_MM;

/** Lugar de um contorno de onde sai um limite virtual. */
interface Attachment {
  readonly contour: Contour;
  readonly edgeIndex: number;
  readonly offsetMm: number;
  readonly point: Point;
  /** Ângulo de saída, a partir do trecho seguinte do contorno, no sentido anti-horário. */
  readonly angleRad: number;
}

/** Trecho de um limite virtual fora das paredes. */
export interface FreeStretch {
  /** `null` quando a ponta fica no espaço livre, onde só outro limite virtual pode encontrá-la. */
  readonly start: Attachment | null;
  readonly end: Attachment | null;
}

export type StretchResult =
  | { readonly kind: "free"; readonly stretch: FreeStretch }
  /** `buried`: a linha toda está em paredes. `split`: uma parede a interrompe. `nearest` é o lado tocado. */
  | {
      readonly kind: "buried" | "split";
      readonly nearest: {
        readonly contour: Contour;
        readonly edge: ContourEdge;
      };
    };

/** Lado de contorno perto da linha. */
interface Nearby {
  readonly contour: Contour;
  readonly edgeIndex: number;
  readonly edge: ContourEdge;
}

/** Procura o único trecho livre de `line`. Espera contornos só de paredes. */
export function findFreeStretch(
  line: Segment,
  contours: readonly Contour[],
): StretchResult {
  const lengthMm = distanceBetween(line.start, line.end);
  const along = scale(subtract(line.end, line.start), 1 / lengthMm);
  const pointAt = (offsetMm: number) => move(line.start, along, offsetMm);
  const near = edgesNear(line, contours);

  // Entre dois contatos seguidos, a linha está toda livre ou toda em paredes.
  const offsets = contactsOf(line, lengthMm, near);
  let free: { from: number; to: number } | null = null;
  for (const [index, from] of offsets.entries()) {
    const to = offsets[index + 1];
    if (to === undefined) break;
    const middle = pointAt((from + to) / 2);
    if (near.some(({ edge }) => distanceToSegment(middle, edge) <= TOUCH_MM))
      continue;
    if (!isInFreeSpace(middle, contours)) continue;
    if (free)
      return {
        kind: "split",
        nearest: nearestTo(pointAt(free.to), allEdges(contours)),
      };
    free = { from, to };
  }
  if (!free)
    return {
      kind: "buried",
      nearest: nearestTo(pointAt(lengthMm / 2), allEdges(contours)),
    };
  return {
    kind: "free",
    stretch: {
      start: attach(pointAt(free.from), along, near),
      end: attach(pointAt(free.to), scale(along, -1), near),
    },
  };
}

function edgesNear(line: Segment, contours: readonly Contour[]): Nearby[] {
  const overlaps = (a1: number, a2: number, b1: number, b2: number) =>
    Math.min(a1, a2) - TOUCH_MM <= Math.max(b1, b2) &&
    Math.min(b1, b2) - TOUCH_MM <= Math.max(a1, a2);
  return contours.flatMap((contour) =>
    contour.edges.flatMap((edge, edgeIndex) =>
      overlaps(line.start.x, line.end.x, edge.start.x, edge.end.x) &&
      overlaps(line.start.y, line.end.y, edge.start.y, edge.end.y)
        ? [{ contour, edgeIndex, edge }]
        : [],
    ),
  );
}

/** Uma linha no fundo do corpo pode estar a até meia espessura das faces. */
const allEdges = (contours: readonly Contour[]): Nearby[] =>
  contours.flatMap((contour) =>
    contour.edges.map((edge, edgeIndex) => ({ contour, edgeIndex, edge })),
  );

/** Pontas da linha, cruzamentos com os lados e quinas a até 1 mm, em ordem e sem repetição. */
function contactsOf(
  line: Segment,
  lengthMm: number,
  near: readonly Nearby[],
): number[] {
  const along = subtract(line.end, line.start);
  const offsets = near.flatMap(({ edge }) => {
    const corners = [edge.start, edge.end]
      .map((corner) => projectOnLine(corner, line))
      .filter(({ distanceMm }) => distanceMm <= TOUCH_MM)
      .map(({ offsetMm }) => offsetMm);
    const from = cross(along, subtract(edge.start, line.start));
    const to = cross(along, subtract(edge.end, line.start));
    if (from > 0 === to > 0) return corners;
    const side = subtract(edge.end, edge.start);
    const crossing = move(edge.start, side, from / (from - to));
    return [...corners, projectOnLine(crossing, line).offsetMm];
  });
  return [
    0,
    ...offsets.filter((offsetMm) => offsetMm > 0 && offsetMm < lengthMm),
    lengthMm,
  ]
    .sort((a, b) => a - b)
    .filter(
      (offsetMm, index, sorted) =>
        index === 0 ||
        offsetMm - (sorted[index - 1] ?? 0) > COMPUTATION_EPSILON_MM,
    );
}

/**
 * Conta as voltas de todos os contornos no ponto. Os internos dão uma volta positiva, e os externos, uma
 * negativa: fora de tudo a soma é 0, em um espaço livre também, e dentro de uma parede é −1.
 */
function isInFreeSpace({ x, y }: Point, contours: readonly Contour[]): boolean {
  let turns = 0;
  for (const { edges } of contours)
    for (const { start, end } of edges) {
      if (start.y <= y === end.y <= y) continue;
      const side =
        (end.x - start.x) * (y - start.y) - (end.y - start.y) * (x - start.x);
      if (end.y > y && side > 0) turns += 1;
      else if (end.y <= y && side < 0) turns -= 1;
    }
  return turns >= 0;
}

function nearestTo(point: Point, near: readonly Nearby[]): Nearby {
  const [nearest] = near.toSorted(
    (a, b) =>
      distanceToSegment(point, a.edge) - distanceToSegment(point, b.edge) ||
      ((a.edge.wallId ?? "") < (b.edge.wallId ?? "") ? -1 : 1),
  );
  if (!nearest) throw new Error("Uma linha barrada sempre toca um contorno");
  return nearest;
}

/** Liga a ponta do trecho livre ao contorno, ou devolve `null` se nenhum chega até ela. */
function attach(
  point: Point,
  leaving: Vector,
  near: readonly Nearby[],
): Attachment | null {
  const [best] = near
    .map((item) => ({ item, distanceMm: distanceToSegment(point, item.edge) }))
    .filter(({ distanceMm }) => distanceMm <= TOUCH_MM)
    .map(({ item, distanceMm }) => {
      const { attachment, missRad } = attachTo(item, point, leaving);
      return { attachment, missRad, distanceMm };
    })
    .sort((a, b) =>
      Math.abs(a.distanceMm - b.distanceMm) > COMPUTATION_EPSILON_MM
        ? a.distanceMm - b.distanceMm
        : // Contornos que se encostam têm pontos em comum. Vale o que tem espaço livre nessa direção.
          a.missRad - b.missRad,
    );
  return best?.attachment ?? null;
}

function attachTo(
  { contour, edgeIndex, edge }: Nearby,
  point: Point,
  leaving: Vector,
): { attachment: Attachment; missRad: number } {
  const { edges } = contour;
  const offsetMm = projectOnLine(point, edge).offsetMm;
  // Uma quina é sempre o início do lado seguinte, para ter um lugar só.
  const isAtEnd = offsetMm >= edge.lengthMm - COMPUTATION_EPSILON_MM;
  const isAtCorner = isAtEnd || offsetMm <= COMPUTATION_EPSILON_MM;
  const index = isAtEnd ? (edgeIndex + 1) % edges.length : edgeIndex;
  const next = edges[index] ?? edge;
  const previous = isAtCorner ? (edges.at(index - 1) ?? edge) : edge;

  const onward = subtract(next.end, next.start);
  const backward = subtract(previous.start, previous.end);
  const openRad = isAtCorner ? turnFrom(onward, backward) : Math.PI;
  const angleRad = turnFrom(onward, leaving);
  // Uma linha rente à face pode ter um ângulo pouco fora do espaço livre, dos dois lados.
  const isBehind = angleRad - openRad > 2 * Math.PI - angleRad;
  return {
    attachment: {
      contour,
      edgeIndex: index,
      offsetMm: isAtCorner ? 0 : offsetMm,
      point: isAtCorner
        ? next.start
        : move(next.start, onward, offsetMm / next.lengthMm),
      angleRad: isBehind ? angleRad - 2 * Math.PI : angleRad,
    },
    missRad: Math.max(
      0,
      isBehind ? 2 * Math.PI - angleRad : angleRad - openRad,
    ),
  };
}

/** Giro de `a` até `b` no sentido anti-horário, em [0, 2π). */
function turnFrom(a: Vector, b: Vector): number {
  const angleRad = Math.atan2(cross(a, b), dot(a, b));
  return angleRad < 0 ? angleRad + 2 * Math.PI : angleRad;
}

/** Limite virtual pronto para o corte. Uma ponta livre traz o ponto que ela divide com outras. */
export interface Cut {
  readonly virtualBoundaryId: string;
  readonly start: Attachment | Point;
  readonly end: Attachment | Point;
}

const isAttachment = (end: Attachment | Point): end is Attachment =>
  "contour" in end;

const pointOf = (end: Attachment | Point): Point =>
  isAttachment(end) ? end.point : end;

export const lengthOfCut = ({ start, end }: Cut): number =>
  distanceBetween(pointOf(start), pointOf(end));

/** Um sentido de um trecho. `next` é o trecho seguinte do contorno. */
interface Step {
  readonly edge: ContourEdge;
  next: Step | null;
}

/** Passagem por um trecho de parede, ou ida e volta por um limite virtual. */
interface Passage {
  readonly enter: Step;
  readonly exit: Step;
}

interface Departure extends Passage {
  readonly from: Attachment | Point;
}

/**
 * Contornos depois dos cortes. Os que nenhum limite toca são devolvidos sem mudança. `conflicting` são as
 * paredes com erro.
 */
export function cutContours(
  contours: readonly Contour[],
  cuts: readonly Cut[],
  conflicting: ReadonlySet<string>,
): Contour[] {
  const departures = cuts.flatMap(departuresOf);
  const byContour = new Map<Contour, (Departure & { from: Attachment })[]>();
  const byPoint = new Map<Point, Departure[]>();
  for (const { from, enter, exit } of departures)
    if (isAttachment(from)) {
      const items = byContour.get(from.contour) ?? [];
      byContour.set(from.contour, [...items, { from, enter, exit }]);
    } else
      byPoint.set(from, [...(byPoint.get(from) ?? []), { from, enter, exit }]);

  const steps = departures.map(({ enter }) => enter);
  for (const [contour, items] of byContour) {
    const passages = passagesOf(contour, items);
    link(passages);
    steps.push(...passages.map(({ enter }) => enter));
  }
  // Chegando a um ponto livre, o contorno segue pelo primeiro limite no sentido horário.
  for (const items of byPoint.values())
    link(items.toSorted((a, b) => angleOf(b.enter) - angleOf(a.enter)));

  const consumed = new Set(
    [...byContour.keys()].flatMap(({ wallIds, edges }) => {
      const present = new Set(edges.map(({ wallId }) => wallId));
      return [...wallIds].filter((wallId) => !present.has(wallId));
    }),
  );
  return [
    ...contours.filter((contour) => !byContour.has(contour)),
    ...walk(steps).map((edges) => contourOf(edges, consumed, conflicting)),
  ];
}

/** As duas saídas do limite virtual, uma de cada ponta. */
function departuresOf(cut: Cut): [Departure, Departure] {
  const build = (from: Attachment | Point, to: Attachment | Point): Step => ({
    edge: {
      kind: "virtual",
      virtualBoundaryId: cut.virtualBoundaryId,
      wallId: null,
      side: null,
      start: pointOf(from),
      end: pointOf(to),
      lengthMm: lengthOfCut(cut),
    } satisfies VirtualEdge,
    next: null,
  });
  const forward = build(cut.start, cut.end);
  const backward = build(cut.end, cut.start);
  return [
    { from: cut.start, enter: forward, exit: backward },
    { from: cut.end, enter: backward, exit: forward },
  ];
}

/** Trechos do contorno, em ordem, com as saídas dos limites virtuais entre eles. */
function passagesOf(
  { edges }: Contour,
  items: readonly (Departure & { from: Attachment })[],
): Passage[] {
  return edges.flatMap((edge, edgeIndex) => {
    const departures = items
      .filter(({ from }) => from.edgeIndex === edgeIndex)
      .sort(({ from: a }, { from: b }) =>
        Math.abs(a.offsetMm - b.offsetMm) > COMPUTATION_EPSILON_MM
          ? a.offsetMm - b.offsetMm
          : b.angleRad - a.angleRad,
      );
    const passages: Passage[] = [];
    let offsetMm = 0;
    let start = edge.start;
    const addPiece = (end: Point, endOffsetMm: number) => {
      const lengthMm = endOffsetMm - offsetMm;
      if (lengthMm <= COMPUTATION_EPSILON_MM) return;
      const step: Step = {
        edge: { ...edge, start, end, lengthMm },
        next: null,
      };
      passages.push({ enter: step, exit: step });
      offsetMm = endOffsetMm;
      start = end;
    };
    for (const { from, enter, exit } of departures) {
      addPiece(from.point, from.offsetMm);
      passages.push({ enter, exit });
    }
    addPiece(edge.end, edge.lengthMm);
    return passages;
  });
}

/** Liga cada passagem à seguinte, em volta. */
function link(passages: readonly Passage[]): void {
  passages.forEach(({ exit }, index) => {
    exit.next = passages[(index + 1) % passages.length]?.enter ?? null;
  });
}

const angleOf = ({ edge }: Step): number => {
  const { x, y } = subtract(edge.end, edge.start);
  // Somar zero troca −0 por 0, para a ordem não depender do sentido.
  return Math.atan2(y + 0, x);
};

function walk(steps: readonly Step[]): ContourEdge[][] {
  const visited = new Set<Step>();
  return steps.flatMap((first) => {
    const edges: ContourEdge[] = [];
    for (
      let step: Step | null = first;
      step && !visited.has(step);
      step = step.next
    ) {
      visited.add(step);
      edges.push(step.edge);
    }
    return edges.length > 0 ? [edges] : [];
  });
}

/** `consumed` são paredes sem trecho próprio. Não dá para saber de que lado ficaram: valem para todos. */
function contourOf(
  edges: readonly ContourEdge[],
  consumed: ReadonlySet<string>,
  conflicting: ReadonlySet<string>,
): Contour {
  const faces = new Map<string, WallFace>();
  const wallIds = new Set(consumed);
  const virtualBoundaryIds = new Set<string>();
  for (const edge of edges) {
    if (edge.kind === "virtual") {
      virtualBoundaryIds.add(edge.virtualBoundaryId);
      continue;
    }
    const { kind, wallId, side } = edge;
    wallIds.add(wallId);
    // Até 1 mm, o trecho é sobra do arredondamento de um ponto, e não uma face do espaço (R-03).
    if (kind === "face" && edge.lengthMm > COINCIDENCE_TOLERANCE_MM)
      faces.set(`${side}:${wallId}`, { wallId, side });
  }
  const contour = {
    edges,
    faces: [...faces.values()],
    wallIds,
    virtualBoundaryIds,
    isReliable: ![...wallIds].some((wallId) => conflicting.has(wallId)),
    isInner: false,
  };
  return {
    ...contour,
    isInner: signedArea(polygonOf(contour)) > AREA_EPSILON_MM2,
  };
}

const scale = ({ x, y }: Vector, factor: number): Vector => ({
  x: x * factor,
  y: y * factor,
});

const move = (point: Point, direction: Vector, factor: number): Point => ({
  x: point.x + direction.x * factor,
  y: point.y + direction.y * factor,
});
