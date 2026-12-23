import { SPATIAL_TOLERANCE_MM as TOLERANCE_MM } from "../limits.ts";
import { escapeMm } from "../planar/escape.ts";
import {
  intersectionPoint,
  overlapsBeyond,
  verticalOverlap,
} from "../planar/overlap.ts";
import type { Piece } from "../planar/piece.ts";
import {
  byText,
  type ElementRef,
  type Finding,
  findingOf,
  type Measure,
} from "../report.ts";
import type {
  HouseSolid,
  WallSolid,
  WallStretch,
} from "../solids/house-solid.ts";
import type { PlacedSolid } from "./pair-findings.ts";

interface WallFindings {
  readonly findings: readonly Finding[];
  readonly unanalyzed: readonly ElementRef[];
}

/**
 * K-04 e K-02 com parede (SPEC-006, FR-050, FR-051). Um K-04 por objeto, com todas as paredes que as partes dele
 * cruzam; sem as partes, um K-02 por parede que o volume cruza. Um tapete segue a mesma regra (FR-036).
 */
export function wallFindings(
  placed: readonly PlacedSolid[],
  house: HouseSolid,
): WallFindings {
  const walls = house.walls.toSorted((a, b) => byText(a.wallId, b.wallId));
  const findings: Finding[] = [];
  const unanalyzed: ElementRef[] = [];
  for (const { solid, roomIds } of placed) {
    const { object, volume, parts } = solid;
    const self: ElementRef = { entity: "object", id: object.id };
    const crossed: ElementRef[] = [];
    const separations: Measure[] = [];
    let first: Piece | undefined;
    for (const wall of walls) {
      const [piece] = piecesCrossed(volume, wall);
      if (!piece) continue;
      const ref: ElementRef = { entity: "wall", id: wall.wallId };
      const place = () => ({
        point: intersectionPoint(volume, piece),
        roomIds,
      });
      if (parts === null) {
        findings.push(findingOf("K-02", [self, ref], [], place()));
        unanalyzed.push(self);
      } else if (parts.some((part) => piecesCrossed(part, wall).length > 0)) {
        first ??= piece;
        crossed.push(ref);
        separations.push({
          name: "separation",
          valueMm: escapeMm(
            volume.polygon,
            stretchesBeside(volume, wall.stretches),
          ),
          of: ref,
        });
      }
    }
    if (first)
      findings.push(
        findingOf(
          "K-04",
          [self, ...crossed],
          separations,
          { point: intersectionPoint(volume, first), roomIds },
          [self],
        ),
      );
  }
  return { findings, unanalyzed };
}

/** Os trechos da parede com mais que τ de altura em comum com a peça. */
const stretchesBeside = (piece: Piece, stretches: readonly WallStretch[]) =>
  stretches.filter(
    (stretch) =>
      Math.min(piece.topMm, stretch.topMm) -
        Math.max(piece.baseMm, stretch.baseMm) >
      TOLERANCE_MM,
  );

/**
 * As peças de uma parede ou de um vão que a peça cruza. Vazio quando não cruza. As emendas entre peças não existem na
 * casa: se várias são tocadas e nenhuma passa de τ sozinha, decide o deslocamento para fora da união delas (R-03).
 */
export function piecesCrossed(
  piece: Piece,
  solid: Pick<WallSolid, "pieces" | "stretches">,
): readonly Piece[] {
  const touched = solid.pieces.filter(
    (other) =>
      verticalOverlap(piece, other) > TOLERANCE_MM &&
      overlapsBeyond(piece, other, 0),
  );
  const beyond = touched.filter((other) =>
    overlapsBeyond(piece, other, TOLERANCE_MM),
  );
  if (beyond.length > 0) return beyond;
  return touched.length > 1 &&
    escapeMm(piece.polygon, stretchesBeside(piece, solid.stretches)) >
      TOLERANCE_MM
    ? touched
    : [];
}
