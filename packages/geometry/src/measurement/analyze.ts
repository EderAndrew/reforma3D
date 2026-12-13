import { cutContours } from "../geometry/cuts.ts";
import { wallsIn } from "../geometry/conflicts.ts";
import {
  deriveWallGeometry,
  incompleteGeometry,
  type Junction,
} from "../geometry/contours.ts";
import { checkOpenings } from "../geometry/openings.ts";
import {
  type BoundaryMeasures,
  measureRooms,
  type RoomMeasures,
} from "../geometry/rooms.ts";
import { checkVirtualBoundaries } from "../geometry/virtual-boundaries.ts";
import {
  boundsOfWalls,
  checkWalls,
  linkFaces,
  referenceLengthMm,
  type SpatialBounds,
  type WallFaces,
} from "../geometry/walls.ts";
import { collectIssues, type Issue, type IssueList } from "../issues.ts";
import type { Project } from "../project/types.ts";

/** Geometria derivada e medidas do projeto. Contrato: specs/002-geometry-core/contracts/public-api.md. */

export type WallAnalysis = {
  readonly id: string;
  /** Comprimento do eixo. O de cada face está em `faces`. */
  readonly referenceLengthMm: number;
} & (
  | ({
      readonly available: true;
      readonly junctions: readonly Junction[];
    } & WallFaces)
  | { readonly available: false; readonly causes: readonly Issue[] }
);

export type RoomAnalysis = { readonly id: string } & RoomMeasures;

/** `lengthMm` conta só a parte fora das paredes (R-06). Um limite virtual nunca gera superfície. */
export type VirtualBoundaryAnalysis = BoundaryMeasures;

export interface Analysis extends IssueList {
  /** `null` sem paredes, ou quando um erro impede o cálculo. */
  readonly bounds: SpatialBounds | null;
  readonly walls: readonly WallAnalysis[];
  readonly rooms: readonly RoomAnalysis[];
  readonly virtualBoundaries: readonly VirtualBoundaryAnalysis[];
}

/** Não mudam a planta: só as alturas deixam de valer. */
const isAboutElevation = ({ code }: Issue): boolean =>
  code === "wall.invalid_height" || code === "wall.invalid_base_elevation";

/**
 * Percorre as paredes uma só vez, corta os contornos pelos limites virtuais e devolve tudo o que é
 * derivado. Não grava nada no projeto (FR-002). Custo: O(n²) no número de paredes, dentro dos limites
 * de `limits.ts`.
 */
export function analyzeProject({
  walls,
  rooms,
  openings,
  virtualBoundaries,
}: Project): Analysis {
  const wallIssues = checkWalls(walls);
  const elevationIssues = wallIssues.filter(isAboutElevation);
  const planIssues = wallIssues.filter((issue) => !isAboutElevation(issue));

  const walled =
    planIssues.length > 0
      ? incompleteGeometry(planIssues)
      : deriveWallGeometry(walls);
  const boundaries = checkVirtualBoundaries(
    virtualBoundaries,
    new Set(rooms.map(({ id }) => id)),
    walls,
    walled,
  );
  const geometry =
    boundaries.cuts.length > 0
      ? {
          ...walled,
          contours: cutContours(
            walled.contours,
            boundaries.cuts,
            new Set(walled.issues.flatMap(wallsIn)),
          ),
        }
      : walled;
  const openingIssues = checkOpenings(
    openings,
    walls,
    new Set(virtualBoundaries.map(({ id }) => id)),
    wallIssues,
    walled,
  );
  const measured = measureRooms(rooms, walls, geometry, boundaries.boundaries);
  const facesByWall = linkFaces(
    geometry.contours,
    measured.rooms,
    measured.containers,
  );

  return {
    ...collectIssues([
      ...elevationIssues,
      ...boundaries.issues,
      ...openingIssues,
      ...measured.issues,
    ]),
    bounds:
      wallIssues.length > 0 ? null : boundsOfWalls(walls, geometry.contours),
    walls: walls.map((wall): WallAnalysis => {
      const summary = {
        id: wall.id,
        referenceLengthMm: referenceLengthMm(wall),
      };
      if (!geometry.isComplete)
        return { ...summary, available: false, causes: geometry.issues };
      return {
        ...summary,
        available: true,
        junctions: geometry.junctions.filter(({ wallIds }) =>
          wallIds.includes(wall.id),
        ),
        ...(facesByWall.get(wall.id) ?? { faces: [], freeEnds: [] }),
      };
    }),
    rooms: measured.rooms.map(({ roomId, measures }) => ({
      id: roomId,
      ...measures,
    })),
    virtualBoundaries: measured.boundaries,
  };
}
