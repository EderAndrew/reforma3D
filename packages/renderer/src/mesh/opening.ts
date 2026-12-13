import type { Analysis } from "@repo/geometry/analysis";
import { COMPUTATION_EPSILON_MM } from "@repo/geometry/limits";
import type { OpeningType, Project, Wall } from "@repo/geometry/project";
import type { Point, Polygon, Segment } from "@repo/geometry/shapes";
import type { SceneOrigin } from "../coordinates.ts";
import {
  buildPartMesh,
  type PartIdentity,
  type PartMeshResult,
  type PartSource,
} from "./part-mesh.ts";
import { horizontal } from "./polygon.ts";
import { type FaceOpening, wallFaceTriangles } from "./wall-face.ts";

/**
 * Vãos (FR-060 a FR-063, R-03). A posição em cada face vem de `deductions[].start` e `end`: aqui ela só é ligada de
 * uma face à outra. Onde o vão toca uma extremidade, uma junção, a base, o topo ou outro vão, não há parede, e por
 * isso nenhuma superfície é gerada dos dois lados (EC-27 a EC-29).
 */

/** Origem de tudo o que um vão gera. O tipo é preservado (FR-063). */
type OpeningOrigin = Extract<
  PartIdentity,
  { readonly origin: { readonly openingId: string } }
>["origin"];

type Surface = Analysis["surfaces"][number];

/** Borda do vão: onde ele corta cada face, e a posição no eixo da parede. */
interface Station {
  readonly offsetMm: number;
  readonly left: Point;
  readonly right: Point;
}

/** Elevações em mm, a partir do piso. `from` é a borda mais próxima do início da parede. */
export interface WallOpening {
  readonly id: string;
  readonly type: OpeningType;
  readonly bottomMm: number;
  readonly topMm: number;
  readonly from: Station;
  readonly to: Station;
  /** Trecho em cada superfície. Mais de um por lado quando um limite virtual divide a face (EC-30). */
  readonly onSurfaces: readonly {
    readonly surface: Surface;
    readonly start: Point;
    readonly end: Point;
  }[];
}

/**
 * Vãos da parede, em ordem de identificador. `null` quando um deles não tem medidas, ou não corta as duas faces,
 * o que só é possível em um vão de até 1 mm dentro de uma junção.
 */
export function openingsOf(
  wall: Wall,
  { openings }: Pick<Analysis, "openings">,
): WallOpening[] | null {
  const result: WallOpening[] = [];
  for (const opening of openings) {
    if (opening.wallId !== wall.id) continue;
    if (!opening.available) return null;
    const { id, type, offsetMm, widthMm, heightMm, elevationMm, deductions } =
      opening;
    const left = endsOn("left", wall, deductions);
    const right = endsOn("right", wall, deductions);
    if (!left || !right) return null;
    const bottomMm = wall.baseElevation.value + elevationMm;
    result.push({
      id,
      type,
      bottomMm,
      topMm: bottomMm + heightMm,
      from: { offsetMm, left: left.from, right: right.from },
      to: { offsetMm: offsetMm + widthMm, left: left.to, right: right.to },
      onSurfaces: deductions,
    });
  }
  return result.sort((a, b) => (a.id < b.id ? -1 : 1));
}

/** Pontos extremos do vão em um lado da parede, no sentido dela. */
function endsOn(
  side: "left" | "right",
  { start, end }: Wall,
  stretches: WallOpening["onSurfaces"],
): { from: Point; to: Point } | null {
  const axis = {
    x: end.value.x - start.value.x,
    y: end.value.y - start.value.y,
  };
  const points = stretches
    .filter(({ surface }) => surface.side === side)
    .flatMap((stretch) => [stretch.start, stretch.end])
    .sort((a, b) => (a.x - b.x) * axis.x + (a.y - b.y) * axis.y);
  const [from, to] = [points[0], points.at(-1)];
  return from && to ? { from, to } : null;
}

/** Laterais, verga e peitoril de um vão. `siblings` são todos os da parede, e `outlines`, os corpos dela. */
export function openingParts(
  wall: Wall,
  opening: WallOpening,
  siblings: readonly WallOpening[],
  outlines: readonly (readonly Segment[])[],
  origin: SceneOrigin,
): PartSource[] {
  const { from, to, bottomMm, topMm } = opening;
  const baseMm = wall.baseElevation.value;
  const identity = originOf(wall.id, opening);
  const others = siblings.filter((other) => other !== opening);
  const jamb = (side: Segment, touching: readonly WallOpening[]) =>
    wallFaceTriangles(
      {
        ...side,
        baseMm: bottomMm,
        topMm,
        openings: [
          // Na ponta da parede, quem está ali é a extremidade ou o contato, que também perde o vão.
          ...outlines.flat().flatMap((edge) => {
            const shared = commonStretch(side, edge);
            return shared ? [{ ...shared, bottomMm, topMm }] : [];
          }),
          ...touching.map((other) => ({
            ...side,
            bottomMm: other.bottomMm,
            topMm: other.topMm,
          })),
        ],
      },
      origin,
    );
  const level = (elevationMm: number, facing: "up" | "down") => {
    const touching = others.filter(({ bottomMm: lower, topMm: upper }) =>
      isSame(facing === "down" ? lower : upper, elevationMm),
    );
    return freeStretches(from, to, touching).flatMap(([a, b]) =>
      horizontal(quad(a, b), elevationMm, facing, origin),
    );
  };

  return [
    {
      role: "jamb",
      origin: identity,
      triangles: jamb(
        { start: from.right, end: from.left },
        others.filter((other) => isSame(other.to.offsetMm, from.offsetMm)),
      ),
    },
    {
      role: "jamb",
      origin: identity,
      triangles: jamb(
        { start: to.left, end: to.right },
        others.filter((other) => isSame(other.from.offsetMm, to.offsetMm)),
      ),
    },
    {
      role: "head",
      origin: identity,
      triangles: reachesTop(wall, opening) ? [] : level(topMm, "down"),
    },
    {
      role: "sill",
      origin: identity,
      triangles: isSame(bottomMm, baseMm) ? [] : level(bottomMm, "up"),
    },
  ];
}

export const reachesTop = (
  { baseElevation, height }: Wall,
  { topMm }: WallOpening,
): boolean =>
  topMm >= baseElevation.value + height.value - COMPUTATION_EPSILON_MM;

export const reachesBase = (
  { baseElevation }: Wall,
  { bottomMm }: WallOpening,
): boolean => isSame(bottomMm, baseElevation.value);

/** Porta ou passagem de parede que toca o piso (FR-044). */
export const hasThreshold = (wall: Wall, opening: WallOpening): boolean =>
  opening.type !== "window" &&
  isSame(wall.baseElevation.value, 0) &&
  reachesBase(wall, opening);

/** Vãos que encostam em um lado transversal do corpo, como uma extremidade livre ou um contato. */
export function openingsAcross(
  edge: Segment,
  openings: readonly WallOpening[],
): FaceOpening[] {
  return openings.flatMap(({ from, to, bottomMm, topMm }) =>
    [from, to].flatMap(({ left, right }) => {
      const shared = commonStretch(edge, { start: left, end: right });
      return shared ? [{ ...shared, bottomMm, topMm }] : [];
    }),
  );
}

/**
 * O que sobra do corpo, em planta, fora dos vãos indicados, que não podem se sobrepor. Cada vão atravessa a parede
 * de uma face à outra, e por isso os pedaços são trechos do próprio contorno. `outline` é anti-horário: passa pela
 * face direita no sentido da parede e volta pela esquerda.
 */
export function planWithout(
  outline: Analysis["wallBodies"][number]["outline"],
  openings: readonly WallOpening[],
): Polygon[] {
  const own = openings
    .filter(({ onSurfaces }) =>
      outline.some(
        (edge) =>
          edge.kind === "surface" &&
          onSurfaces.some(({ surface }) => surface === edge.surface),
      ),
    )
    .sort((a, b) => a.from.offsetMm - b.from.offsetMm);
  const first = own[0];
  const last = own.at(-1);
  if (!first || !last) return [outline.map(({ start }) => start)];
  return [
    along(outline, first.from.left, first.from.right),
    ...own.slice(1).map((next, index) => {
      const previous = own[index] ?? first;
      return [
        ...along(outline, previous.to.right, next.from.right),
        ...along(outline, next.from.left, previous.to.left),
      ];
    }),
    along(outline, last.to.right, last.to.left),
  ];
}

/**
 * Soleiras de toda a casa, data-model.md `HouseScene.thresholds`: um trecho por porta ou passagem de parede que toca
 * o piso, em ordem de identificador, entre as duas faces (FR-044, R-05). Não compõe a área de nenhum ambiente.
 */
export function buildThresholdMesh(
  { walls }: Project,
  analysis: Pick<Analysis, "openings">,
  origin: SceneOrigin,
  maxTriangles: number,
): PartMeshResult {
  const found: { readonly wallId: string; readonly opening: WallOpening }[] =
    [];
  for (const wall of walls) {
    const openings = openingsOf(wall, analysis);
    if (!openings) return { ok: false, reason: "generation-failed" };
    for (const opening of openings)
      if (hasThreshold(wall, opening)) found.push({ wallId: wall.id, opening });
  }
  const parts = found
    .sort((a, b) => (a.opening.id < b.opening.id ? -1 : 1))
    .map(({ wallId, opening }): PartSource => ({
      role: "threshold",
      origin: originOf(wallId, opening),
      triangles: horizontal(quad(opening.from, opening.to), 0, "up", origin),
    }));
  return buildPartMesh(parts, maxTriangles);
}

export const originOf = (
  wallId: string,
  { id, type }: WallOpening,
): OpeningOrigin => ({
  wallId,
  openingId: id,
  openingType: type,
});

const isSame = (a: number, b: number): boolean =>
  Math.abs(a - b) <= COMPUTATION_EPSILON_MM;

/** Retângulo em planta entre duas bordas, no sentido anti-horário. */
const quad = (
  from: Station,
  to: Station,
): (readonly [Point, Point, Point])[] => [
  [from.right, to.right, to.left],
  [from.right, to.left, from.left],
];

/** O que sobra entre duas bordas fora dos vãos que encostam na mesma elevação. */
function freeStretches(
  from: Station,
  to: Station,
  taken: readonly Pick<WallOpening, "from" | "to">[],
): (readonly [Station, Station])[] {
  const free: (readonly [Station, Station])[] = [];
  let cursor = from;
  for (const next of taken.toSorted(
    (a, b) => a.from.offsetMm - b.from.offsetMm,
  )) {
    const limit = next.from.offsetMm < to.offsetMm ? next.from : to;
    if (limit.offsetMm - cursor.offsetMm > COMPUTATION_EPSILON_MM)
      free.push([cursor, limit]);
    if (next.to.offsetMm > cursor.offsetMm) cursor = next.to;
  }
  if (to.offsetMm - cursor.offsetMm > COMPUTATION_EPSILON_MM)
    free.push([cursor, to]);
  return free;
}

/** Parte de `on` ocupada por `other`, quando os dois estão na mesma reta. `null` sem trecho comum. */
function commonStretch(on: Segment, other: Segment): Segment | null {
  const { start, end } = on;
  const lengthMm = Math.hypot(end.x - start.x, end.y - start.y);
  const unit = {
    x: (end.x - start.x) / lengthMm,
    y: (end.y - start.y) / lengthMm,
  };
  const awayOf = ({ x, y }: Point) =>
    Math.abs(unit.x * (y - start.y) - unit.y * (x - start.x));
  if (
    awayOf(other.start) > COMPUTATION_EPSILON_MM ||
    awayOf(other.end) > COMPUTATION_EPSILON_MM
  )
    return null;
  const placed = [on.start, on.end, other.start, other.end].map((point) => ({
    point,
    offsetMm: unit.x * (point.x - start.x) + unit.y * (point.y - start.y),
  }));
  const [a, b, c, d] = placed;
  if (!a || !b || !c || !d) return null;
  const [low, high] = c.offsetMm <= d.offsetMm ? [c, d] : [d, c];
  const from = low.offsetMm > a.offsetMm ? low : a;
  const to = high.offsetMm < b.offsetMm ? high : b;
  return to.offsetMm - from.offsetMm > COMPUTATION_EPSILON_MM
    ? { start: from.point, end: to.point }
    : null;
}

/** Posição no contorno: lado mais próximo e fração percorrida dele. */
function positionOn(outline: readonly Segment[], point: Point): number {
  return outline.reduce(
    (best, { start, end }, index) => {
      const [dx, dy] = [end.x - start.x, end.y - start.y];
      const ratio = Math.min(
        1,
        Math.max(
          0,
          ((point.x - start.x) * dx + (point.y - start.y) * dy) /
            (dx * dx + dy * dy),
        ),
      );
      const distanceMm = Math.hypot(
        start.x + dx * ratio - point.x,
        start.y + dy * ratio - point.y,
      );
      return distanceMm < best.distanceMm
        ? { position: index + ratio, distanceMm }
        : best;
    },
    { position: 0, distanceMm: Infinity },
  ).position;
}

/** Contorno de `from` até `to`, no sentido dele, com os vértices do caminho. */
function along(outline: readonly Segment[], from: Point, to: Point): Point[] {
  // Dois vãos encostados têm a mesma borda: sem isto, um erro de arredondamento daria a volta inteira.
  if (Math.hypot(to.x - from.x, to.y - from.y) <= COMPUTATION_EPSILON_MM)
    return [from];
  const count = outline.length;
  const start = positionOn(outline, from);
  const lengthInSides = (positionOn(outline, to) - start + count) % count;
  const points = [from];
  for (
    let vertex = Math.floor(start) + 1;
    vertex - start < lengthInSides;
    vertex += 1
  ) {
    const corner = outline[vertex % count];
    if (corner) points.push(corner.start);
  }
  return [...points, to];
}
