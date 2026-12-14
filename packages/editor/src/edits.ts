import type { Analysis } from "@repo/geometry/analysis";
import type { Issue } from "@repo/geometry/issues";
import {
  AREA_EPSILON_MM2,
  MAX_WALL_HEIGHT_MM,
  MAX_WALL_THICKNESS_MM,
  MIN_WALL_HEIGHT_MM,
  MIN_WALL_THICKNESS_MM,
} from "@repo/geometry/limits";
import type {
  EntityRef,
  Measurement,
  MeasurementRef,
  Project,
} from "@repo/geometry/project";
import { type House, openHouse } from "./house.ts";
import { type DeclaredChange, undeclaredChanges } from "./intent.ts";

/**
 * Alterações da casa (SPEC-004, ADR-0009). Cada uma gera um candidato inteiro, que passa pela validação do Geometry Core
 * e pela conferência da intenção. Uma falha rejeita tudo, e a casa recebida nunca muda. Contrato:
 * specs/004-interactive-residential-editor/contracts/editor-api.md.
 */

export interface WallSizeEdit {
  readonly type: "wall-size";
  readonly wallId: string;
  readonly field: "height" | "thickness";
  readonly valueMm: number;
}

export type Edit = WallSizeEdit;

export interface EditEffects {
  /** `geometry` pede outra cena. */
  readonly kind: "geometry" | "data" | "appearance";
  /** Ambientes com outra área útil, em ordem. */
  readonly resizedRoomIds: readonly string[];
  /** Aberturas com a posição recalculada, em ordem. */
  readonly repositionedOpeningIds: readonly string[];
  /** Medidas que eram confirmadas e deixaram de ser. */
  readonly unconfirmed: readonly MeasurementRef[];
  /** Cotas que combinavam com o desenho e deixaram de combinar, em ordem. */
  readonly divergentDimensionIds: readonly string[];
}

export interface ValueLimits {
  readonly minimumMm: number;
  readonly maximumMm: number;
}

export interface Rejection {
  readonly reason:
    | "not-found"
    /** Não é um número finito. */
    | "invalid-value"
    | "out-of-range"
    | "invalid-project"
    | "unintended-change";
  /** O elemento do pedido, ou o que impede. */
  readonly by: EntityRef | null;
  readonly limits: ValueLimits | null;
  /** Diagnóstico do Geometry Core, completo. */
  readonly issues: readonly Issue[];
}

export type EditResult =
  | { readonly ok: true; readonly unchanged: true }
  | {
      readonly ok: true;
      readonly unchanged: false;
      readonly house: House;
      readonly effects: EditEffects;
    }
  | { readonly ok: false; readonly rejection: Rejection };

/** O candidato e o que ele pode mudar, antes de qualquer conferência. */
interface Draft {
  readonly project: Project;
  readonly declared: readonly DeclaredChange[];
  readonly kind: EditEffects["kind"];
}
type DraftResult = Draft | "unchanged" | Rejection;

const reject = (
  reason: Rejection["reason"],
  by: EntityRef | null = null,
  details: Partial<Pick<Rejection, "limits" | "issues">> = {},
): Rejection => ({ reason, by, limits: null, issues: [], ...details });

/** Não tem efeito: quem chama decide se a casa devolvida passa a valer. */
export function proposeEdit(house: House, edit: Edit): EditResult {
  const draft = draftOf(house.project, edit);
  if (draft === "unchanged") return { ok: true, unchanged: true };
  if ("reason" in draft) return { ok: false, rejection: draft };

  const opened = openHouse(draft.project, house.appearance);
  if (!opened.ok)
    return {
      ok: false,
      rejection: reject(
        "invalid-project",
        null,
        "issues" in opened ? { issues: opened.issues } : {},
      ),
    };
  if (
    undeclaredChanges(house.project, opened.house.project, draft.declared)
      .length > 0
  )
    return { ok: false, rejection: reject("unintended-change") };
  return {
    ok: true,
    unchanged: false,
    house: opened.house,
    effects: effectsOf(house, opened.house, draft),
  };
}

const draftOf = (project: Project, edit: Edit): DraftResult =>
  draftWallSize(project, edit);

const WALL_LIMITS: Readonly<Record<WallSizeEdit["field"], ValueLimits>> = {
  height: { minimumMm: MIN_WALL_HEIGHT_MM, maximumMm: MAX_WALL_HEIGHT_MM },
  thickness: {
    minimumMm: MIN_WALL_THICKNESS_MM,
    maximumMm: MAX_WALL_THICKNESS_MM,
  },
};

function draftWallSize(
  project: Project,
  { wallId, field, valueMm }: WallSizeEdit,
): DraftResult {
  const target: EntityRef = { entity: "wall", id: wallId };
  const wall = project.walls.find(({ id }) => id === wallId);
  if (!wall) return reject("not-found", target);
  const problem = checkValue(valueMm, WALL_LIMITS[field], target);
  if (problem) return problem;
  if (wall[field].value === valueMm) return "unchanged";
  return {
    kind: "geometry",
    declared: [{ ...target, field }],
    project: {
      ...project,
      walls: project.walls.map((item) =>
        item === wall ? { ...item, [field]: typed(valueMm) } : item,
      ),
    },
  };
}

/** A pessoa digitou o valor: a origem é dela, e a revisão anterior não vale mais (FR-070). */
const typed = (valueMm: number): Measurement => ({
  value: valueMm,
  source: "user",
  status: "unconfirmed",
});

/** Antes de existir um candidato (SEC-001). As faixas são as do Geometry Core (FR-046). */
function checkValue(
  valueMm: number,
  limits: ValueLimits,
  target: EntityRef,
): Rejection | null {
  if (!Number.isFinite(valueMm)) return reject("invalid-value", target);
  return valueMm < limits.minimumMm || valueMm > limits.maximumMm
    ? reject("out-of-range", target, { limits })
    : null;
}

function effectsOf(
  before: House,
  after: House,
  { declared, kind }: Draft,
): EditEffects {
  const areas = areasOf(before.analysis);
  const divergent = divergentIn(before.analysis);
  const changed = declared.filter(
    (change): change is MeasurementRef =>
      change.entity === "wall" ||
      change.entity === "opening" ||
      change.entity === "virtualBoundary",
  );
  return {
    kind,
    resizedRoomIds: [...areasOf(after.analysis)]
      .filter(
        ([id, areaMm2]) =>
          Math.abs(areaMm2 - (areas.get(id) ?? Number.NaN)) > AREA_EPSILON_MM2,
      )
      .map(([id]) => id)
      .sort(),
    repositionedOpeningIds: changed
      .filter(({ entity, field }) => entity === "opening" && field === "offset")
      .map(({ id }) => id)
      .sort(),
    unconfirmed: changed.filter(
      (ref) =>
        statusOf(before.project, ref) === "confirmed" &&
        statusOf(after.project, ref) !== "confirmed",
    ),
    divergentDimensionIds: [...divergentIn(after.analysis)]
      .filter((id) => !divergent.has(id))
      .sort(),
  };
}

const areasOf = ({ rooms }: Analysis): ReadonlyMap<string, number> =>
  new Map(
    rooms.flatMap((room) =>
      room.available ? [[room.id, room.usableAreaMm2] as const] : [],
    ),
  );

/** Pela classificação: o Geometry Core só aponta como problema as cotas confirmadas (L-16). */
const divergentIn = ({ dimensions }: Analysis): ReadonlySet<string> =>
  new Set(
    dimensions.flatMap((dimension) =>
      dimension.available && dimension.classification === "divergent"
        ? [dimension.id]
        : [],
    ),
  );

function statusOf(
  { walls, openings, virtualBoundaries }: Project,
  { entity, id, field }: MeasurementRef,
): string | undefined {
  const collections = {
    wall: walls,
    opening: openings,
    virtualBoundary: virtualBoundaries,
  };
  const item = collections[entity].find((candidate) => candidate.id === id);
  const measure = item && Object.entries(item).find(([key]) => key === field);
  const value: unknown = measure?.[1];
  return typeof value === "object" && value !== null && "status" in value
    ? String(value.status)
    : undefined;
}
