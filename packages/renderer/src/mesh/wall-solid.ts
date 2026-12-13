import type { Analysis } from "@repo/geometry/analysis";
import { COMPUTATION_EPSILON_MM } from "@repo/geometry/limits";
import type { Project, Wall } from "@repo/geometry/project";
import type { Point, Segment } from "@repo/geometry/shapes";
import { type SceneOrigin, type ScenePoint, toScene } from "../coordinates.ts";
import { joineryParts } from "./joinery.ts";
import {
  hasThreshold,
  openingParts,
  openingsAcross,
  openingsOf,
  planWithout,
  reachesBase,
  reachesTop,
  type WallOpening,
} from "./opening.ts";
import { skippedVertices, splitAtPoints } from "./seams.ts";
import { type Outward, outwardOf } from "./outward.ts";
import {
  buildPartMesh,
  countTriangles,
  type FailureReason,
  type PartMesh,
  type PartSource,
} from "./part-mesh.ts";
import { horizontal, triangulate } from "./polygon.ts";
import {
  type FaceOpening,
  freeIntervals,
  verticalQuad,
  wallFaceTriangles,
} from "./wall-face.ts";

/**
 * Sólido de cada parede, a partir dos corpos da análise (FR-030 a FR-036, R-02, ADR-0008). A forma em planta, as
 * superfícies, os contatos e a posição dos vãos vêm do Geometry Core: aqui só entram a altura e a base de cada
 * parede.
 */

/** Contato com uma vizinha. Só aparece quando ela está oculta. */
export interface ContactMesh extends PartMesh {
  readonly neighborId: string;
}

/** data-model.md `WallMesh`. */
export interface WallMesh {
  readonly wallId: string;
  /** Delimita a casa, e por isso pode ser ocultada (R-06). */
  readonly isExternal: boolean;
  /** Só nas externas. */
  readonly outward: Outward | null;
  /**
   * Faces, extremidades livres, topo, superfícies dos vãos, partes expostas dos contatos e, com base acima de zero,
   * a de baixo.
   */
  readonly solid: PartMesh;
  /** Um por vizinha, com o contato que ela cobre, em ordem de identificador. */
  readonly contacts: readonly ContactMesh[];
  /** Marca no piso, sem as soleiras, para quando a própria parede está oculta. */
  readonly footprint: PartMesh;
  /** Um trecho por porta ou janela. `null` sem nenhuma. */
  readonly frames: PartMesh | null;
  /** Um trecho por janela. `null` sem nenhuma. */
  readonly glass: PartMesh | null;
}

export type WallMeshesResult =
  | {
      readonly ok: true;
      /** Um por parede, em ordem de identificador. */
      readonly walls: readonly WallMesh[];
      readonly triangleCount: number;
    }
  | { readonly ok: false; readonly reason: FailureReason };

type Body = Analysis["wallBodies"][number];
type BodyEdge = Body["outline"][number];

/** Parede com os seus vãos. */
interface WallInput {
  readonly wall: Wall;
  readonly openings: readonly WallOpening[];
}

interface WallParts {
  readonly wallId: string;
  readonly outward: Outward | null;
  readonly solid: readonly PartSource[];
  readonly contacts: ReadonlyMap<string, readonly PartSource[]>;
  readonly footprint: readonly PartSource[];
  readonly frames: readonly PartSource[];
  readonly glass: readonly PartSource[];
}

/**
 * Espera o projeto e a análise que `openProject` devolveu. O total de triângulos é conferido antes de montar
 * qualquer malha (SEC-002), e uma falha nunca devolve só parte das paredes.
 */
export function buildWallMeshes(
  { walls }: Project,
  analysis: Analysis,
  origin: SceneOrigin,
  maxTriangles: number,
): WallMeshesResult {
  const inputs = new Map<string, WallInput>();
  for (const wall of walls) {
    const openings = openingsOf(wall, analysis);
    if (!openings) return { ok: false, reason: "generation-failed" };
    inputs.set(wall.id, { wall, openings });
  }
  const bodiesByWall = Map.groupBy(analysis.wallBodies, ({ wallId }) => wallId);
  const surfacesByWall = Map.groupBy(analysis.surfaces, ({ wallId }) => wallId);
  const allParts: WallParts[] = [];
  for (const [id, input] of [...inputs].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const parts = partsOf(input, bodiesByWall.get(id) ?? [], inputs, origin);
    if (!parts) return { ok: false, reason: "generation-failed" };
    allParts.push({
      ...parts,
      outward: outwardOf(input.wall, surfacesByWall.get(id) ?? [], origin),
    });
  }

  const triangleCount = allParts.reduce(
    (sum, { solid, contacts, footprint, frames, glass }) =>
      sum +
      [solid, [...contacts.values()].flat(), footprint, frames, glass].reduce(
        (own, parts) => own + countTriangles(parts),
        0,
      ),
    0,
  );
  if (triangleCount > maxTriangles) return { ok: false, reason: "too-complex" };

  const meshes: WallMesh[] = [];
  for (const parts of allParts) {
    const solid = buildPartMesh(parts.solid, maxTriangles);
    const footprint = buildPartMesh(parts.footprint, maxTriangles);
    const frames = buildPartMesh(parts.frames, maxTriangles);
    const glass = buildPartMesh(parts.glass, maxTriangles);
    if (!solid.ok) return solid;
    if (!footprint.ok) return footprint;
    if (!frames.ok) return frames;
    if (!glass.ok) return glass;
    const contacts: ContactMesh[] = [];
    for (const [neighborId, sources] of [...parts.contacts].sort(([a], [b]) =>
      a < b ? -1 : 1,
    )) {
      const contact = buildPartMesh(sources, maxTriangles);
      if (!contact.ok) return contact;
      contacts.push({ neighborId, ...contact.mesh });
    }
    meshes.push({
      wallId: parts.wallId,
      isExternal: parts.outward !== null,
      outward: parts.outward,
      solid: solid.mesh,
      contacts,
      footprint: footprint.mesh,
      frames: parts.frames.length > 0 ? frames.mesh : null,
      glass: parts.glass.length > 0 ? glass.mesh : null,
    });
  }
  return { ok: true, walls: meshes, triangleCount };
}

/** `null` quando falta o corpo da parede, uma vizinha, ou o topo não pode ser triangulado. */
function partsOf(
  { wall, openings }: WallInput,
  bodies: readonly Body[],
  inputs: ReadonlyMap<string, WallInput>,
  origin: SceneOrigin,
): Omit<WallParts, "outward"> | null {
  if (bodies.length === 0) return null;
  const { bottomMm, topMm } = elevationsOf(wall);
  const own = { wallId: wall.id };
  const solid: PartSource[] = [];
  const footprint: PartSource[] = [];
  const contacts = new Map<string, PartSource[]>();

  for (const { outline } of bodies) {
    const firstPart = solid.length;
    for (const edge of outline) {
      if (edge.kind === "surface") {
        const part = surfacePart(edge, { wall, openings }, origin);
        if (!part) return null;
        solid.push(part);
        continue;
      }
      const neighbor = inputs.get(edge.wallId);
      if (!neighbor) return null;
      const identity = {
        role: "contact",
        origin: { wallId: wall.id, neighborId: neighbor.wall.id },
      } as const;
      const { exposed, hidden } = contactTriangles(
        edge,
        { wall, openings },
        neighbor,
        origin,
      );
      if (exposed.length > 0) solid.push({ ...identity, triangles: exposed });
      if (hidden.length > 0)
        contacts.set(neighbor.wall.id, [
          ...(contacts.get(neighbor.wall.id) ?? []),
          { ...identity, triangles: hidden },
        ]);
    }

    // Cantos das faces, pontas e contatos deste corpo, para o topo e o baixo encontrarem neles.
    const rim = solid
      .slice(firstPart)
      .flatMap(({ triangles }) => triangles.flat());
    const level = (
      role: "top" | "bottom" | "footprint",
      elevationMm: number,
      cutBy: (wall: Wall, opening: WallOpening) => boolean,
    ): PartSource[] | null => {
      const parts: PartSource[] = [];
      for (const piece of planWithout(
        outline,
        openings.filter((opening) => cutBy(wall, opening)),
      )) {
        const plan = triangulate(piece, origin);
        if (!plan) return null;
        const facing = role === "bottom" ? "down" : "up";
        const seams: ScenePoint[] = [
          ...skippedVertices(piece, plan).map((point) =>
            toScene({ ...point, z: elevationMm }, origin),
          ),
          ...rimAt(elevationMm, rim, origin),
        ];
        parts.push({
          role,
          origin: own,
          triangles: splitAtPoints(
            horizontal(plan, elevationMm, facing, origin),
            seams,
          ),
        });
      }
      return parts;
    };
    const top = level("top", topMm, reachesTop);
    const bottom = bottomMm > 0 ? level("bottom", bottomMm, reachesBase) : [];
    const mark = level("footprint", 0, hasThreshold);
    if (!top || !bottom || !mark) return null;
    solid.push(...top, ...bottom);
    footprint.push(...mark);
  }

  // Uma vizinha mais baixa, ou com um vão, deixa cantos no meio da aresta vertical das faces daqui.
  const joints = solid.flatMap(({ role, triangles }) =>
    role === "contact" ? triangles.flat() : [],
  );
  const outlines = bodies.map(({ outline }) => outline);
  for (const opening of openings)
    solid.push(...openingParts(wall, opening, openings, outlines, origin));
  const joinery = openings.map((opening) =>
    joineryParts(wall, opening, origin),
  );
  return {
    wallId: wall.id,
    solid: solid.map((part) => ({
      ...part,
      triangles: splitAtPoints(part.triangles, joints),
    })),
    contacts,
    footprint,
    frames: joinery.flatMap(({ frame }) => (frame ? [frame] : [])),
    glass: joinery.flatMap(({ glass }) => (glass ? [glass] : [])),
  };
}

/** Face ou extremidade livre, da base ao topo da parede, menos os vãos. */
function surfacePart(
  edge: Extract<BodyEdge, { kind: "surface" }>,
  { wall, openings }: WallInput,
  origin: SceneOrigin,
): PartSource | null {
  const { wallId, kind, side, space, start, end } = edge.surface;
  const { bottomMm: baseMm, topMm } = elevationsOf(wall);
  const onFace = openings.flatMap(({ onSurfaces, ...opening }) =>
    onSurfaces
      .filter(({ surface }) => surface === edge.surface)
      .map((stretch): FaceOpening => ({
        start: stretch.start,
        end: stretch.end,
        bottomMm: opening.bottomMm,
        topMm: opening.topMm,
      })),
  );
  const triangles = wallFaceTriangles(
    {
      start: edge.start,
      end: edge.end,
      baseMm,
      topMm,
      openings: [...onFace, ...openingsAcross(edge, openings)],
    },
    origin,
  );
  if (kind === "free-end")
    return { role: "free-end", origin: { wallId, space }, triangles };
  return side === null
    ? null
    : { role: "face", origin: { wallId, side, space, start, end }, triangles };
}

/**
 * Contato dividido entre o que a vizinha cobre e o que fica exposto: acima ou abaixo dela, e diante de um vão dela
 * que encosta aqui. Onde o vão é da própria parede, não há contato (EC-27).
 */
function contactTriangles(
  edge: Segment,
  self: WallInput,
  neighbor: WallInput,
  origin: SceneOrigin,
) {
  const { bottomMm, topMm } = elevationsOf(self.wall);
  const other = elevationsOf(neighbor.wall);
  const ownOpenings = openingsAcross(edge, self.openings);
  const otherOpenings = openingsAcross(edge, neighbor.openings);
  const pieces = splitAt(
    edge,
    [...ownOpenings, ...otherOpenings].flatMap(({ start, end }) => [
      start,
      end,
    ]),
  ).map(([from, to]) => {
    const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
    const here = (openings: readonly FaceOpening[]) =>
      openings.filter(({ start, end }) => isBetween(middle, start, end));
    const gone = here(ownOpenings);
    const covered = freeIntervals(
      other.bottomMm,
      other.topMm,
      here(otherOpenings),
    );
    const exposed = freeIntervals(bottomMm, topMm, [...gone, ...covered]);
    const hidden = freeIntervals(bottomMm, topMm, [...gone, ...exposed]);
    const draw = (intervals: typeof exposed) =>
      intervals.flatMap((interval) =>
        verticalQuad(from, to, interval.bottomMm, interval.topMm, origin),
      );
    return { exposed: draw(exposed), hidden: draw(hidden) };
  });
  return {
    exposed: pieces.flatMap(({ exposed }) => exposed),
    hidden: pieces.flatMap(({ hidden }) => hidden),
  };
}

/** Pontos de uma elevação, sem repetir. */
function rimAt(
  elevationMm: number,
  points: readonly ScenePoint[],
  origin: SceneOrigin,
): ScenePoint[] {
  const [, height] = toScene({ x: 0, y: 0, z: elevationMm }, origin);
  return [
    ...new Map(
      points
        .filter(([, y]) => y === height)
        .map((point) => [`${String(point[0])}:${String(point[2])}`, point]),
    ).values(),
  ];
}

/** Pedaços do segmento entre os pontos dados, que estão sobre ele. */
function splitAt(
  { start, end }: Segment,
  points: readonly Point[],
): (readonly [Point, Point])[] {
  const distanceTo = ({ x, y }: Point) => Math.hypot(x - start.x, y - start.y);
  const pieces: (readonly [Point, Point])[] = [];
  let from = start;
  for (const point of [
    ...points.toSorted((a, b) => distanceTo(a) - distanceTo(b)),
    end,
  ]) {
    if (distanceTo(point) - distanceTo(from) <= COMPUTATION_EPSILON_MM)
      continue;
    pieces.push([from, point]);
    from = point;
  }
  return pieces;
}

/** Se um ponto da mesma reta fica entre os outros dois. */
const isBetween = (point: Point, a: Point, b: Point): boolean =>
  (point.x - a.x) * (point.x - b.x) + (point.y - a.y) * (point.y - b.y) < 0;

const elevationsOf = ({ baseElevation, height }: Wall) => ({
  bottomMm: baseElevation.value,
  topMm: baseElevation.value + height.value,
});
