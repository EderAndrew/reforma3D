import {
  deriveWallGeometry,
  incompleteGeometry,
  type Junction,
} from "../geometry/contours.ts";
import { measureRooms, type RoomMeasures } from "../geometry/rooms.ts";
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

export interface Analysis extends IssueList {
  /** `null` sem paredes, ou quando um erro impede o cálculo. */
  readonly bounds: SpatialBounds | null;
  readonly walls: readonly WallAnalysis[];
  readonly rooms: readonly RoomAnalysis[];
}

/** Não mudam a planta: só as alturas deixam de valer. */
const isAboutElevation = ({ code }: Issue): boolean =>
  code === "wall.invalid_height" || code === "wall.invalid_base_elevation";

/**
 * Percorre as paredes uma só vez e devolve tudo o que é derivado. Não grava nada no projeto (FR-002).
 * Custo: O(n²) no número de paredes, dentro dos limites de `limits.ts`.
 */
export function analyzeProject({ walls, rooms }: Project): Analysis {
  const wallIssues = checkWalls(walls);
  const elevationIssues = wallIssues.filter(isAboutElevation);
  const planIssues = wallIssues.filter((issue) => !isAboutElevation(issue));

  const geometry =
    planIssues.length > 0
      ? incompleteGeometry(planIssues)
      : deriveWallGeometry(walls);
  const measured = measureRooms(rooms, walls, geometry);
  const facesByWall = linkFaces(geometry.contours, measured.rooms);

  return {
    ...collectIssues([...elevationIssues, ...measured.issues]),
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
  };
}
