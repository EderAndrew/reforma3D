import {
  COINCIDENCE_TOLERANCE_MM,
  COMPUTATION_EPSILON_MM,
  MAX_CORNER_DISTANCE_RATIO,
  MAX_JUNCTIONS,
  MIN_JUNCTION_ANGLE_RAD,
  PARALLEL_TOLERANCE_RAD,
} from "../limits.ts";
import {
  areCoincident,
  cross,
  distanceBetween,
  dot,
  farthestPair,
  isPointOnSegment,
  projectOnLine,
  relateSegments,
  subtract,
} from "../math/planar.ts";
import type { Point, Segment, Vector } from "../math/shapes.ts";
import type { WallPlan, WallSide } from "../project/types.ts";
import type { WallConflicts } from "./conflicts.ts";

/**
 * Junções, sempre derivadas das posições (ADR-0005). Nada aqui é gravado no projeto, e nenhuma
 * parede é dividida. Uso interno.
 */

/** Eixo central de uma parede. */
export interface Axis extends Segment {
  readonly wallId: string;
  readonly direction: Vector;
  readonly lengthMm: number;
  readonly halfThicknessMm: number;
}

/** Ponta livre ou encontro de paredes. */
export interface Node {
  readonly point: Point;
  /** Paredes que passam ou terminam aqui. */
  readonly axes: readonly Axis[];
  /** Em ordem crescente de ângulo. */
  readonly rays: Ray[];
}

/**
 * Trecho de parede que sai de um nó até o seguinte. Representa a face à **esquerda** de quem anda
 * nesse sentido. `reverse` é o mesmo trecho no sentido oposto, com a outra face.
 */
export interface Ray {
  readonly axis: Axis;
  readonly side: WallSide;
  readonly direction: Vector;
  readonly to: Node;
  readonly reverse: Ray;
}

export function axisOf({ id, start, end, thickness }: WallPlan): Axis {
  const along = subtract(end.value, start.value);
  const lengthMm = distanceBetween(start.value, end.value);
  return {
    wallId: id,
    start: start.value,
    end: end.value,
    direction: { x: along.x / lengthMm, y: along.y / lengthMm },
    lengthMm,
    halfThicknessMm: thickness.value / 2,
  };
}

/**
 * Compara todos os pares: O(n²), com n até 200. Devolve `null` se passar de `MAX_JUNCTIONS`, contadas
 * durante a busca, porque poucas paredes podem gerar muitos cruzamentos (SEC-003).
 */
export function findNodes(
  axes: readonly Axis[],
  conflicts: WallConflicts,
): Node[] | null {
  const groups = groupContacts(axes, conflicts);
  if (!groups) return null;
  for (const { points, axes: members } of groups) {
    const { lengthMm } = farthestPair(points);
    if (lengthMm > COINCIDENCE_TOLERANCE_MM + COMPUTATION_EPSILON_MM)
      conflicts.add("junction.ambiguous", idsOf(members), {
        distanceMm: lengthMm,
      });
  }
  const nodes = connect(axes, groups, conflicts);
  for (const node of nodes) checkAngles(node, conflicts);
  return nodes;
}

/** Pontos próximos e as paredes que passam por eles. */
interface Group {
  readonly points: readonly Point[];
  readonly axes: ReadonlySet<Axis>;
}

function groupContacts(
  axes: readonly Axis[],
  conflicts: WallConflicts,
): Group[] | null {
  let groups: Group[] = [];
  for (const [index, a] of axes.entries()) {
    for (const b of axes.slice(index + 1)) {
      const points = contactsBetween(a, b, conflicts);
      if (points.length === 0) continue;
      groups = addToGroups(groups, { points, axes: new Set([a, b]) });
      if (groups.length > MAX_JUNCTIONS) return null;
    }
  }
  return groups;
}

function contactsBetween(a: Axis, b: Axis, conflicts: WallConflicts): Point[] {
  const relation = relateSegments(a, b);
  switch (relation.kind) {
    case "coincident":
      conflicts.add("wall.duplicate", idsOf([a, b]));
      return [];
    case "overlap":
      conflicts.add("wall.overlap", idsOf([a, b]));
      return [];
    case "shared-endpoint":
    case "endpoint-on-segment":
      return [
        ...[a.start, a.end].filter((point) => isPointOnSegment(point, b)),
        ...[b.start, b.end].filter((point) => isPointOnSegment(point, a)),
      ];
    case "crossing":
      checkAlignment(a, b, conflicts);
      return [relation.point];
    case "disjoint":
    case "collinear-disjoint":
      checkAlignment(a, b, conflicts);
      return [];
  }
}

/** Uma ponta dentro do corpo da outra parede, mas fora do eixo. */
function checkAlignment(a: Axis, b: Axis, conflicts: WallConflicts): void {
  const misses = [
    ...[a.start, a.end].map((point) => ({ point, axis: a, other: b })),
    ...[b.start, b.end].map((point) => ({ point, axis: b, other: a })),
  ].flatMap(({ point, axis, other }) => {
    const { offsetMm, distanceMm } = projectOnLine(point, other);
    const isInside =
      offsetMm >= 0 &&
      offsetMm <= other.lengthMm &&
      distanceMm <= other.halfThicknessMm + COMPUTATION_EPSILON_MM;
    return isInside ? [{ axis, other, distanceMm }] : [];
  });
  const [nearest] = misses.sort((m, n) => m.distanceMm - n.distanceMm);
  if (nearest)
    conflicts.addMisaligned(
      nearest.axis.wallId,
      nearest.other.wallId,
      nearest.distanceMm,
    );
}

/**
 * Com mais paredes que isto, o ângulo mínimo já não cabe na volta completa, e o encontro terá erro de
 * qualquer forma. O grupo para de guardar pontos, para a busca não ficar cara (SEC-003).
 */
const MAX_WALLS_PER_JUNCTION = Math.round(
  (2 * Math.PI) / MIN_JUNCTION_ANGLE_RAD,
);

/** Une o contato aos grupos próximos, em cadeia. */
function addToGroups(groups: readonly Group[], contact: Group): Group[] {
  const near = groups.filter(({ points }) => areNear(points, contact.points));
  const crowded = near.find(({ axes }) => axes.size > MAX_WALLS_PER_JUNCTION);
  const points = crowded
    ? crowded.points
    : withoutRepeats([...near, contact].flatMap((group) => group.points));
  const axes = new Set([...near, contact].flatMap((group) => [...group.axes]));
  return [...groups.filter((group) => !near.includes(group)), { points, axes }];
}

const areNear = (some: readonly Point[], others: readonly Point[]): boolean =>
  some.some((a) =>
    others.some(
      // Descarta barato os pontos distantes, que são quase todos.
      (b) =>
        Math.abs(a.x - b.x) <= 2 * COINCIDENCE_TOLERANCE_MM &&
        areCoincident(a, b),
    ),
  );

/** Descarta pontos que só diferem pelo erro binário. */
const withoutRepeats = (points: readonly Point[]): Point[] =>
  points.filter(
    (point, index) =>
      !points
        .slice(0, index)
        .some(
          (other) => distanceBetween(point, other) <= COMPUTATION_EPSILON_MM,
        ),
  );

interface Station {
  readonly node: Node;
  readonly offsetMm: number;
}

/** Liga os nós pelos trechos de parede entre eles. */
function connect(
  axes: readonly Axis[],
  groups: readonly Group[],
  conflicts: WallConflicts,
): Node[] {
  const nodes: Node[] = [];
  const stationsOf = new Map<Axis, Station[]>(axes.map((axis) => [axis, []]));

  const addNode = (point: Point, members: Iterable<Axis>) => {
    const node: Node = { point, axes: [...members], rays: [] };
    nodes.push(node);
    return node;
  };

  for (const { points, axes: members } of groups) {
    const node = addNode(representativeOf(points), members);
    for (const axis of members) {
      const ends = [axis.start, axis.end].filter((end) =>
        points.some((point) => areCoincident(point, end)),
      );
      for (const point of ends.length > 0 ? ends : [node.point])
        stationsOf.get(axis)?.push({ node, offsetMm: offsetOn(axis, point) });
    }
  }

  for (const [axis, stations] of stationsOf) {
    for (const end of [axis.start, axis.end]) {
      const offsetMm = offsetOn(axis, end);
      if (!stations.some((station) => station.offsetMm === offsetMm))
        stations.push({ node: addNode(end, [axis]), offsetMm });
    }
    stations.sort((a, b) => a.offsetMm - b.offsetMm);
    stations.forEach((from, index) => {
      const to = stations[index + 1];
      if (!to) return;
      const distanceMm = to.offsetMm - from.offsetMm;
      addRays(axis, from.node, to.node);
      // Dois encontros a até 1 mm um do outro, na mesma parede.
      if (distanceMm <= COINCIDENCE_TOLERANCE_MM)
        conflicts.add(
          "junction.ambiguous",
          idsOf([...from.node.axes, ...to.node.axes]),
          { distanceMm },
        );
    });
  }

  for (const { rays } of nodes) rays.sort(compareRays);
  return nodes;
}

/** Exato nas pontas, para comparar sem tolerância. */
function offsetOn(axis: Axis, point: Point): number {
  if (point === axis.start) return 0;
  if (point === axis.end) return axis.lengthMm;
  return projectOnLine(point, axis).offsetMm;
}

/** O menor em (x, y). As coordenadas informadas não mudam (FR-022). */
const representativeOf = (points: readonly Point[]): Point =>
  points.reduce((least, point) =>
    (point.x - least.x || point.y - least.y) < 0 ? point : least,
  );

function addRays(axis: Axis, from: Node, to: Node): void {
  const { direction } = axis;
  const forward = { axis, side: "left", direction, to } as {
    -readonly [Key in keyof Ray]: Ray[Key];
  };
  const backward: Ray = {
    axis,
    side: "right",
    direction: { x: -direction.x, y: -direction.y },
    to: from,
    reverse: forward,
  };
  forward.reverse = backward;
  from.rays.push(forward);
  to.rays.push(backward);
}

/** Somar zero troca −0 por 0. Sem isso, o mesmo sentido daria −π ou π conforme a ordem das pontas. */
const angleOf = ({ direction }: Ray): number =>
  Math.atan2(direction.y + 0, direction.x);

const compareRays = (a: Ray, b: Ray): number =>
  angleOf(a) - angleOf(b) || (a.axis.wallId < b.axis.wallId ? -1 : 1);

/** Absorve o erro binário de um ângulo de exatos 15°. */
const ANGLE_EPSILON_RAD = 1e-9;

function checkAngles({ rays }: Node, conflicts: WallConflicts): void {
  if (rays.length < 2) return;
  for (const [index, ray] of rays.entries()) {
    const next = rays[(index + 1) % rays.length];
    if (!next) continue;
    const turn = angleOf(next) - angleOf(ray);
    const angleRad = turn < 0 ? turn + 2 * Math.PI : turn;
    if (angleRad < MIN_JUNCTION_ANGLE_RAD - ANGLE_EPSILON_RAD)
      conflicts.add("junction.angle_unsupported", idsOf([ray.axis, next.axis]));
  }
}

/**
 * Passagem de uma face para a seguinte, em um nó. Um ponto é um canto, e dois pontos são a ponta livre
 * da parede ou o degrau entre espessuras diferentes.
 */
export function turnBetween(
  arriving: Ray,
  leaving: Ray,
  conflicts: WallConflicts,
): [Point] | [Point, Point] {
  const node = arriving.to;
  const from = faceAt(arriving, node.point);
  const to = faceAt(leaving, node.point);
  const gapMm = distanceBetween(from, to);
  const straight: [Point] | [Point, Point] =
    gapMm <= COMPUTATION_EPSILON_MM ? [from] : [from, to];

  const sine = cross(arriving.direction, leaving.direction);
  if (
    arriving.axis === leaving.axis ||
    Math.abs(sine) <= PARALLEL_TOLERANCE_RAD
  )
    return straight;

  const reachMm = cross(subtract(to, from), leaving.direction) / sine;
  // Em uma continuação quase reta com pontas a até 1 mm, o encontro das retas fugiria para longe por causa
  // do arredondamento. Sem essa diferença, o canto nunca fica mais longe que a própria distância das faces.
  if (gapMm <= 2 * COINCIDENCE_TOLERANCE_MM && Math.abs(reachMm) > gapMm)
    return straight;

  const thickestMm = Math.max(
    ...node.axes.map(({ halfThicknessMm }) => 2 * halfThicknessMm),
  );
  const corner = moveAlong(from, arriving.direction, reachMm);
  if (
    distanceBetween(corner, node.point) >
    MAX_CORNER_DISTANCE_RATIO * thickestMm
  ) {
    conflicts.add(
      "junction.angle_unsupported",
      idsOf([arriving.axis, leaving.axis]),
    );
    return straight;
  }
  return [corner];
}

/** Ponto da face na altura do nó. Parte do eixo informado, para a face ser uma reta só. */
function faceAt({ axis, direction }: Ray, node: Point): Point {
  const foot = moveAlong(
    axis.start,
    axis.direction,
    dot(subtract(node, axis.start), axis.direction),
  );
  return moveAlong(
    foot,
    { x: -direction.y, y: direction.x },
    axis.halfThicknessMm,
  );
}

const moveAlong = (
  point: Point,
  direction: Vector,
  distanceMm: number,
): Point => ({
  x: point.x + direction.x * distanceMm,
  y: point.y + direction.y * distanceMm,
});

const idsOf = (axes: Iterable<Axis>): string[] =>
  Array.from(axes, ({ wallId }) => wallId);
