import { boundsFindings } from "./checks/bounds.ts";
import { heightFindings } from "./checks/height.ts";
import { openingFindings } from "./checks/openings.ts";
import { type PlacedSolid, pairFindings } from "./checks/pair-findings.ts";
import { wallFindings } from "./checks/walls.ts";
import { type ElementRef, reportOf, type SpatialReport } from "./report.ts";
import type { SpatialInput } from "./same-input.ts";
import { houseSolid } from "./solids/house-solid.ts";
import { objectSolid } from "./solids/object-solid.ts";
import { roomSolids, roomsUnder } from "./solids/room-solid.ts";

export type {
  Category,
  Certainty,
  ElementRef,
  Finding,
  Measure,
  Place,
  Severity,
  SpatialReport,
} from "./report.ts";
export { sameSpatialInput, type SpatialInput } from "./same-input.ts";

/**
 * Tudo o que o sistema confere numa casa (SPEC-006, FR-001 a FR-006). Não muda o que recebe e sempre refaz a análise
 * inteira. Espera uma casa que já passou pela validação do editor: o tipo não prova isso (SEC-001).
 *
 * Um objeto que não pode ser representado vai para `unanalyzed`, e os outros são analisados (FR-181).
 */
export function analyzeSpace({
  project,
  analysis,
  objects,
}: SpatialInput): SpatialReport {
  const rooms = roomSolids(analysis);
  const placed: PlacedSolid[] = [];
  const unanalyzed: ElementRef[] = [];
  for (const object of objects) {
    const solid = objectSolid(object);
    if (solid === null) unanalyzed.push({ entity: "object", id: object.id });
    else placed.push({ solid, roomIds: roomsUnder(solid.volume, rooms) });
  }
  const pairs = pairFindings(placed);
  const house = houseSolid(project, analysis);
  const walls = wallFindings(placed, house);
  const openings = openingFindings(placed, house);
  const bounds = boundsFindings(placed, project, analysis);
  const heights = heightFindings(
    placed,
    project,
    house,
    unanalyzed.length > 0 ||
      house.unanalyzed.some(({ entity }) => entity === "wall"),
  );
  return reportOf(
    [
      ...pairs.findings,
      ...walls.findings,
      ...openings.findings,
      ...bounds.findings,
      ...heights.findings,
    ],
    [
      ...unanalyzed,
      ...house.unanalyzed,
      ...pairs.unanalyzed,
      ...walls.unanalyzed,
      ...openings.unanalyzed,
      ...bounds.unanalyzed,
      ...heights.unanalyzed,
    ],
    bounds.limits,
  );
}
