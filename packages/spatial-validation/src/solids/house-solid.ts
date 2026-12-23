import type { Analysis } from "@repo/geometry/analysis";
import type { Project, Wall } from "@repo/geometry/project";
import type { Point, Polygon } from "@repo/geometry/shapes";
import { type Face, faceOf } from "../planar/contact.ts";
import { type Axis, slabOf, type Stretch } from "../planar/escape.ts";
import { at, type Extent, type Piece, pieceOf } from "../planar/piece.ts";
import { convexPieces } from "../planar/pieces.ts";
import type { ElementRef } from "../report.ts";

/** A casa em peças: cada parede sem os vãos, e os vãos (SPEC-006, FR-013, FR-014, R-05). Limites virtuais não entram. */

/** Um trecho sólido da parede, com a altura dele. */
export type WallStretch = Stretch & Extent;

export interface WallSolid {
  readonly wallId: string;
  /** Sem os vãos. */
  readonly pieces: readonly Piece[];
  /** Os lados do contorno original e os batentes dos vãos. */
  readonly sides: readonly Face[];
  /** As mesmas peças antes do corte, para "quanto afastar". */
  readonly stretches: readonly WallStretch[];
}

export interface OpeningSolid {
  readonly id: string;
  readonly type: Project["openings"][number]["type"];
  readonly wallId: string;
  /** O espaço tirado da parede. */
  readonly pieces: readonly Piece[];
  /** As mesmas peças antes do corte. */
  readonly stretches: readonly WallStretch[];
  /** O eixo da parede e, nele, onde o vão começa. */
  readonly axis: Axis;
  readonly fromMm: number;
  readonly widthMm: number;
  /** As alturas do vão, já contadas da base da parede (EC-26). */
  readonly baseMm: number;
  readonly topMm: number;
}

export interface HouseSolid {
  /** Uma vez cada, mesmo entre dois ambientes, na ordem do projeto. */
  readonly walls: readonly WallSolid[];
  readonly openings: readonly OpeningSolid[];
  /** Paredes e vãos que não puderam ser representados (FR-181). */
  readonly unanalyzed: readonly ElementRef[];
}

/** Enquanto a análise da casa for a mesma referência, nada é calculado de novo (R-10). */
const cache = new WeakMap<Analysis, HouseSolid>();

type AvailableOpening = Extract<
  Analysis["openings"][number],
  { available: true }
>;

export function houseSolid(project: Project, analysis: Analysis): HouseSolid {
  const known = cache.get(analysis);
  if (known) return known;
  const bodies = new Map(
    analysis.wallBodies.map((body) => [body.wallId, body.outline]),
  );
  const openingsByWall = Map.groupBy(analysis.openings, ({ wallId }) => wallId);
  const walls: WallSolid[] = [];
  const openings: OpeningSolid[] = [];
  const unanalyzed: ElementRef[] = [];
  const openingRef = ({ id }: { readonly id: string }): ElementRef => ({
    entity: "opening",
    id,
  });
  for (const wall of project.walls) {
    const own = openingsByWall.get(wall.id) ?? [];
    const outline = bodies.get(wall.id)?.map(({ start }) => start) ?? [];
    const cores = convexPieces(outline);
    const axis = axisOf(wall);
    if (!cores || !axis) {
      unanalyzed.push({ entity: "wall", id: wall.id }, ...own.map(openingRef));
      continue;
    }
    const baseMm = wall.baseElevation.value;
    const holes = own.filter(
      (opening): opening is AvailableOpening => opening.available,
    );
    unanalyzed.push(
      ...own.filter(({ available }) => !available).map(openingRef),
    );
    walls.push(
      wallSolid(wall.id, outline, cores, axis, holes, {
        baseMm,
        topMm: baseMm + wall.height.value,
      }),
    );
    openings.push(
      ...holes.map((hole) => openingSolid(hole, cores, axis, baseMm)),
    );
  }
  const house = { walls, openings, unanalyzed };
  cache.set(analysis, house);
  return house;
}

function axisOf({ start, end }: Wall): Axis | null {
  const [dx, dy] = [end.value.x - start.value.x, end.value.y - start.value.y];
  const length = Math.hypot(dx, dy);
  return length > 0
    ? { origin: start.value, dx: dx / length, dy: dy / length }
    : null;
}

/** A altura de um vão conta a partir da base da parede (EC-26). */
function heightsOf(opening: AvailableOpening, wallBaseMm: number): Extent {
  const baseMm = wallBaseMm + opening.elevationMm;
  return { baseMm, topMm: baseMm + opening.heightMm };
}

function openingSolid(
  opening: AvailableOpening,
  cores: readonly Polygon[],
  axis: Axis,
  wallBaseMm: number,
): OpeningSolid {
  const { id, type, wallId, offsetMm, widthMm } = opening;
  const span = { axis, fromMm: offsetMm, toMm: offsetMm + widthMm };
  const heights = heightsOf(opening, wallBaseMm);
  const stretches = cores.map((core): WallStretch => ({
    core,
    ...span,
    ...heights,
  }));
  return {
    id,
    type,
    wallId,
    stretches,
    axis,
    fromMm: offsetMm,
    widthMm,
    ...heights,
    pieces: stretches.flatMap((stretch) => piecesOf(stretch, heights)),
  };
}

function piecesOf(stretch: Stretch, heights: Extent): readonly Piece[] {
  const slab = slabOf(stretch);
  return slab.length >= 3 ? [pieceOf(slab, heights)] : [];
}

/** O que sobra de `whole` fora das alturas tiradas. */
function cut(whole: Extent, holes: readonly Extent[]): readonly Extent[] {
  let rest: readonly Extent[] = [whole];
  for (const hole of holes)
    rest = rest.flatMap(({ baseMm, topMm }) =>
      [
        { baseMm, topMm: Math.min(topMm, hole.baseMm) },
        { baseMm: Math.max(baseMm, hole.topMm), topMm },
      ].filter((part) => part.topMm > part.baseMm),
    );
  return rest;
}

function wallSolid(
  wallId: string,
  outline: Polygon,
  cores: readonly Polygon[],
  axis: Axis,
  holes: readonly AvailableOpening[],
  whole: Extent,
): WallSolid {
  const borders = [
    ...new Set(
      holes.flatMap(({ offsetMm, widthMm }) => [offsetMm, offsetMm + widthMm]),
    ),
  ].sort((a, b) => a - b);
  const ends = [-Infinity, ...borders, Infinity];
  // Entre duas bordas, as alturas sólidas são as mesmas.
  const spans = ends.slice(1).map((toMm, i) => {
    const fromMm = ends[i] ?? -Infinity;
    const covering = holes.filter(
      ({ offsetMm, widthMm }) =>
        offsetMm <= fromMm && offsetMm + widthMm >= toMm,
    );
    return {
      fromMm,
      toMm,
      heights: cut(
        whole,
        covering.map((hole) => heightsOf(hole, whole.baseMm)),
      ),
    };
  });

  const stretches = spans.flatMap(({ fromMm, toMm, heights }) =>
    heights.flatMap((height) =>
      cores.map((core): WallStretch => ({
        core,
        axis,
        fromMm,
        toMm,
        ...height,
      })),
    ),
  );
  const pieces = stretches.flatMap((stretch) => piecesOf(stretch, stretch));

  const position = ({ x, y }: Point) =>
    (x - axis.origin.x) * axis.dx + (y - axis.origin.y) * axis.dy;
  const sides: Face[] = [];
  const add = (from: Point, to: Point, heights: readonly Extent[]) => {
    for (const height of heights) {
      const face = faceOf(from, to, height);
      if (face) sides.push(face);
    }
  };
  for (const [i, from] of outline.entries()) {
    const to = at(outline, i + 1);
    const [a, b] = [position(from), position(to)];
    if (a === b) {
      add(from, to, spans.find(({ toMm }) => a <= toMm)?.heights ?? []);
      continue;
    }
    for (const { fromMm, toMm, heights } of spans) {
      const low = Math.max(fromMm, Math.min(a, b));
      const high = Math.min(toMm, Math.max(a, b));
      if (high - low <= 1e-6) continue;
      const point = (u: number) => {
        const t = (u - a) / (b - a);
        return {
          x: from.x + (to.x - from.x) * t,
          y: from.y + (to.y - from.y) * t,
        };
      };
      // No sentido do lado, para a normal continuar para fora.
      add(point(a < b ? low : high), point(a < b ? high : low), heights);
    }
  }
  // Batentes: num corte, o que é sólido de um lado e vazio do outro.
  for (const [i, border] of borders.entries()) {
    const [before, after] = [spans[i], spans[i + 1]];
    if (!before || !after) continue;
    for (const core of cores) {
      const section = sectionOf(core, axis, position, border);
      if (!section) continue;
      const [low, high] = section;
      // Voltado para +eixo, o contorno anda para +normal. Voltado para −eixo, o contrário.
      add(low, high, without(before.heights, after.heights));
      add(high, low, without(after.heights, before.heights));
    }
  }
  return { wallId, pieces, sides, stretches };
}

const without = (heights: readonly Extent[], other: readonly Extent[]) =>
  heights.flatMap((height) => cut(height, other));

/** O corte de uma peça convexa na posição `u`, do ponto mais à direita do eixo ao mais à esquerda. */
function sectionOf(
  core: Polygon,
  axis: Axis,
  position: (point: Point) => number,
  u: number,
): readonly [Point, Point] | null {
  const found: Point[] = [];
  for (const [i, from] of core.entries()) {
    const to = at(core, i + 1);
    const [a, b] = [position(from) - u, position(to) - u];
    if (a < 0 === b < 0) continue;
    const t = a / (a - b);
    found.push({
      x: from.x + (to.x - from.x) * t,
      y: from.y + (to.y - from.y) * t,
    });
  }
  const leftward = ({ x, y }: Point) => y * axis.dx - x * axis.dy;
  const [first, second] = found.sort((p, q) => leftward(p) - leftward(q));
  return first && second ? [first, second] : null;
}
