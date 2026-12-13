import type { WallGeometry } from "../geometry/contours.ts";
import { hasKnownPlan } from "../geometry/known.ts";
import { explainedIssues, type RoomsGeometry } from "../geometry/rooms.ts";
import { createIssue, type Issue } from "../issues.ts";
import {
  COMPUTATION_EPSILON_MM,
  DIMENSION_DIVERGENCE_TOLERANCE_MM,
  MAX_DIMENSION_VALUE_MM,
  MAX_DIMENSIONS,
} from "../limits.ts";
import { areParallel, dot, lengthOf, subtract } from "../math/planar.ts";
import type { Point, Vector } from "../math/shapes.ts";
import type {
  Dimension,
  DraftWall,
  Room,
  WallFace,
  WallPlan,
} from "../project/types.ts";
import type { Confirmation } from "./confirmation.ts";

/**
 * Compara cada cota com a geometria atual (R-12). Uma cota nunca altera a geometria nem outra cota, e uma
 * divergência não invalida o projeto (FR-098, FR-099).
 */

export type DimensionClassification = "within-tolerance" | "divergent";

export type DimensionAnalysis = {
  readonly id: string;
  readonly from: WallFace;
  readonly to: WallFace;
  /** Como informada. */
  readonly declaredMm: number;
  readonly source: Dimension["source"];
  /** Da cota, e não da medida calculada. */
  readonly status: Dimension["status"];
  /** Cotas das mesmas faces que diferem desta em mais de 1 cm, confirmadas ou não. */
  readonly conflictingIds: readonly string[];
} & (
  | {
      readonly available: true;
      readonly calculatedMm: number;
      /** Declarada − calculada. */
      readonly divergenceMm: number;
      readonly absoluteDivergenceMm: number;
      readonly classification: DimensionClassification;
      /**
       * Pelas entradas das duas paredes ou por uma cota confirmada que corresponde à geometria, e nunca com
       * cotas confirmadas em conflito (EC-59). Não alcança nenhuma outra medida.
       */
      readonly isCalculatedConfirmed: boolean;
    }
  | { readonly available: false; readonly causes: readonly Issue[] }
);

interface DimensionsInput {
  readonly dimensions: readonly Dimension[];
  readonly walls: readonly DraftWall[];
  readonly declaredRooms: readonly Room[];
  readonly geometry: WallGeometry;
  readonly rooms: RoomsGeometry;
  readonly confirmation: Confirmation;
}

/** Distância entre as faces, ou os motivos de não haver. */
type Distance =
  | { readonly calculatedMm: number; readonly own: readonly [] }
  | {
      readonly calculatedMm: null;
      readonly causes: readonly Issue[];
      /** Parte de `causes` que é erro da própria cota, ainda não informado. */
      readonly own: readonly Issue[];
    };

/** Custo: O(cotas × ambientes), mais O(k²) em cada grupo de k cotas das mesmas faces. */
export function measureDimensions(input: DimensionsInput): {
  dimensions: DimensionAnalysis[];
  issues: Issue[];
} {
  const { dimensions, walls, confirmation } = input;
  // Antes das comparações entre cotas (SEC-003).
  if (dimensions.length > MAX_DIMENSIONS) {
    const issue = createIssue({
      code: "limit.exceeded",
      entity: "project",
      field: "dimensions",
      details: { count: dimensions.length, maximum: MAX_DIMENSIONS },
    });
    return {
      dimensions: dimensions.map((dimension) => ({
        ...describe(dimension),
        available: false,
        causes: [issue],
      })),
      issues: [issue],
    };
  }

  const wallsById = new Map(walls.map((wall) => [wall.id, wall]));
  const spaces = input.rooms.rooms.map(({ measures }, index) => ({
    causes: measures.available ? null : measures.causes,
    faces: new Set(input.declaredRooms[index]?.walls.map(keyOf)),
  }));
  const checked = dimensions.map((dimension, index) => ({
    dimension,
    distance: distanceOf(dimension, index, wallsById, spaces, input),
  }));
  // Uma cota com erro próprio não contradiz as outras.
  const groups = Map.groupBy(
    checked.flatMap(({ dimension, distance }) =>
      distance.own.length === 0 ? [dimension] : [],
    ),
    pairOf,
  );
  const conflicts = new Map(
    [...groups].map(([pair, group]) => [pair, findConflict(group)]),
  );

  const divergences: Issue[] = [];
  const analyses = checked.map(
    ({ dimension, distance }, index): DimensionAnalysis => {
      const pair = pairOf(dimension);
      const group = distance.own.length === 0 ? (groups.get(pair) ?? []) : [];
      const summary = {
        ...describe(dimension),
        conflictingIds: group
          .filter(({ value }) => areDistant(value, dimension.value))
          .map(({ id }) => id)
          .sort(),
      };
      if (distance.calculatedMm === null)
        return { ...summary, available: false, causes: distance.causes };

      const { calculatedMm } = distance;
      const divergenceMm = dimension.value - calculatedMm;
      const isDivergent = areDistant(dimension.value, calculatedMm);
      // Sem confirmação, a divergência só fica disponível (EC-44).
      if (isDivergent && isConfirmed(dimension))
        divergences.push(
          createIssue({
            code: "dimension.divergent",
            entity: "dimension",
            entityId: dimension.id,
            field: `dimensions[${String(index)}].value`,
            details: {
              declaredMm: dimension.value,
              calculatedMm,
              divergenceMm,
            },
          }),
        );
      return {
        ...summary,
        available: true,
        calculatedMm,
        divergenceMm,
        absoluteDivergenceMm: Math.abs(divergenceMm),
        classification: isDivergent ? "divergent" : "within-tolerance",
        isCalculatedConfirmed:
          !conflicts.get(pair) &&
          (confirmation.ofWalls([dimension.from.wallId, dimension.to.wallId]) ||
            group.some(
              (other) =>
                isConfirmed(other) && !areDistant(other.value, calculatedMm),
            )),
      };
    },
  );
  return {
    dimensions: analyses,
    issues: [
      ...checked.flatMap(({ distance }) => distance.own),
      ...divergences,
      ...[...conflicts.values()].filter((issue) => issue !== null),
    ],
  };
}

const describe = ({ id, from, to, value, source, status }: Dimension) => ({
  id,
  from,
  to,
  declaredMm: value,
  source,
  status,
  conflictingIds: [],
});

const isConfirmed = ({ status }: Dimension): boolean => status === "confirmed";

/** Mais de 1 cm. A folga evita que o erro binário mude a resposta no limite (EC-60). */
const areDistant = (oneMm: number, otherMm: number): boolean =>
  Math.abs(oneMm - otherMm) >
  DIMENSION_DIVERGENCE_TOLERANCE_MM + COMPUTATION_EPSILON_MM;

const keyOf = ({ wallId, side }: WallFace): string => `${side}:${wallId}`;

/** Igual nas duas ordens de `from` e `to`. */
const pairOf = ({ from, to }: Dimension): string =>
  JSON.stringify([keyOf(from), keyOf(to)].sort());

/** Contradição entre as cotas confirmadas das mesmas faces, com um só erro por par de faces (EC-45). */
function findConflict(group: readonly Dimension[]): Issue | null {
  const confirmed = group.filter(isConfirmed);
  const values = confirmed.map(({ value }) => value);
  const [minimumMm, maximumMm] = [Math.min(...values), Math.max(...values)];
  // Quem não se afasta dos extremos não se afasta de nenhuma.
  const dimensionIds = confirmed
    .filter(
      ({ value }) =>
        areDistant(value, minimumMm) || areDistant(value, maximumMm),
    )
    .map(({ id }) => id)
    .sort();
  const [entityId] = dimensionIds;
  if (entityId === undefined) return null;
  return createIssue({
    code: "dimension.conflict",
    entity: "dimension",
    entityId,
    details: { dimensionIds, minimumMm, maximumMm },
  });
}

/** Ambiente declarado. `causes` é `null` quando ele tem medidas. */
interface DeclaredSpace {
  readonly causes: readonly Issue[] | null;
  readonly faces: ReadonlySet<string>;
}

function distanceOf(
  dimension: Dimension,
  index: number,
  walls: ReadonlyMap<string, DraftWall>,
  spaces: readonly DeclaredSpace[],
  { geometry, rooms }: DimensionsInput,
): Distance {
  const { id, from, to } = dimension;
  const invalid = checkValue(dimension, index);
  /** `issues` são erros novos da cota, e `inherited`, os que outra entidade já informa. */
  const unavailable = (
    issues: readonly Issue[],
    inherited: readonly Issue[] = [],
  ): Distance => {
    const own = [...invalid, ...issues];
    return { calculatedMm: null, causes: [...own, ...inherited], own };
  };
  const ambiguous = (reason: string): Distance =>
    unavailable([
      createIssue({
        code: "dimension.ambiguous_reference",
        entity: "dimension",
        entityId: id,
        details: { faces: [keyOf(from), keyOf(to)], reason },
      }),
    ]);

  const [fromWall, toWall] = [walls.get(from.wallId), walls.get(to.wallId)];
  if (!fromWall || !toWall)
    return unavailable(
      (["from", "to"] as const)
        .filter((field) => !walls.has(dimension[field].wallId))
        .map((field) =>
          createIssue({
            code: "reference.not_found",
            entity: "dimension",
            entityId: id,
            field: `dimensions[${String(index)}].${field}.wallId`,
            details: { wallId: dimension[field].wallId },
          }),
        ),
    );

  if (!geometry.isComplete || !hasKnownPlan(fromWall) || !hasKnownPlan(toWall))
    return unavailable([], geometry.issues);
  const inherited = explainedIssues(
    new Set([from.wallId, to.wallId]),
    geometry,
    rooms,
  );
  if (inherited.length > 0) return unavailable([], inherited);

  if (!areParallel(axisOf(fromWall), axisOf(toWall)))
    return ambiguous("not-parallel");
  const calculatedMm = gapBetween(
    faceOf(fromWall, from.side),
    faceOf(toWall, to.side),
  );
  if (calculatedMm === null) return ambiguous("not-facing");

  const [fromKey, toKey] = [keyOf(from), keyOf(to)];
  const isShared = spaces.some(
    ({ causes, faces }) => !causes && faces.has(fromKey) && faces.has(toKey),
  );
  if (!isShared) {
    // O erro do ambiente pode ser justamente a falta da outra face.
    const causes = new Set(
      spaces
        .filter(({ faces }) => faces.has(fromKey) || faces.has(toKey))
        .flatMap(({ causes }) => causes ?? []),
    );
    return causes.size > 0
      ? unavailable([], [...causes])
      : ambiguous("no-shared-room");
  }
  return invalid.length > 0 ? unavailable([]) : { calculatedMm, own: [] };
}

function checkValue({ id, value }: Dimension, index: number): Issue[] {
  if (value > 0 && value <= MAX_DIMENSION_VALUE_MM) return [];
  return [
    createIssue({
      code: "dimension.invalid_value",
      entity: "dimension",
      entityId: id,
      field: `dimensions[${String(index)}].value`,
      details: { valueMm: value, maximumMm: MAX_DIMENSION_VALUE_MM },
    }),
  ];
}

const axisOf = ({ start, end }: WallPlan) => ({
  start: start.value,
  end: end.value,
});

/** Reta de uma face, pelo ponto médio. `normal` aponta para fora da parede. */
interface FaceLine {
  readonly middle: Point;
  readonly normal: Vector;
}

function faceOf(wall: WallPlan, side: WallFace["side"]): FaceLine {
  const { start, end } = axisOf(wall);
  const axis = subtract(end, start);
  const sign = (side === "left" ? 1 : -1) / lengthOf(axis);
  const normal = { x: -axis.y * sign, y: axis.x * sign };
  const halfMm = wall.thickness.value / 2;
  return {
    middle: {
      x: (start.x + end.x) / 2 + normal.x * halfMm,
      y: (start.y + end.y) / 2 + normal.y * halfMm,
    },
    normal,
  };
}

/**
 * Média das distâncias do ponto médio de cada face à reta da outra: não depende da ordem, e é exata em
 * faces perfeitamente paralelas (R-12). `null` quando elas não estão voltadas uma para a outra.
 */
function gapBetween(one: FaceLine, other: FaceLine): number | null {
  if (dot(one.normal, other.normal) >= 0) return null;
  const between = subtract(other.middle, one.middle);
  const gapMm = (dot(between, one.normal) - dot(between, other.normal)) / 2;
  return gapMm > 0 ? gapMm : null;
}
