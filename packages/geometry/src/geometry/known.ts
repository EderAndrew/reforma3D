import { createIssue, type Issue, type IssueEntity } from "../issues.ts";
import type {
  DraftOpening,
  DraftWall,
  Opening,
  Wall,
  WallPlan,
} from "../project/types.ts";

/**
 * Medidas desconhecidas, que só um rascunho pode ter (FR-091). As regras recebem dados ainda não
 * conferidos, informam o que falta e só calculam com o que é conhecido. Uso interno.
 */

interface Stateful {
  readonly status: string;
}

const isKnown = ({ status }: Stateful): boolean => status !== "unknown";

/** Um erro por medida desconhecida. `path` é o caminho da entidade, como `walls[3]`. */
export const findUnknown = (
  entity: IssueEntity,
  entityId: string,
  path: string,
  measurements: Readonly<Record<string, Stateful>>,
): Issue[] =>
  Object.entries(measurements)
    .filter(([, measurement]) => !isKnown(measurement))
    .map(([field]) =>
      createIssue({
        code: "measurement.unknown",
        entity,
        entityId,
        field: `${path}.${field}.value`,
      }),
    );

/** Posição em planta conhecida. A altura e a base podem faltar. */
export const hasKnownPlan = (wall: DraftWall): wall is DraftWall & WallPlan =>
  [wall.start, wall.end, wall.thickness].every(isKnown);

export const isKnownWall = (wall: DraftWall): wall is Wall =>
  hasKnownPlan(wall) && isKnown(wall.height) && isKnown(wall.baseElevation);

export const isKnownOpening = (opening: DraftOpening): opening is Opening =>
  [opening.offset, opening.width, opening.height, opening.elevation].every(
    isKnown,
  );
