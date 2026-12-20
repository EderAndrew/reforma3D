/**
 * A geometria do destaque, a partir dos triângulos que a cena já tem (SPEC-004, R-08, FR-030). Nada do modelo muda: o
 * destaque é um objeto à parte, criado só para o elemento.
 */
import type { HouseScene } from "@repo/renderer/house-scene";

import type { Selection } from "../editor/editor-store";

type PartMesh = HouseScene["floors"];
type MeshPart = PartMesh["parts"][number];

export interface Highlight {
  /** Triângulos do elemento, sem índice, em metros. */
  readonly fill: Float32Array;
  /** Segmentos, de dois em dois pontos, sobre as arestas que dão forma ao elemento. */
  readonly edges: Float32Array;
  /** A parede dele, que some quando está oculta. `null` num ambiente, que não tem parede. */
  readonly wallId: string | null;
  /** Segmentos da marca da parede no piso, para quando ela está oculta. `null` sem parede. */
  readonly footprint: Float32Array | null;
}

const EMPTY = new Float32Array(0);

/** Copia os vértices dos trechos escolhidos, que são contíguos e de três em três. */
function collect(
  meshes: readonly PartMesh[],
  keep: (part: MeshPart) => boolean,
): Float32Array {
  const chunks: Float32Array[] = [];
  for (const { positions, parts } of meshes)
    for (const part of parts)
      if (keep(part))
        chunks.push(
          positions.subarray(part.start * 3, (part.start + part.count) * 3),
        );
  const all = new Float32Array(
    chunks.reduce((sum, { length }) => sum + length, 0),
  );
  let at = 0;
  for (const chunk of chunks) {
    all.set(chunk, at);
    at += chunk.length;
  }
  return all;
}

/** O elemento de uma seleção, ou `null` se a cena não o tem. */
export function highlightOf(
  scene: HouseScene,
  selection: Selection,
): Highlight | null {
  const walls = scene.walls;
  const wallOf = (id: string) => walls.find(({ wallId }) => wallId === id);
  const meshesOf = ({ solid, frames, glass }: HouseScene["walls"][number]) =>
    [solid, frames, glass].filter((mesh): mesh is PartMesh => mesh !== null);

  switch (selection.kind) {
    case "wall": {
      const wall = wallOf(selection.wallId);
      if (!wall) return null;
      return of(
        collect([wall.solid], () => true),
        wall.wallId,
        wall.footprint,
      );
    }
    case "face": {
      const wall = wallOf(selection.wallId);
      if (!wall) return null;
      const fill = collect([wall.solid], (part) => {
        if (part.role !== "face") return false;
        const { side, space } = part.origin;
        return (
          side === selection.side &&
          (selection.roomId === null
            ? space.kind !== "room"
            : space.kind === "room" && space.roomId === selection.roomId)
        );
      });
      return of(fill, wall.wallId, wall.footprint);
    }
    case "room": {
      const fill = collect(
        [scene.floors],
        (part) =>
          part.role === "floor" && part.origin.roomId === selection.roomId,
      );
      return fill.length === 0
        ? null
        : { fill, edges: outlineOf(fill), wallId: null, footprint: null };
    }
    case "opening": {
      const isIt = (part: MeshPart) =>
        "openingId" in part.origin &&
        part.origin.openingId === selection.openingId;
      const host = walls.find((wall) =>
        meshesOf(wall).some(({ parts }) => parts.some(isIt)),
      );
      const fill = collect(
        [...walls.flatMap(meshesOf), scene.thresholds],
        isIt,
      );
      return host && fill.length > 0
        ? of(fill, host.wallId, host.footprint)
        : fill.length > 0
          ? { fill, edges: outlineOf(fill), wallId: null, footprint: null }
          : null;
    }
    // O objeto tem o destaque dele, feito do volume e não dos triângulos da casa (SPEC-005, FR-064).
    case "object":
      return null;
  }
}

function of(
  fill: Float32Array,
  wallId: string,
  footprint: PartMesh,
): Highlight | null {
  if (fill.length === 0) return null;
  return {
    fill,
    edges: outlineOf(fill),
    wallId,
    footprint:
      footprint.parts.length === 0 ? EMPTY : outlineOf(footprint.positions),
  };
}

/** Duas normais com ângulo menor que este, em cosseno, são a mesma superfície (30°). */
const FLAT_COSINE = Math.cos((30 * Math.PI) / 180);
const WELD = 1e4;

/**
 * As arestas que dão forma: as de um só triângulo e as entre superfícies de ângulo marcado. A diagonal de um piso ou de
 * uma face, que só divide um plano, não aparece.
 */
export function outlineOf(positions: Float32Array): Float32Array {
  interface Edge {
    readonly a: readonly [number, number, number];
    readonly b: readonly [number, number, number];
    readonly normals: (readonly [number, number, number])[];
  }
  const edges = new Map<string, Edge>();
  const key = (p: readonly [number, number, number]) =>
    `${String(Math.round(p[0] * WELD))},${String(Math.round(p[1] * WELD))},${String(Math.round(p[2] * WELD))}`;
  const at = (vertex: number): [number, number, number] => [
    positions[vertex * 3] ?? 0,
    positions[vertex * 3 + 1] ?? 0,
    positions[vertex * 3 + 2] ?? 0,
  ];

  for (let tri = 0; tri + 2 < positions.length / 3; tri += 3) {
    const [p, q, r] = [at(tri), at(tri + 1), at(tri + 2)];
    const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]] as const;
    const v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]] as const;
    const n = [
      u[1] * v[2] - u[2] * v[1],
      u[2] * v[0] - u[0] * v[2],
      u[0] * v[1] - u[1] * v[0],
    ] as const;
    const length = Math.hypot(...n);
    if (length === 0) continue;
    const normal = [n[0] / length, n[1] / length, n[2] / length] as const;
    for (const [from, to] of [
      [p, q],
      [q, r],
      [r, p],
    ] as const) {
      const [ka, kb] = [key(from), key(to)];
      const id = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
      const known = edges.get(id);
      if (known) known.normals.push(normal);
      else edges.set(id, { a: from, b: to, normals: [normal] });
    }
  }

  const out: number[] = [];
  for (const { a, b, normals } of edges.values()) {
    const [first, second] = normals;
    const isShape =
      normals.length !== 2 ||
      !first ||
      !second ||
      first[0] * second[0] + first[1] * second[1] + first[2] * second[2] <
        FLAT_COSINE;
    if (isShape) out.push(...a, ...b);
  }
  return new Float32Array(out);
}
