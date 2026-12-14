import { COINCIDENCE_TOLERANCE_MM, COMPUTATION_EPSILON_MM } from "../limits.ts";
import {
  areParallel,
  dot,
  lengthOf,
  projectOnLine,
  subtract,
} from "../math/planar.ts";
import type { Point } from "../math/shapes.ts";
import type { Project, WallSide } from "../project/types.ts";
import type { Analysis } from "./analyze.ts";
import type { SurfaceAnalysis } from "./surfaces.ts";

/**
 * Distâncias livres de uma parede, face a face, como uma trena mediria (SPEC-004, contrato G3). São derivadas: não são
 * cotas, não confirmam nada e não servem para encaixe de móveis.
 */

export interface Clearance {
  readonly side: WallSide;
  readonly roomId: string;
  /** A face paralela vista pelo maior trecho. `null` quando não há nenhuma à frente. */
  readonly opposite: {
    readonly wallId: string;
    readonly distanceMm: number;
  } | null;
  /** Soma dos pedaços deste lado voltados para o ambiente. */
  readonly stretchLengthMm: number;
}

type Face = SurfaceAnalysis & { readonly side: WallSide };
type RoomId = string;

/** Um item por lado e ambiente, em ordem. Custo: O(trechos da parede × superfícies). */
export function clearancesOf(
  { virtualBoundaries }: Pick<Project, "virtualBoundaries">,
  { surfaces }: Pick<Analysis, "surfaces">,
  wallId: string,
): readonly Clearance[] {
  const spaceOf = joinRooms(virtualBoundaries);
  const bySpace = Map.groupBy(
    surfaces.filter(({ space }) => space.kind === "room"),
    ({ space }) => (space.kind === "room" ? spaceOf(space.roomId) : ""),
  );

  const stretches = new Map<
    string,
    { side: WallSide; roomId: RoomId; faces: Face[] }
  >();
  for (const surface of surfaces) {
    const { side, space } = surface;
    if (surface.wallId !== wallId || side === null || space.kind !== "room")
      continue;
    const key = `${side} ${space.roomId}`;
    const stretch = stretches.get(key) ?? {
      side,
      roomId: space.roomId,
      faces: [],
    };
    stretch.faces.push({ ...surface, side });
    stretches.set(key, stretch);
  }

  return [...stretches]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([, { side, roomId, faces }]) => ({
      side,
      roomId,
      opposite: oppositeOf(faces, bySpace.get(spaceOf(roomId)) ?? []),
      stretchLengthMm: faces.reduce(
        (sum, { start, end }) => sum + lengthOf(subtract(end, start)),
        0,
      ),
    }));
}

/** Ambientes ligados por limite virtual são um espaço só: a trena passa por ele. */
function joinRooms(
  boundaries: Project["virtualBoundaries"],
): (roomId: RoomId) => RoomId {
  const parents = new Map<RoomId, RoomId>();
  const rootOf = (roomId: RoomId): RoomId => {
    let root = roomId;
    for (let next = parents.get(root); next; next = parents.get(root))
      root = next;
    return root;
  };
  for (const { roomIds } of boundaries) {
    const [a, b] = [rootOf(roomIds[0]), rootOf(roomIds[1])];
    if (a !== b) parents.set(a, b);
  }
  return rootOf;
}

interface Seen {
  readonly wallId: string;
  readonly distanceMm: number;
  /** Quanto do trecho a vê. */
  lengthMm: number;
}

function oppositeOf(
  faces: readonly Face[],
  surfaces: readonly SurfaceAnalysis[],
): Clearance["opposite"] {
  const seen = new Map<string, Seen>();
  for (const face of faces)
    for (const { surface, lengthMm } of facing(face, surfaces)) {
      if (!areParallel(face, surface)) continue;
      const key = `${surface.wallId} ${surface.side ?? surface.kind}`;
      const entry = seen.get(key) ?? {
        wallId: surface.wallId,
        distanceMm: projectOnLine(surface.start, face).distanceMm,
        lengthMm: 0,
      };
      entry.lengthMm += lengthMm;
      seen.set(key, entry);
    }
  const [best] = [...seen.values()].sort(
    (a, b) =>
      compare(b.lengthMm, a.lengthMm) ||
      compare(a.distanceMm, b.distanceMm) ||
      (a.wallId < b.wallId ? -1 : 1),
  );
  return best ? { wallId: best.wallId, distanceMm: best.distanceMm } : null;
}

/** O erro binário de uma soma não decide um empate. */
const compare = (a: number, b: number): number =>
  Math.abs(a - b) <= COMPUTATION_EPSILON_MM ? 0 : a - b;

/**
 * O que cada parte da face vê primeiro, olhando de frente. As superfícies não se cruzam, e por isso a mais próxima no
 * meio de cada intervalo é a mais próxima nele inteiro.
 */
function facing(
  face: Face,
  surfaces: readonly SurfaceAnalysis[],
): { surface: SurfaceAnalysis; lengthMm: number }[] {
  const span = subtract(face.end, face.start);
  const lengthMm = lengthOf(span);
  const along = { x: span.x / lengthMm, y: span.y / lengthMm };
  // O espaço livre fica à esquerda de quem percorre a superfície.
  const ahead = { x: -along.y, y: along.x };
  const place = (point: Point) => {
    const offset = subtract(point, face.start);
    return { at: dot(offset, along), depth: dot(offset, ahead) };
  };

  const candidates = surfaces.flatMap((surface) => {
    const [start, end] = [place(surface.start), place(surface.end)];
    const from = Math.max(Math.min(start.at, end.at), 0);
    const to = Math.min(Math.max(start.at, end.at), lengthMm);
    if (to - from <= COINCIDENCE_TOLERANCE_MM) return [];
    const depthAt = (at: number) =>
      start.depth +
      ((end.depth - start.depth) * (at - start.at)) / (end.at - start.at);
    return [{ surface, from, to, depthAt }];
  });

  const cuts = [
    ...new Set([
      0,
      lengthMm,
      ...candidates.flatMap(({ from, to }) => [from, to]),
    ]),
  ].sort((a, b) => a - b);
  return cuts.slice(1).flatMap((to, index) => {
    const from = cuts[index] ?? 0;
    const middle = (from + to) / 2;
    let nearest: { surface: SurfaceAnalysis; depth: number } | null = null;
    for (const candidate of candidates) {
      if (candidate.from > middle || candidate.to < middle) continue;
      const depth = candidate.depthAt(middle);
      if (depth <= COINCIDENCE_TOLERANCE_MM) continue;
      if (!nearest || depth < nearest.depth)
        nearest = { surface: candidate.surface, depth };
    }
    return nearest ? [{ surface: nearest.surface, lengthMm: to - from }] : [];
  });
}
