import type { Space } from "../geometry/walls.ts";
import type { Analysis } from "./analyze.ts";
import type { OpeningAnalysis } from "./surfaces.ts";

/**
 * Para onde cada abertura dá, antes e depois de uma edição (SPEC-004, contrato G2). A validação aceita plantas em que
 * uma porta passa a ligar outros ambientes: esta é a conferência que as acusa (FR-053, FR-067).
 */

const nameOf = (space: Space): string =>
  space.kind === "room" ? `room:${space.roomId}` : space.kind;

/** Os espaços de cada lado, em um texto que não depende da ordem dos trechos. */
function linksOf(opening: OpeningAnalysis): string {
  if (!opening.available) return "unavailable";
  return JSON.stringify(
    [
      ...new Set(
        opening.deductions.map(
          ({ surface: { side, space } }) => `${side ?? ""} ${nameOf(space)}`,
        ),
      ),
    ].sort(),
  );
}

/** Identificadores, em ordem, das aberturas que deixaram de dar para o mesmo espaço em algum lado. */
export function changedOpeningLinks(
  before: Pick<Analysis, "openings">,
  after: Pick<Analysis, "openings">,
): readonly string[] {
  const current = new Map(
    after.openings.map((opening) => [opening.id, linksOf(opening)]),
  );
  return before.openings
    .filter((opening) => current.get(opening.id) !== linksOf(opening))
    .map(({ id }) => id)
    .sort();
}
