import type { Analysis } from "@repo/geometry/analysis";
import type { Project, Wall } from "@repo/geometry/project";
import type { SceneOrigin } from "../coordinates.ts";
import {
  buildPartMesh,
  countTriangles,
  type FailureReason,
  type PartMesh,
  type PartSource,
} from "./part-mesh.ts";
import { horizontal, triangulate } from "./polygon.ts";
import { freeIntervals, verticalQuad, wallFaceTriangles } from "./wall-face.ts";

/**
 * Sólido de cada parede, a partir dos corpos da análise (FR-030 a FR-036, R-02, ADR-0008). A forma em planta, as
 * superfícies e os contatos vêm do Geometry Core: aqui só entram a altura e a base de cada parede. Os vãos da
 * análise são ligados na etapa 003.5 (T045), pelas mesmas funções de face.
 */

/** Contato com uma vizinha. Só aparece quando ela está oculta. */
export interface ContactMesh extends PartMesh {
  readonly neighborId: string;
}

/** data-model.md `WallMesh`. */
export interface WallMesh {
  readonly wallId: string;
  /** Faces, extremidades livres, topo, partes expostas dos contatos e, com base acima de zero, a de baixo. */
  readonly solid: PartMesh;
  /** Um por vizinha, com o contato que ela cobre, em ordem de identificador. */
  readonly contacts: readonly ContactMesh[];
  /** Marca no piso, para quando a própria parede está oculta. */
  readonly footprint: PartMesh;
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

interface WallParts {
  readonly wallId: string;
  readonly solid: readonly PartSource[];
  readonly contacts: ReadonlyMap<string, readonly PartSource[]>;
  readonly footprint: readonly PartSource[];
}

/**
 * Espera o projeto e a análise que `openProject` devolveu. O total de triângulos é conferido antes de montar
 * qualquer malha (SEC-002), e uma falha nunca devolve só parte das paredes.
 */
export function buildWallMeshes(
  { walls }: Project,
  { wallBodies }: Analysis,
  origin: SceneOrigin,
  maxTriangles: number,
): WallMeshesResult {
  const wallsById = new Map(walls.map((wall) => [wall.id, wall]));
  const bodiesByWall = Map.groupBy(wallBodies, ({ wallId }) => wallId);
  const allParts: WallParts[] = [];
  for (const wall of walls.toSorted((a, b) => (a.id < b.id ? -1 : 1))) {
    const parts = partsOf(
      wall,
      bodiesByWall.get(wall.id) ?? [],
      wallsById,
      origin,
    );
    if (!parts) return { ok: false, reason: "generation-failed" };
    allParts.push(parts);
  }

  const triangleCount = allParts.reduce(
    (sum, { solid, contacts, footprint }) =>
      sum +
      countTriangles(solid) +
      countTriangles([...contacts.values()].flat()) +
      countTriangles(footprint),
    0,
  );
  if (triangleCount > maxTriangles) return { ok: false, reason: "too-complex" };

  const meshes: WallMesh[] = [];
  for (const parts of allParts) {
    const solid = buildPartMesh(parts.solid, maxTriangles);
    const footprint = buildPartMesh(parts.footprint, maxTriangles);
    if (!solid.ok) return solid;
    if (!footprint.ok) return footprint;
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
      solid: solid.mesh,
      contacts,
      footprint: footprint.mesh,
    });
  }
  return { ok: true, walls: meshes, triangleCount };
}

/** `null` quando falta o corpo da parede, uma vizinha, ou o topo não pode ser triangulado. */
function partsOf(
  wall: Wall,
  bodies: readonly Body[],
  wallsById: ReadonlyMap<string, Wall>,
  origin: SceneOrigin,
): WallParts | null {
  if (bodies.length === 0) return null;
  const { bottomMm, topMm } = elevationsOf(wall);
  const solid: PartSource[] = [];
  const footprint: PartSource[] = [];
  const contacts = new Map<string, PartSource[]>();

  for (const { outline } of bodies) {
    for (const edge of outline) {
      if (edge.kind === "surface") {
        const part = surfacePart(edge, bottomMm, topMm, origin);
        if (!part) return null;
        solid.push(part);
        continue;
      }
      const neighbor = wallsById.get(edge.wallId);
      if (!neighbor) return null;
      const covered = elevationsOf(neighbor);
      const contactOf = (
        intervals: readonly { bottomMm: number; topMm: number }[],
      ): PartSource => ({
        role: "contact",
        origin: { wallId: wall.id, neighborId: neighbor.id },
        triangles: intervals.flatMap((interval) =>
          verticalQuad(
            edge.start,
            edge.end,
            interval.bottomMm,
            interval.topMm,
            origin,
          ),
        ),
      });
      const exposed = freeIntervals(bottomMm, topMm, [covered]);
      if (exposed.length > 0) solid.push(contactOf(exposed));
      const hidden = freeIntervals(bottomMm, topMm, exposed);
      if (hidden.length > 0)
        contacts.set(neighbor.id, [
          ...(contacts.get(neighbor.id) ?? []),
          contactOf(hidden),
        ]);
    }
    const plan = triangulate(
      outline.map(({ start }) => start),
      origin,
    );
    if (!plan) return null;
    const own = { wallId: wall.id };
    solid.push({
      role: "top",
      origin: own,
      triangles: horizontal(plan, topMm, "up", origin),
    });
    if (bottomMm > 0)
      solid.push({
        role: "bottom",
        origin: own,
        triangles: horizontal(plan, bottomMm, "down", origin),
      });
    footprint.push({
      role: "footprint",
      origin: own,
      triangles: horizontal(plan, 0, "up", origin),
    });
  }
  return { wallId: wall.id, solid, contacts, footprint };
}

/** Face ou extremidade livre, da base ao topo da parede. */
function surfacePart(
  edge: Extract<Body["outline"][number], { kind: "surface" }>,
  baseMm: number,
  topMm: number,
  origin: SceneOrigin,
): PartSource | null {
  const { wallId, kind, side, space, start, end } = edge.surface;
  const triangles = wallFaceTriangles(
    { start: edge.start, end: edge.end, baseMm, topMm, openings: [] },
    origin,
  );
  if (kind === "free-end")
    return { role: "free-end", origin: { wallId, space }, triangles };
  return side === null
    ? null
    : { role: "face", origin: { wallId, side, space, start, end }, triangles };
}

const elevationsOf = ({ baseElevation, height }: Wall) => ({
  bottomMm: baseElevation.value,
  topMm: baseElevation.value + height.value,
});
