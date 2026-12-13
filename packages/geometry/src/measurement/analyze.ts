import type { Junction } from "../geometry/contours.ts";
import { isKnownWall } from "../geometry/known.ts";
import type { BoundaryMeasures, RoomMeasures } from "../geometry/rooms.ts";
import {
  boundsOfWalls,
  linkFaces,
  referenceLengthMm,
  spacesOf,
  type SpatialBounds,
  type WallFaces,
} from "../geometry/walls.ts";
import { collectIssues, type Issue, type IssueList } from "../issues.ts";
import type { Draft, DraftWall, Project } from "../project/types.ts";
import { checkDocument } from "./check.ts";
import {
  areInputsConfirmed,
  isReferenceLengthConfirmed,
} from "./confirmation.ts";
import type { DimensionAnalysis } from "./dimensions.ts";
import {
  measureSurfaces,
  type OpeningAnalysis,
  type SurfaceAnalysis,
} from "./surfaces.ts";
import { outlineBodies, type WallBody } from "./wall-bodies.ts";

/** Geometria derivada e medidas de um projeto ou rascunho. Contrato: specs/002-geometry-core/contracts/public-api.md. */

export type WallAnalysis = {
  readonly id: string;
  readonly isReferenceLengthConfirmed: boolean;
} & (
  | ({
      readonly available: true;
      /** Comprimento do eixo. O de cada face está em `faces`. */
      readonly referenceLengthMm: number;
      readonly junctions: readonly Junction[];
    } & WallFaces)
  | {
      readonly available: false;
      readonly causes: readonly Issue[];
      /** Só depende dos dois pontos da parede. `null` quando um deles é desconhecido. */
      readonly referenceLengthMm: number | null;
    }
);

/** Acrescenta a confirmação só quando há medida. */
type Confirmable<T> = T extends { readonly available: true }
  ? T & {
      /** Se as medidas em planta dependem só de entradas confirmadas. Uma cota não as confirma (FR-092). */
      readonly isConfirmed: boolean;
    }
  : T;

export type RoomAnalysis = { readonly id: string } & Confirmable<RoomMeasures>;

/**
 * Soma das áreas úteis dos ambientes declarados. Não é área construída (FR-084). Um total parcial tem outro
 * nome, para não parecer completo (FR-083), e é `null` quando nenhum ambiente tem medida.
 */
export type TotalUsableArea =
  | { readonly complete: true; readonly usableAreaMm2: number }
  | {
      readonly complete: false;
      readonly partialUsableAreaMm2: number | null;
      readonly excludedRoomIds: readonly string[];
    };

/** `lengthMm` conta só a parte fora das paredes (R-06). Um limite virtual nunca gera superfície. */
export type VirtualBoundaryAnalysis = Confirmable<BoundaryMeasures>;

export interface Analysis extends IssueList {
  /** `null` sem paredes, ou quando um erro impede o cálculo. */
  readonly bounds: SpatialBounds | null;
  readonly walls: readonly WallAnalysis[];
  readonly rooms: readonly RoomAnalysis[];
  readonly virtualBoundaries: readonly VirtualBoundaryAnalysis[];
  /** Trechos de face e extremidades livres, na ordem de `walls`. Vazio quando a planta não foi calculada. */
  readonly surfaces: readonly SurfaceAnalysis[];
  readonly openings: readonly OpeningAnalysis[];
  /**
   * Corpo de cada parede em planta, com cada lado ligado a uma superfície ou ao contato com outra parede (SPEC-003,
   * contrato E1). Vazio quando a planta não foi calculada ou alguma parede tem erro. Não é a área ocupada por paredes.
   */
  readonly wallBodies: readonly WallBody[];
  readonly totalUsableArea: TotalUsableArea;
  readonly dimensions: readonly DimensionAnalysis[];
  /**
   * Todas as entradas e cotas confirmadas, sem erro, divergência nem conflito. É separado da validade: um
   * projeto válido pode não ser confirmado (FR-095).
   */
  readonly dimensionallyConfirmed: boolean;
}

/**
 * Percorre as paredes uma só vez, corta os contornos pelos limites virtuais e devolve tudo o que é
 * derivado. Não grava nada no projeto (FR-002). Custo: O(n²) no número de paredes, dentro dos limites
 * de `limits.ts`.
 *
 * Um rascunho já precisa ter passado por `validateDraft`. O que falta ou está errado aparece em `issues`, e
 * cada medida que depende disso vem sem número e com as causas, nunca como zero (FR-064, FR-091).
 */
export function analyzeProject(document: Project | Draft): Analysis {
  const { walls, openings }: Omit<Draft, "kind"> = document;
  const {
    issues,
    wallIssues,
    elevationIssues,
    openingIssues,
    geometry,
    measured,
    confirmation,
    dimensions,
  } = checkDocument(document);
  const facesByWall = linkFaces(
    geometry.contours,
    measured.rooms,
    measured.containers,
  );

  const roomAnalyses = measured.rooms.map(
    ({ roomId, contour, measures }): RoomAnalysis =>
      measures.available
        ? {
            id: roomId,
            ...measures,
            isConfirmed: contour !== null && confirmation.ofContour(contour),
          }
        : { id: roomId, ...measures },
  );
  const { surfaces, openings: openingAnalyses } = measureSurfaces({
    walls,
    openings,
    geometry,
    spaces: spacesOf(geometry.contours, measured.rooms, measured.containers),
    rooms: measured,
    elevationIssues,
    openingIssues,
    confirmation,
  });
  const list = collectIssues(issues);

  return {
    ...list,
    bounds:
      wallIssues.length === 0 && walls.every(isKnownWall)
        ? boundsOfWalls(walls, geometry.contours)
        : null,
    walls: walls.map((wall): WallAnalysis => {
      const summary = {
        id: wall.id,
        isReferenceLengthConfirmed: isReferenceLengthConfirmed(wall),
      };
      const lengthMm = knownLengthMm(wall);
      if (!geometry.isComplete || lengthMm === null)
        return {
          ...summary,
          available: false,
          causes: geometry.issues,
          referenceLengthMm: lengthMm,
        };
      return {
        ...summary,
        available: true,
        referenceLengthMm: lengthMm,
        junctions: geometry.junctions.filter(({ wallIds }) =>
          wallIds.includes(wall.id),
        ),
        ...(facesByWall.get(wall.id) ?? { faces: [], freeEnds: [] }),
      };
    }),
    rooms: roomAnalyses,
    virtualBoundaries: measured.boundaries.map((item) =>
      item.available
        ? {
            ...item,
            // O comprimento livre depende das paredes dos dois lados.
            isConfirmed: geometry.contours
              .filter(({ virtualBoundaryIds }) =>
                virtualBoundaryIds.has(item.id),
              )
              .every((contour) => confirmation.ofContour(contour)),
          }
        : item,
    ),
    surfaces,
    openings: openingAnalyses,
    wallBodies:
      geometry.isComplete &&
      geometry.issues.length === 0 &&
      wallIssues.length === 0
        ? outlineBodies(geometry.bodies, geometry.junctions, surfaces)
        : [],
    totalUsableArea: sumUsableAreas(roomAnalyses),
    dimensions,
    dimensionallyConfirmed:
      list.issues.length === 0 && areInputsConfirmed(document),
  };
}

const knownLengthMm = ({ start, end }: DraftWall): number | null =>
  start.value === null || end.value === null
    ? null
    : referenceLengthMm({ start, end });

function sumUsableAreas(rooms: readonly RoomAnalysis[]): TotalUsableArea {
  const areas = rooms.flatMap((room) =>
    room.available ? [room.usableAreaMm2] : [],
  );
  const sumMm2 = areas.reduce((sum, areaMm2) => sum + areaMm2, 0);
  if (areas.length === rooms.length)
    return { complete: true, usableAreaMm2: sumMm2 };
  return {
    complete: false,
    partialUsableAreaMm2: areas.length > 0 ? sumMm2 : null,
    excludedRoomIds: rooms.flatMap(({ id, available }) =>
      available ? [] : [id],
    ),
  };
}
