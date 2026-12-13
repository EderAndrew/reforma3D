import { wallsIn } from "../geometry/conflicts.ts";
import {
  deriveWallGeometry,
  incompleteGeometry,
  type WallGeometry,
} from "../geometry/contours.ts";
import { cutContours } from "../geometry/cuts.ts";
import { hasKnownPlan } from "../geometry/known.ts";
import { checkOpenings } from "../geometry/openings.ts";
import { measureRooms, type RoomsGeometry } from "../geometry/rooms.ts";
import { checkVirtualBoundaries } from "../geometry/virtual-boundaries.ts";
import { checkWalls, isAboutElevation } from "../geometry/walls.ts";
import type { Issue } from "../issues.ts";
import type { Draft } from "../project/types.ts";
import { Confirmation } from "./confirmation.ts";
import { type DimensionAnalysis, measureDimensions } from "./dimensions.ts";

/**
 * Aplica todas as regras semânticas, referenciais, geométricas e dimensionais em um só percurso. A análise
 * e a validação partem daqui, para nunca discordarem sobre o que é erro. Uso interno.
 */

export interface DocumentCheck {
  /** Sem ordem nem corte. */
  readonly issues: readonly Issue[];
  readonly wallIssues: readonly Issue[];
  /** Parte de `wallIssues` que não muda a planta. */
  readonly elevationIssues: readonly Issue[];
  readonly openingIssues: readonly Issue[];
  /** Já cortada pelos limites virtuais. */
  readonly geometry: WallGeometry;
  readonly measured: RoomsGeometry;
  readonly confirmation: Confirmation;
  readonly dimensions: readonly DimensionAnalysis[];
}

/** Aceita medidas desconhecidas. O documento já precisa ter passado pelo nível estrutural. */
export function checkDocument(document: Omit<Draft, "kind">): DocumentCheck {
  const { walls, rooms, openings, virtualBoundaries } = document;
  const wallIssues = checkWalls(walls);
  const elevationIssues = wallIssues.filter(isAboutElevation);
  const planIssues = wallIssues.filter((issue) => !isAboutElevation(issue));

  const walled =
    planIssues.length === 0 && walls.every(hasKnownPlan)
      ? deriveWallGeometry(walls)
      : incompleteGeometry(planIssues);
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
  const confirmation = new Confirmation(document);
  const { dimensions, issues: dimensionIssues } = measureDimensions({
    dimensions: document.dimensions,
    walls,
    declaredRooms: rooms,
    geometry,
    rooms: measured,
    confirmation,
  });
  return {
    issues: [
      ...elevationIssues,
      ...boundaries.issues,
      ...openingIssues,
      ...measured.issues,
      ...dimensionIssues,
    ],
    wallIssues,
    elevationIssues,
    openingIssues,
    geometry,
    measured,
    confirmation,
    dimensions,
  };
}
