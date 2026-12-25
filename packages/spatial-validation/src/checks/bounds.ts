import type { Analysis } from "@repo/geometry/analysis";
import type { Project } from "@repo/geometry/project";
import type { Point } from "@repo/geometry/shapes";
import { entersBeyond, grown, outsidePoint } from "../planar/outside.ts";
import { type Piece, pieceOf } from "../planar/piece.ts";
import { convexPieces } from "../planar/pieces.ts";
import {
  type ElementRef,
  type Finding,
  findingOf,
  type SpatialReport,
} from "../report.ts";
import type { ObjectSolid } from "../solids/object-solid.ts";
import type { PlacedSolid } from "./pair-findings.ts";

interface BoundsFindings {
  readonly findings: readonly Finding[];
  readonly unanalyzed: readonly ElementRef[];
  readonly limits: SpatialReport["limits"];
}

/** A área da casa: os ambientes e os corpos das paredes (FR-070). Os vãos estão dentro dos corpos (FR-075). */
export interface HouseArea {
  readonly pieces: readonly Piece[];
  /** As mesmas, aumentadas em τ. */
  readonly grown: readonly Piece[];
}

/** Enquanto a análise da casa for a mesma referência, nada é calculado de novo (R-10). */
const cache = new WeakMap<Analysis, HouseArea | null>();

/** Todo fora da casa: nem o volume, nem parte alguma, entra na área. */
export function isWhollyOutside(
  { volume, parts }: ObjectSolid,
  area: HouseArea,
): boolean {
  const enters = (piece: Piece) => entersBeyond(piece, area.pieces);
  return !enters(volume) || (parts !== null && !parts.some(enters));
}

/** `null` quando falta um ambiente ou uma parede: com um buraco na área, nada de "fora" pode ser afirmado. */
export function houseArea(
  project: Project,
  analysis: Analysis,
): HouseArea | null {
  const known = cache.get(analysis);
  if (known !== undefined) return known;
  const rooms = new Map(
    analysis.rooms.map((room) => [
      room.id,
      room.available ? room.polygon : null,
    ]),
  );
  const bodies = new Map(
    analysis.wallBodies.map(({ wallId, outline }) => [
      wallId,
      outline.map(({ start }) => start),
    ]),
  );
  const outlines = [
    ...project.rooms.map(({ id }) => rooms.get(id)),
    ...project.walls.map(({ id }) => bodies.get(id)),
  ].map((outline) => (outline ? convexPieces(outline) : null));
  const polygons = outlines.flatMap((pieces) => pieces ?? []);
  const area = outlines.includes(null)
    ? null
    : {
        pieces: polygons.map((polygon) =>
          pieceOf(polygon, { baseMm: 0, topMm: 0 }),
        ),
        grown: polygons.map(grown),
      };
  cache.set(analysis, area);
  return area;
}

/**
 * K-08 e K-09 (SPEC-006, FR-071, FR-072, FR-077). Sem a forma, só se afirma o que o volume prova: que o objeto está
 * todo fora.
 */
export function boundsFindings(
  placed: readonly PlacedSolid[],
  project: Project,
  analysis: Analysis,
): BoundsFindings {
  const findings: Finding[] = [];
  const unanalyzed: ElementRef[] = [];
  if (project.rooms.length === 0)
    return { findings, unanalyzed, limits: "no-rooms" };
  const area = houseArea(project, analysis);
  for (const { solid, roomIds } of placed) {
    const { object, volume, parts } = solid;
    const self: ElementRef = { entity: "object", id: object.id };
    if (area === null) {
      unanalyzed.push(self);
      continue;
    }
    // Primeiro o volume: se ele não sai da casa, nenhuma parte sai.
    let point: Point | null = outsidePoint(volume.polygon, area.grown);
    if (point === null) continue;
    const isOutside = isWhollyOutside(solid, area);
    if (!isOutside) {
      if (parts === null) {
        unanalyzed.push(self);
        continue;
      }
      point = null;
      for (const part of parts) {
        point = outsidePoint(part.polygon, area.grown);
        if (point) break;
      }
      if (point === null) continue;
    }
    findings.push(
      findingOf(isOutside ? "K-09" : "K-08", [self], [], { point, roomIds }),
    );
  }
  return { findings, unanalyzed, limits: "checked" };
}
