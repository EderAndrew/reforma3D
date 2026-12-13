import { createIssue, type Issue } from "../issues.ts";
import {
  AREA_EPSILON_MM2,
  COINCIDENCE_TOLERANCE_MM,
  COMPUTATION_EPSILON_MM,
  MAX_JUNCTIONS,
} from "../limits.ts";
import {
  distanceBetween,
  dot,
  relateSegments,
  signedArea,
  subtract,
} from "../math/planar.ts";
import type { Point, Polygon, Segment } from "../math/shapes.ts";
import type { WallFace, WallPlan, WallSide } from "../project/types.ts";
import { WallConflicts } from "./conflicts.ts";
import {
  type Axis,
  axisOf,
  findNodes,
  type Node,
  type Ray,
  turnBetween,
} from "./junctions.ts";
import { shapeWalls, type WallShape } from "./wall-bodies.ts";

/** Percurso das faces de todas as paredes, que forma contornos fechados (ADR-0005). Uso interno. */

interface EdgeBase extends Segment {
  readonly lengthMm: number;
}

/** Trecho de uma face entre dois cantos. */
interface FaceEdge extends EdgeBase {
  readonly kind: "face";
  readonly wallId: string;
  readonly side: WallSide;
}

/** Ponta da parede, ou a sobra da parede mais grossa em um degrau. */
interface FreeEndEdge extends EdgeBase {
  readonly kind: "free-end";
  readonly wallId: string;
  readonly side: null;
}

/** Parte livre de um limite virtual. Não pertence a nenhuma parede (FR-067). */
export interface VirtualEdge extends EdgeBase {
  readonly kind: "virtual";
  readonly virtualBoundaryId: string;
  readonly wallId: null;
  readonly side: null;
}

export type WallEdge = FaceEdge | FreeEndEdge;
export type ContourEdge = WallEdge | VirtualEdge;

export interface Contour {
  /**
   * O espaço livre fica à esquerda. Por isso, um contorno no sentido anti-horário envolve um espaço, e
   * um no sentido horário envolve as paredes por fora.
   */
  readonly edges: readonly ContourEdge[];
  /**
   * Faces que formam o contorno, sem repetição. Inclui as que a espessura consumiu, para um ambiente sem
   * espaço ainda ser reconhecido. Não inclui as de comprimento zero.
   */
  readonly faces: readonly WallFace[];
  /** Todas as paredes do percurso. */
  readonly wallIds: ReadonlySet<string>;
  readonly virtualBoundaryIds: ReadonlySet<string>;
  /** Verdadeiro se envolve um espaço. Vale pelos eixos, mesmo quando a espessura consome o espaço. */
  readonly isInner: boolean;
  /** Falso se alguma parede do contorno tem um erro: as medidas dele não valem. */
  readonly isReliable: boolean;
}

export interface Junction {
  readonly point: Point;
  readonly wallIds: readonly string[];
}

export interface WallGeometry {
  /** Falso quando o cálculo não foi feito. Nesse caso, `issues` traz o motivo. */
  readonly isComplete: boolean;
  readonly junctions: readonly Junction[];
  readonly contours: readonly Contour[];
  /** Corpo de cada parede em planta. Vazio quando há erro entre paredes ou o cálculo não foi feito. */
  readonly bodies: readonly WallShape[];
  readonly issues: readonly Issue[];
}

/** Resultado sem cálculo, por causa de `issues`. */
export const incompleteGeometry = (issues: readonly Issue[]): WallGeometry => ({
  isComplete: false,
  junctions: [],
  contours: [],
  bodies: [],
  issues,
});

/**
 * Espera paredes com identificadores únicos e já aprovadas por `checkWalls`. O resultado não depende da
 * ordem de `walls` (FR-120).
 */
export function deriveWallGeometry(walls: readonly WallPlan[]): WallGeometry {
  const axes = walls.map(axisOf).sort((a, b) => (a.wallId < b.wallId ? -1 : 1));
  const conflicts = new WallConflicts();
  const nodes = findNodes(axes, conflicts);
  if (!nodes)
    return incompleteGeometry([
      createIssue({
        code: "limit.exceeded",
        entity: "project",
        field: "walls",
        details: { maximum: MAX_JUNCTIONS },
      }),
    ]);

  const contours = walkFaces(nodes).map((path) => ({
    path,
    ...edgesOfPath(path, conflicts),
  }));
  findInvasions(
    contours.map(({ edges }) => edges),
    conflicts,
  );
  return {
    isComplete: true,
    junctions: nodes.filter(isJunction).map(toJunction).sort(compareJunctions),
    contours: contours.map(({ path, edges, faces }) => ({
      edges,
      faces,
      wallIds: new Set(path.map(({ axis }) => axis.wallId)),
      virtualBoundaryIds: new Set<string>(),
      isInner: signedArea(path.map(({ to }) => to.point)) > AREA_EPSILON_MM2,
      isReliable: !path.some(({ axis }) => conflicts.involves(axis.wallId)),
    })),
    // Com erro entre paredes, os cantos não descrevem corpos válidos.
    bodies: conflicts.issues.length === 0 ? shapeWalls(axes, nodes) : [],
    issues: conflicts.issues,
  };
}

export const polygonOf = ({ edges }: Contour): Polygon =>
  edges.map(({ start }) => start);

const isJunction = ({ axes }: Node): boolean => axes.length > 1;

const toJunction = ({ point, axes }: Node): Junction => ({
  point,
  wallIds: axes.map(({ wallId }) => wallId).sort(),
});

const compareJunctions = (a: Junction, b: Junction): number =>
  a.point.x - b.point.x || a.point.y - b.point.y;

/** Cada trecho de face entra em um único contorno. */
function walkFaces(nodes: readonly Node[]): Ray[][] {
  const visited = new Set<Ray>();
  return nodes
    .flatMap(({ rays }) => rays)
    .flatMap((first) => {
      const path: Ray[] = [];
      for (let ray = first; !visited.has(ray); ray = nextOf(ray)) {
        visited.add(ray);
        path.push(ray);
      }
      return path.length > 0 ? [path] : [];
    });
}

/** Chegando a um nó, a face continua na primeira parede no sentido horário. */
function nextOf({ reverse, to: { rays } }: Ray): Ray {
  const next = rays.at(rays.indexOf(reverse) - 1);
  if (!next) throw new Error("Todo trecho precisa sair de um nó");
  return next;
}

const isSameFace = (a: Ray, b: Ray): boolean =>
  a.axis === b.axis && a.side === b.side;

function edgesOfPath(
  path: readonly Ray[],
  conflicts: WallConflicts,
): { edges: WallEdge[]; faces: WallFace[] } {
  // Uma parede ligada do outro lado não divide esta face.
  const faces = path.filter(
    (ray, index) => !isSameFace(ray, cyclic(path, index - 1)),
  );
  const turns = faces.map((face, index) => {
    const next = cyclic(faces, index + 1);
    return turnBetween(lastRayOf(path, face), next, conflicts);
  });
  const present = new Map<string, WallFace>();
  const edges = faces.flatMap((face, index) => {
    const start = cyclic(turns, index - 1).at(-1);
    const [end, stepEnd] = cyclic(turns, index);
    if (!start) return [];
    const previous = cyclic(faces, index - 1).axis;
    const next = cyclic(faces, index + 1).axis;
    const edges: WallEdge[] = [];
    const lengthMm = dot(subtract(end, start), face.direction);
    const { side } = face;
    const { wallId } = face.axis;

    if (Math.abs(lengthMm) > COMPUTATION_EPSILON_MM)
      present.set(`${side}:${wallId}`, { wallId, side });
    if (lengthMm > COMPUTATION_EPSILON_MM)
      edges.push({
        kind: "face",
        wallId,
        side,
        start,
        end,
        lengthMm,
      });
    else if (lengthMm < -COMPUTATION_EPSILON_MM)
      conflicts.add(
        "wall.body_overlap",
        overlappingOver(face.axis, previous, next),
      );

    if (stepEnd)
      edges.push({
        kind: "free-end",
        wallId: thickerOf(face.axis, next).wallId,
        side: null,
        start: end,
        end: stepEnd,
        lengthMm: distanceBetween(end, stepEnd),
      });
    return edges;
  });
  return { edges, faces: [...present.values()] };
}

/** Último trecho da face que começa em `face`, seguindo reto pelas junções do outro lado. */
function lastRayOf(path: readonly Ray[], face: Ray): Ray {
  let index = path.indexOf(face);
  while (isSameFace(cyclic(path, index + 1), face)) index += 1;
  return cyclic(path, index);
}

/** A face sumiu entre dois corpos: as vizinhas se invadem ou, se forem a própria parede, uma delas e esta. */
const overlappingOver = (face: Axis, previous: Axis, next: Axis): string[] =>
  previous === face || next === face || previous === next
    ? [face.wallId, previous.wallId, next.wallId]
    : [previous.wallId, next.wallId];

const thickerOf = (a: Axis, b: Axis): Axis => {
  const difference = a.halfThicknessMm - b.halfThicknessMm;
  if (difference === 0) return a.wallId < b.wallId ? a : b;
  return difference > 0 ? a : b;
};

function cyclic<T>(items: readonly T[], index: number): T {
  const item = items.at(index % items.length);
  if (item === undefined) throw new Error("A lista não pode estar vazia");
  return item;
}

/** Lado de contorno com as faixas que ele ocupa. */
interface Side {
  readonly edge: WallEdge;
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

/**
 * Corpos que se invadem sem um encontro entre os eixos. No pior caso compara todos os pares de lados,
 * mas a ordem em X descarta quase todos.
 */
function findInvasions(
  contours: readonly (readonly WallEdge[])[],
  conflicts: WallConflicts,
): void {
  const sides = contours
    .flat()
    // Um lado de até 1 mm não tem direção.
    .filter(({ lengthMm }) => lengthMm > COINCIDENCE_TOLERANCE_MM)
    .map((edge): Side => ({
      edge,
      minX: Math.min(edge.start.x, edge.end.x),
      maxX: Math.max(edge.start.x, edge.end.x),
      minY: Math.min(edge.start.y, edge.end.y),
      maxY: Math.max(edge.start.y, edge.end.y),
    }))
    .sort((a, b) => a.minX - b.minX);

  for (const [index, a] of sides.entries()) {
    for (let j = index + 1; j < sides.length; j += 1) {
      const b = sides[j];
      if (!b || b.minX > a.maxX) break;
      const wallIds = [a.edge.wallId, b.edge.wallId] as const;
      if (wallIds[0] === wallIds[1] || conflicts.hasBetween(...wallIds))
        continue;
      if (a.minY <= b.maxY && b.minY <= a.maxY && areInvading(a.edge, b.edge))
        conflicts.add("wall.body_overlap", wallIds);
    }
  }
}

function areInvading(a: WallEdge, b: WallEdge): boolean {
  const { kind } = relateSegments(a, b);
  switch (kind) {
    case "crossing":
      return true;
    case "overlap":
    case "coincident":
      // No mesmo sentido, os corpos estão do mesmo lado. Em sentidos opostos, as paredes só se encostam.
      return dot(along(a), along(b)) > 0;
    default:
      return false;
  }
}

const along = ({ start, end }: Segment) => subtract(end, start);
