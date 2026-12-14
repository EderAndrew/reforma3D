import {
  COINCIDENCE_TOLERANCE_MM,
  COMPUTATION_EPSILON_MM,
  MIN_WALL_LENGTH_MM,
} from "../limits.ts";
import type { Point, Segment } from "../math/shapes.ts";
import type {
  EntityRef,
  MeasurementRef,
  Opening,
  Project,
  VirtualBoundary,
  Wall,
  WallSide,
} from "../project/types.ts";
import {
  type Attachments,
  attachmentsOf,
  axisSegmentOf,
  byId,
  type End,
  ENDS,
  type WallLink,
} from "./attachments.ts";

/**
 * Deslocamento paralelo de uma parede, por regra fechada (SPEC-004, contrato G1, ADR-0009). Nada é procurado nem
 * ajustado para caber: ou a configuração se encaixa, ou o pedido é recusado.
 */

/** O que impede a parede de se mover, para qualquer lado e distância. */
export type FixedReason =
  | "wall-not-found"
  | "not-orthogonal"
  | "free-end"
  | "not-perpendicular"
  | "boundary-not-perpendicular";

export interface MoveSide {
  readonly side: WallSide;
  /** Ambientes que encolhem, por identificador. Vazio quando a parede vai para fora. */
  readonly roomIds: readonly string[];
}

export type WallMove =
  | { readonly available: true; readonly sides: readonly MoveSide[] }
  | {
      readonly available: false;
      readonly reason: FixedReason;
      readonly by: EntityRef | null;
    };

export interface WallMoveRequest {
  readonly wallId: string;
  /** Para onde a parede vai, olhando do início para o fim dela. */
  readonly side: WallSide;
  readonly distanceMm: number;
}

export interface MoveRefusal {
  readonly ok: false;
  readonly reason:
    | FixedReason
    | "invalid-distance"
    | "blocked"
    | "linked-wall-consumed"
    | "support-lost";
  readonly by: EntityRef | null;
}

export type MoveWallResult =
  | {
      readonly ok: true;
      /** Candidato: quem chama ainda o valida e confere as ligações das aberturas. */
      readonly project: Project;
      readonly changed: readonly MeasurementRef[];
    }
  | MoveRefusal;

type Axis = keyof Point;

const isAligned = ({ start, end }: Segment, axis: Axis): boolean =>
  Math.abs(start[axis] - end[axis]) <= COMPUTATION_EPSILON_MM;

const refTo = (
  entity: EntityRef["entity"],
  { id }: { readonly id: string },
): EntityRef => ({ entity, id });

interface Movable {
  readonly attachments: Attachments;
  /** Eixo em que a parede anda: perpendicular a ela. */
  readonly travel: Axis;
  readonly along: Axis;
}

type Immovable = Extract<WallMove, { available: false }>;

/** Regras R-01, R-03 e R-05 da spec, que não dependem do lado nem da distância. */
function prepare(project: Project, wallId: string): Movable | Immovable {
  const refuse = (
    reason: FixedReason,
    by: EntityRef | null = null,
  ): Immovable => ({ available: false, reason, by });

  const attachments = attachmentsOf(project, wallId);
  if (!attachments)
    return refuse("wall-not-found", refTo("wall", { id: wallId }));
  const { wall, links, boundaries, isSupported } = attachments;

  const axis = axisSegmentOf(wall);
  const travel = isAligned(axis, "x") ? "x" : isAligned(axis, "y") ? "y" : null;
  if (!travel) return refuse("not-orthogonal");
  const along = travel === "x" ? "y" : "x";
  if (!isSupported.start || !isSupported.end) return refuse("free-end");

  const skewed = links.find(
    (link) => !isAligned(axisSegmentOf(link.wall), along),
  );
  if (skewed) return refuse("not-perpendicular", refTo("wall", skewed.wall));
  const slope = boundaries.find(
    ({ boundary }) => !isAligned(axisSegmentOf(boundary), along),
  );
  if (slope)
    return refuse(
      "boundary-not-perpendicular",
      refTo("virtualBoundary", slope.boundary),
    );
  return { attachments, travel, along };
}

/** Se a parede pode se mover e, para cada lado, os ambientes que encolhem. */
export function wallMoveOf(project: Project, wallId: string): WallMove {
  const movable = prepare(project, wallId);
  if ("available" in movable) return movable;
  return {
    available: true,
    sides: (["left", "right"] as const).map((side) => ({
      side,
      roomIds: project.rooms
        .filter(({ walls }) =>
          walls.some((face) => face.wallId === wallId && face.side === side),
        )
        .map(({ id }) => id)
        .sort(),
    })),
  };
}

export function moveWall(
  project: Project,
  { wallId, side, distanceMm }: WallMoveRequest,
): MoveWallResult {
  const movable = prepare(project, wallId);
  if ("available" in movable)
    return { ok: false, reason: movable.reason, by: movable.by };
  if (!Number.isFinite(distanceMm) || distanceMm <= 0)
    return { ok: false, reason: "invalid-distance", by: null };

  const { wall, links } = movable.attachments;
  const sweep = sweepOf(movable, side, distanceMm);
  const obstacle = firstObstacle(project, movable, sweep);
  if (obstacle) return { ok: false, reason: "blocked", by: obstacle };
  for (const link of links) {
    const reason = lostLink(link, movable.travel, sweep);
    if (reason) return { ok: false, reason, by: refTo("wall", link.wall) };
  }
  return shift(project, wall, movable, sweep.deltaMm);
}

/** O caminho da parede, do eixo atual ao novo. */
interface Sweep {
  /** Com sinal, no eixo do percurso. */
  readonly deltaMm: number;
  readonly distanceMm: number;
  readonly halfThicknessMm: number;
  readonly targetMm: number;
  /** Distância de uma coordenada ao eixo atual, positiva à frente da parede. */
  readonly ahead: (coordinateMm: number) => number;
  /** Trecho da parede, no outro eixo. */
  readonly from: number;
  readonly to: number;
}

function sweepOf(
  { attachments: { wall }, travel, along }: Movable,
  side: WallSide,
  distanceMm: number,
): Sweep {
  const { start, end } = axisSegmentOf(wall);
  // A esquerda de quem anda no sentido de Y é −X. No sentido de X, é +Y.
  const isForward = end[along] > start[along];
  const isLeftPositive = travel === "x" ? !isForward : isForward;
  const sign = isLeftPositive === (side === "left") ? 1 : -1;
  return {
    deltaMm: sign * distanceMm,
    distanceMm,
    halfThicknessMm: wall.thickness.value / 2,
    targetMm: start[travel] + sign * distanceMm,
    ahead: (coordinateMm) => (coordinateMm - start[travel]) * sign,
    from: Math.min(start[along], end[along]),
    to: Math.max(start[along], end[along]),
  };
}

interface Obstacle extends EntityRef {
  /** Quanto a face da parede anda até ele. */
  readonly reachMm: number;
}

/**
 * Regra R-07 da spec. O retângulo varrido pelo eixo não pode tocar parede não ligada, e por isso nenhum encontro das
 * paredes ligadas fica para trás, nem conter um limite virtual não ligado. O corpo não pode entrar num vão das paredes
 * ligadas. Encostar no vão é aceito.
 */
function firstObstacle(
  { walls, openings, virtualBoundaries }: Project,
  { attachments, travel, along }: Movable,
  sweep: Sweep,
): EntityRef | null {
  const { wall, links, boundaries } = attachments;
  const linkedWalls = new Map(links.map((link) => [link.wall.id, link.wall]));
  const linkedBoundaries = new Set(boundaries.map(({ boundary }) => boundary));
  const { ahead, distanceMm, halfThicknessMm } = sweep;
  const obstacles: Obstacle[] = [];

  const meet = (
    entity: EntityRef["entity"],
    item: Wall | VirtualBoundary,
    marginMm: number,
  ) => {
    const { start, end } = axisSegmentOf(item);
    const inside = clip(
      { x: ahead(start[travel]), y: start[along] },
      { x: ahead(end[travel]), y: end[along] },
      {
        minX: -marginMm,
        maxX: distanceMm + marginMm,
        minY: sweep.from - marginMm,
        maxY: sweep.to + marginMm,
      },
    );
    if (inside)
      obstacles.push({
        entity,
        id: item.id,
        reachMm: Math.max(inside.nearestX - halfThicknessMm, 0),
      });
  };
  for (const other of walls)
    if (other !== wall && !linkedWalls.has(other.id))
      meet("wall", other, COINCIDENCE_TOLERANCE_MM);
  for (const boundary of virtualBoundaries)
    if (!linkedBoundaries.has(boundary))
      meet("virtualBoundary", boundary, -COINCIDENCE_TOLERANCE_MM);

  for (const { id, wallId, offset, width } of openings) {
    const host = linkedWalls.get(wallId);
    if (!host) continue;
    const direction = directionOf(host, travel);
    const edges = [offset.value, offset.value + width.value].map((value) =>
      ahead(host.start.value[travel] + direction * value),
    );
    const [near, far] = [Math.min(...edges), Math.max(...edges)];
    if (
      far > halfThicknessMm + COMPUTATION_EPSILON_MM &&
      near < distanceMm + halfThicknessMm - COMPUTATION_EPSILON_MM
    )
      obstacles.push({
        entity: "opening",
        id,
        reachMm: Math.max(near - halfThicknessMm, 0),
      });
  }

  const [first] = obstacles.sort((a, b) => a.reachMm - b.reachMm || byId(a, b));
  return first ? { entity: first.entity, id: first.id } : null;
}

interface Box {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

/** Parte de um segmento dentro de uma caixa, com os limites, ou `null`. Uma caixa invertida não contém nada. */
function clip(start: Point, end: Point, box: Box): { nearestX: number } | null {
  let [from, to] = [0, 1];
  for (const [a, b, min, max] of [
    [start.x, end.x, box.minX, box.maxX],
    [start.y, end.y, box.minY, box.maxY],
  ] as const) {
    if (min > max) return null;
    if (a === b) {
      if (a < min || a > max) return null;
      continue;
    }
    const [one, other] = [(min - a) / (b - a), (max - a) / (b - a)];
    from = Math.max(from, Math.min(one, other));
    to = Math.min(to, Math.max(one, other));
  }
  if (from > to) return null;
  const xAt = (ratio: number) => start.x + (end.x - start.x) * ratio;
  return { nearestX: Math.min(xAt(from), xAt(to)) };
}

const directionOf = ({ start, end }: Wall, axis: Axis): 1 | -1 =>
  end.value[axis] > start.value[axis] ? 1 : -1;

/**
 * Regras R-04 e R-07 da spec: a parede ligada que encolhe não some nem se inverte, e a que sustenta uma ponta continua
 * embaixo dela.
 */
function lostLink(
  { wall, ends }: WallLink,
  travel: Axis,
  { deltaMm, targetMm }: Sweep,
): "linked-wall-consumed" | "support-lost" | null {
  const coordinateOf = (end: End) =>
    wall[end].value[travel] + (ends.includes(end) ? deltaMm : 0);
  const [start, end] = [coordinateOf("start"), coordinateOf("end")];
  if ((end - start) * directionOf(wall, travel) < MIN_WALL_LENGTH_MM)
    return "linked-wall-consumed";
  const isUnder =
    targetMm >= Math.min(start, end) - COINCIDENCE_TOLERANCE_MM &&
    targetMm <= Math.max(start, end) + COINCIDENCE_TOLERANCE_MM;
  return isUnder ? null : "support-lost";
}

/** Monta o candidato. O que não muda continua o mesmo objeto, com origem e confirmação (FR-072). */
function shift(
  project: Project,
  wall: Wall,
  { attachments: { links, boundaries }, travel }: Movable,
  deltaMm: number,
): MoveWallResult {
  type Source = Wall["start"]["source"];
  const shifted = (point: Wall["start"], source: Source): Wall["start"] => ({
    value: { ...point.value, [travel]: point.value[travel] + deltaMm },
    source,
    status: "unconfirmed",
  });
  const withEnds = <Item extends Wall | VirtualBoundary>(
    item: Item,
    ends: readonly End[],
    source: Source,
  ): Item => ({
    ...item,
    ...Object.fromEntries(ends.map((end) => [end, shifted(item[end], source)])),
  });

  const linkedEnds = new Map(
    links
      .filter(({ ends }) => ends.length > 0)
      .map((link) => [link.wall.id, link]),
  );
  const boundaryEnds = new Map(
    boundaries.map(({ boundary, end }) => [boundary.id, end]),
  );
  /** Só quando o início da parede anda a posição precisa de conta, para o vão ficar parado (R-06 da spec, P-21). */
  const hostOf = ({ wallId }: Opening): Wall | null => {
    const link = linkedEnds.get(wallId);
    return link?.ends.includes("start") ? link.wall : null;
  };

  const changed: MeasurementRef[] = [
    ...ENDS.map((field) => ({ ...refTo("wall", wall), field })),
    ...[...linkedEnds.values()].flatMap((link) =>
      link.ends.map((field) => ({ ...refTo("wall", link.wall), field })),
    ),
    ...boundaries.map(({ boundary, end }) => ({
      ...refTo("virtualBoundary", boundary),
      field: end,
    })),
    ...project.openings
      .filter(hostOf)
      .sort(byId)
      .map((opening) => ({ ...refTo("opening", opening), field: "offset" })),
  ];

  return {
    ok: true,
    changed,
    project: {
      ...project,
      walls: project.walls.map((item) => {
        if (item === wall) return withEnds(item, ENDS, "user");
        const link = linkedEnds.get(item.id);
        return link ? withEnds(item, link.ends, "derived") : item;
      }),
      virtualBoundaries: project.virtualBoundaries.map((item) => {
        const end = boundaryEnds.get(item.id);
        return end ? withEnds(item, [end], "derived") : item;
      }),
      openings: project.openings.map((opening) => {
        const host = hostOf(opening);
        return host
          ? {
              ...opening,
              offset: {
                value:
                  opening.offset.value - deltaMm * directionOf(host, travel),
                source: "derived",
                status: "unconfirmed",
              },
            }
          : opening;
      }),
    },
  };
}
