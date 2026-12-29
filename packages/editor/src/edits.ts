import type { Analysis } from "@repo/geometry/analysis";
import type { Issue } from "@repo/geometry/issues";
import { type MoveRefusal, moveWall } from "@repo/geometry/move-wall";
import { changedOpeningLinks } from "@repo/geometry/opening-links";
import { offsetForGap } from "@repo/geometry/opening-position";
import {
  AREA_EPSILON_MM2,
  MAX_COORDINATE_MM,
  MAX_DIMENSION_VALUE_MM,
  MAX_NAME_LENGTH,
  MAX_OPENING_SIZE_MM,
  MAX_WALL_HEIGHT_MM,
  MAX_WALL_THICKNESS_MM,
  MIN_WALL_HEIGHT_MM,
  MIN_WALL_THICKNESS_MM,
} from "@repo/geometry/limits";
import type {
  Dimension,
  EntityRef,
  Measurement,
  MeasurementRef,
  Project,
  WallSide,
} from "@repo/geometry/project";
import {
  type Color,
  checkAppearance,
  isColor,
  paintFloor,
  paintWalls,
  type WallStretch,
} from "./appearance.ts";
import { assembleHouse } from "./assemble.ts";
import {
  type BudgetEdit,
  type BudgetEffects,
  isBudgetEdit,
  type MaterialDraft,
  proposeBudgetEdit,
} from "./budget-edits.ts";
import { budgetRefsOf, withoutLostSurfaces } from "./budget-refs.ts";
import type { House } from "./house.ts";
import { openParts } from "./open.ts";
import { type DeclaredChange, undeclaredChanges } from "./intent.ts";
import {
  isObjectEdit,
  type ObjectChange,
  type ObjectEdit,
  proposeObjectEdit,
  type RoomRef,
} from "./object-edits.ts";
import type { ObjectRef } from "./objects.ts";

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

/** A mesma altura em todas as paredes, em um só passo. Só as que diferem mudam (FR-105). */
export interface AllWallsHeightEdit {
  readonly type: "all-walls-height";
  readonly heightMm: number;
}

export interface OpeningSizeEdit {
  readonly type: "opening-size";
  readonly openingId: string;
  readonly field: "width" | "height" | "elevation";
  readonly valueMm: number;
}

/** A distância da abertura até o canto, medida na face (FR-064). Só a posição muda, e as ligações ficam (FR-067). */
export interface OpeningGapEdit {
  readonly type: "opening-gap";
  readonly openingId: string;
  readonly gapMm: number;
}

/** De 1 a 100 caracteres, com ao menos um que não seja espaço. Nomes repetidos são aceitos (FR-100, EC-12). */
export interface RoomNameEdit {
  readonly type: "room-name";
  readonly roomId: string;
  readonly name: string;
}

/** O nome do projeto, com as regras do nome de ambiente (FR-109). */
export interface ProjectNameEdit {
  readonly type: "project-name";
  readonly name: string;
}

/** Pinta os trechos de uma vez, em um só passo, ou os devolve ao padrão com `null` (FR-093, FR-095). */
export interface WallColorEdit {
  readonly type: "wall-color";
  readonly targets: readonly WallStretch[];
  readonly color: Color | null;
}

export interface FloorColorEdit {
  readonly type: "floor-color";
  readonly roomId: string;
  readonly color: Color | null;
}

export interface DimensionValueEdit {
  readonly type: "dimension-value";
  readonly dimensionId: string;
  readonly valueMm: number;
}

/**
 * Desloca a parede em paralelo, `distanceMm` para o lado `side` (do início para o fim da parede). A conta é do Geometry
 * Core (G1, R-01 a R-09). Só o que ele declara em `changed` muda, e as aberturas continuam ligando os mesmos
 * ambientes (FR-061, FR-067, FR-073).
 */
export interface MoveWallEdit {
  readonly type: "move-wall";
  readonly wallId: string;
  readonly side: WallSide;
  readonly distanceMm: number;
}

/** A cota, citada como as medidas de entrada: o que se confirma é o valor dela. */
export interface DimensionRef {
  readonly entity: "dimension";
  readonly id: string;
  readonly field: "value";
}

/** O que a pessoa pode revisar, uma a uma (FR-077). */
export type ConfirmRef = MeasurementRef | DimensionRef;

/** O valor de uma medida: um comprimento, ou as coordenadas de uma ponta. Em milímetros. */
export type MeasureValue = number | { readonly x: number; readonly y: number };

export interface ConfirmItem {
  readonly ref: ConfirmRef;
  /** O valor que a pessoa viu ao listar. Se mudou desde então, tudo é recusado (D-13, EC-66). */
  readonly shown: MeasureValue;
}

export interface ConfirmEdit {
  readonly type: "confirm";
  readonly items: readonly ConfirmItem[];
}

export type Edit =
  | WallSizeEdit
  | AllWallsHeightEdit
  | OpeningSizeEdit
  | OpeningGapEdit
  | MoveWallEdit
  | RoomNameEdit
  | ProjectNameEdit
  | DimensionValueEdit
  | ConfirmEdit
  | WallColorEdit
  | FloorColorEdit
  | ObjectEdit
  | BudgetEdit;

export type {
  BudgetEdit,
  BudgetEffects,
  MaterialDraft,
  ObjectChange,
  ObjectEdit,
  RoomRef,
};

export interface EditEffects {
  /** `geometry` pede outra cena; `objects` só muda os objetos (SC-013), e `budget`, só o orçamento (FR-122). */
  readonly kind: "geometry" | "data" | "appearance" | "objects" | "budget";
  /** Ambientes com outra área útil, em ordem. */
  readonly resizedRoomIds: readonly string[];
  /** Aberturas com a posição recalculada, em ordem. */
  readonly repositionedOpeningIds: readonly string[];
  /** Medidas e cotas que eram confirmadas e deixaram de ser. */
  readonly unconfirmed: readonly ConfirmRef[];
  /** Aberturas que passaram a dar para outro espaço, como o vão alargado até um limite virtual (FR-067). */
  readonly relinkedOpeningIds: readonly string[];
  /** Cotas que combinavam com o desenho e deixaram de combinar, em ordem. */
  readonly divergentDimensionIds: readonly string[];
  /** O objeto de uma operação de objeto: no novo, em inserir e duplicar. `null` nas outras. */
  readonly object: {
    readonly id: string;
    readonly change: ObjectChange;
  } | null;
  /** O que mudou no orçamento. Ausente quando ele não mudou. */
  readonly budget?: BudgetEffects;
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
    | "unintended-change"
    /** Nome vazio, só com espaços ou acima de 100 caracteres. */
    | "invalid-name"
    /** Cor que não está em `#rrggbb` minúsculo (SEC-005). */
    | "invalid-color"
    /** A aparência passaria do limite de cores. */
    | "too-many-colors"
    /** A abertura passaria a ligar outros ambientes: `by` é ela (FR-067, EC-55). */
    | "link-changed"
    /** O Geometry Core recusou o deslocamento: `moveReason` diz por quê e `by`, o que impede (G1). */
    | "move-refused"
    /** Um valor da lista de confirmação mudou, ou o item já estava confirmado (D-13). */
    | "stale-list"
    /** Algum canto do objeto sairia de ±100.000 mm. */
    | "outside-envelope"
    /** Inserir ou duplicar com o máximo de objetos. */
    | "too-many-objects"
    /** O ambiente não tem medidas disponíveis para receber um objeto. */
    | "no-insertion-point"
    /** O material tem um campo que não é aceito, ou a mais. */
    | "invalid-material"
    | "too-many-materials"
    | "too-many-applications"
    | "too-many-links"
    /** A casa ficaria grande demais para ser gravada (A-10). */
    | "house-too-large"
    /** O tipo do material não serve para a operação, ou mudaria o tipo dele (FR-016). */
    | "wrong-material-type";
  /** O elemento do pedido, ou o que impede. */
  readonly by:
    | EntityRef
    | Pick<DimensionRef, "entity" | "id">
    | ObjectRef
    | RoomRef
    | null;
  readonly limits: ValueLimits | null;
  /** O motivo de `moveWall`, quando `reason` é `move-refused`. */
  readonly moveReason?: MoveRefusal["reason"];
  /** Com `house-too-large`: a casa já passava do máximo antes da operação. */
  readonly alreadyTooLarge?: boolean;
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
  /** A posição de uma abertura não pode trocar os ambientes que ela liga. */
  readonly keepsLinks?: boolean;
  readonly project: Project;
  readonly declared: readonly DeclaredChange[];
  readonly kind: EditEffects["kind"];
}
type DraftResult = Draft | "unchanged" | Rejection;

const reject = (
  reason: Rejection["reason"],
  by: Rejection["by"] = null,
  details: Partial<Pick<Rejection, "limits" | "issues" | "moveReason">> = {},
): Rejection => ({ reason, by, limits: null, issues: [], ...details });

/** Não tem efeito: quem chama decide se a casa devolvida passa a valer. */
export function proposeEdit(house: House, edit: Edit): EditResult {
  // Objeto não passa pelo Geometry Core: o desvio vem antes de `draftOf`, como o das cores (R-05).
  if (isObjectEdit(edit)) return proposeObjectEdit(house, edit);
  // O orçamento também não: só ele muda (FR-122).
  if (isBudgetEdit(edit)) return proposeBudgetEdit(house, edit);
  // Cor não passa pelo Geometry Core: o projeto e a análise continuam os mesmos objetos (FR-096).
  if (edit.type === "wall-color" || edit.type === "floor-color")
    return proposeColor(house, edit);
  const draft = draftOf(house, edit);
  if (draft === "unchanged") return { ok: true, unchanged: true };
  if ("reason" in draft) return { ok: false, rejection: draft };

  const opened = openParts(draft.project, house.appearance);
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
    undeclaredChanges(house.project, opened.project, draft.declared).length > 0
  )
    return { ok: false, rejection: reject("unintended-change") };
  if (draft.keepsLinks) {
    const [relinked] = changedOpeningLinks(house.analysis, opened.analysis);
    if (relinked !== undefined)
      return {
        ok: false,
        rejection: reject("link-changed", { entity: "opening", id: relinked }),
      };
  }
  // Uma edição da casa nunca é recusada por causa do orçamento (FR-003): o que perdeu a superfície sai (FR-028).
  const { budget, removed } =
    house.budget.walls.length + house.budget.rooms.length === 0
      ? { budget: house.budget, removed: 0 }
      : withoutLostSurfaces(
          house.budget,
          budgetRefsOf(opened.project, opened.analysis, house.objects),
        );
  // Os objetos não passam pelo Geometry Core: seguem como a mesma referência (FR-131, P-16).
  const next = assembleHouse(
    opened.project,
    opened.analysis,
    opened.appearance,
    house.objects,
    budget,
  );
  const effects = effectsOf(house, next, draft);
  return {
    ok: true,
    unchanged: false,
    house: next,
    effects:
      removed === 0
        ? effects
        : {
            ...effects,
            budget: {
              materialId: null,
              replacedMaterialIds: [],
              removedApplications: removed,
              removedLinks: 0,
            },
          },
  };
}

function proposeColor(
  house: House,
  edit: WallColorEdit | FloorColorEdit,
): EditResult {
  if (edit.color !== null && !isColor(edit.color))
    return { ok: false, rejection: reject("invalid-color") };
  const candidate =
    edit.type === "wall-color"
      ? paintWalls(house.appearance, edit.targets, edit.color)
      : paintFloor(house.appearance, edit.roomId, edit.color);
  const checked = checkAppearance(candidate, house.project, house.analysis);
  if (!checked.ok)
    return {
      ok: false,
      rejection: reject(
        checked.problem === "too-many" ? "too-many-colors" : "not-found",
      ),
    };
  if (JSON.stringify(checked.appearance) === JSON.stringify(house.appearance))
    return { ok: true, unchanged: true };
  return {
    ok: true,
    unchanged: false,
    house: assembleHouse(
      house.project,
      house.analysis,
      checked.appearance,
      house.objects,
      house.budget,
    ),
    effects: {
      kind: "appearance",
      resizedRoomIds: [],
      repositionedOpeningIds: [],
      unconfirmed: [],
      relinkedOpeningIds: [],
      divergentDimensionIds: [],
      object: null,
    },
  };
}

function draftOf(
  house: House,
  edit: Exclude<Edit, ObjectEdit | BudgetEdit>,
): DraftResult {
  const { project } = house;
  switch (edit.type) {
    case "wall-size":
      return draftWallSize(project, edit);
    case "all-walls-height":
      return draftAllWallsHeight(project, edit);
    case "opening-size":
      return draftOpeningSize(project, edit);
    case "opening-gap":
      return draftOpeningGap(house, edit);
    case "move-wall":
      return draftMoveWall(project, edit);
    case "room-name":
      return draftRoomName(project, edit);
    case "project-name":
      return draftProjectName(project, edit);
    case "dimension-value":
      return draftDimensionValue(project, edit);
    case "confirm":
      return draftConfirm(project, edit);
    case "wall-color":
    case "floor-color":
      // Tratadas antes, em `proposeColor`.
      return "unchanged";
  }
}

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

/** As paredes de altura igual mantêm origem e revisão. As outras passam a ser do usuário e não revisadas (FR-105, E12). */
function draftAllWallsHeight(
  project: Project,
  { heightMm }: AllWallsHeightEdit,
): DraftResult {
  const problem = checkValue(heightMm, WALL_LIMITS.height, null);
  if (problem) return problem;
  const changing = project.walls.filter(
    ({ height }) => height.value !== heightMm,
  );
  if (changing.length === 0) return "unchanged";
  return {
    kind: "geometry",
    declared: changing.map(({ id }) => ({
      entity: "wall",
      id,
      field: "height",
    })),
    project: {
      ...project,
      walls: project.walls.map((wall) =>
        changing.includes(wall) ? { ...wall, height: typed(heightMm) } : wall,
      ),
    },
  };
}

/** Largura e altura: maiores que zero, até o limite do Geometry Core. A elevação cabe na parede mais alta (FR-046). */
const OPENING_LIMITS: Readonly<Record<OpeningSizeEdit["field"], ValueLimits>> =
  {
    width: { minimumMm: 1, maximumMm: MAX_OPENING_SIZE_MM },
    height: { minimumMm: 1, maximumMm: MAX_OPENING_SIZE_MM },
    elevation: { minimumMm: 0, maximumMm: MAX_WALL_HEIGHT_MM },
  };

/** Só esse campo muda. A posição não: o início do vão fica parado e ele cresce para o outro lado (FR-063, P-07). */
function draftOpeningSize(
  project: Project,
  { openingId, field, valueMm }: OpeningSizeEdit,
): DraftResult {
  const target: EntityRef = { entity: "opening", id: openingId };
  const opening = project.openings.find(({ id }) => id === openingId);
  if (!opening) return reject("not-found", target);
  const problem = checkValue(valueMm, OPENING_LIMITS[field], target);
  if (problem) return problem;
  if (opening[field].value === valueMm) return "unchanged";
  return {
    kind: "geometry",
    declared: [{ ...target, field }],
    project: {
      ...project,
      openings: project.openings.map((item) =>
        item === opening ? { ...item, [field]: typed(valueMm) } : item,
      ),
    },
  };
}

/** Só a posição: o tamanho e o tipo ficam. A abertura continua ligando os mesmos ambientes (FR-067, P-26). */
function draftOpeningGap(
  { project, analysis }: House,
  { openingId, gapMm }: OpeningGapEdit,
): DraftResult {
  const target: EntityRef = { entity: "opening", id: openingId };
  const opening = project.openings.find(({ id }) => id === openingId);
  if (!opening) return reject("not-found", target);
  const problem = checkValue(
    gapMm,
    { minimumMm: 0, maximumMm: MAX_COORDINATE_MM },
    target,
  );
  if (problem) return problem;
  const offsetMm = offsetForGap(project, analysis, openingId, gapMm);
  if (offsetMm === null) return reject("not-found", target);
  if (offsetMm === opening.offset.value) return "unchanged";
  return {
    kind: "geometry",
    keepsLinks: true,
    declared: [{ ...target, field: "offset" }],
    project: {
      ...project,
      openings: project.openings.map((item) =>
        item === opening ? { ...item, offset: typed(offsetMm) } : item,
      ),
    },
  };
}

/** O candidato é do Geometry Core. Aqui só se declara o que ele diz ter mudado, e a intenção confere o resto. */
function draftMoveWall(
  project: Project,
  { wallId, side, distanceMm }: MoveWallEdit,
): DraftResult {
  const moved = moveWall(project, { wallId, side, distanceMm });
  if (!moved.ok)
    return reject("move-refused", moved.by, { moveReason: moved.reason });
  return {
    kind: "geometry",
    keepsLinks: true,
    declared: moved.changed,
    project: moved.project,
  };
}

/** O nome como será guardado, ou `null` se não vale. As pontas sem espaço: o que se vê é o que se guarda. */
function checkedName(name: string): string | null {
  const trimmed = name.trim();
  return trimmed.length >= 1 && trimmed.length <= MAX_NAME_LENGTH
    ? trimmed
    : null;
}

function draftRoomName(
  project: Project,
  { roomId, name }: RoomNameEdit,
): DraftResult {
  const room = project.rooms.find(({ id }) => id === roomId);
  if (!room) return reject("not-found");
  const checked = checkedName(name);
  if (checked === null) return reject("invalid-name");
  if (room.name === checked) return "unchanged";
  return {
    kind: "data",
    declared: [{ entity: "room", id: roomId, field: "name" }],
    project: {
      ...project,
      rooms: project.rooms.map((item) =>
        item === room ? { ...item, name: checked } : item,
      ),
    },
  };
}

function draftProjectName(
  project: Project,
  { name }: ProjectNameEdit,
): DraftResult {
  const checked = checkedName(name);
  if (checked === null) return reject("invalid-name");
  if (project.name === checked) return "unchanged";
  return {
    kind: "data",
    declared: [{ entity: "project", id: "", field: "name" }],
    project: { ...project, name: checked },
  };
}

/** Só essa cota. Ela nunca move a geometria, e nenhuma outra cota muda (FR-102, EC-69). */
function draftDimensionValue(
  project: Project,
  { dimensionId, valueMm }: DimensionValueEdit,
): DraftResult {
  const target = { entity: "dimension", id: dimensionId } as const;
  const dimension = project.dimensions.find(({ id }) => id === dimensionId);
  if (!dimension) return reject("not-found", target);
  const problem = checkValue(
    valueMm,
    { minimumMm: 1, maximumMm: MAX_DIMENSION_VALUE_MM },
    target,
  );
  if (problem) return problem;
  if (dimension.value === valueMm) return "unchanged";
  const next: Dimension = {
    ...dimension,
    value: valueMm,
    source: "user",
    status: "unconfirmed",
  };
  return {
    kind: "data",
    declared: (["value", "source", "status"] as const).map((field) => ({
      ...target,
      field,
    })),
    project: {
      ...project,
      dimensions: project.dimensions.map((item) =>
        item === dimension ? next : item,
      ),
    },
  };
}

/** Cada item leva o valor que foi mostrado: se algum diferir, não existir ou já estiver confirmado, nada muda (D-13). */
function draftConfirm(project: Project, { items }: ConfirmEdit): DraftResult {
  const seen = new Set<string>();
  const unique = items.filter(({ ref }) => {
    const key = JSON.stringify([ref.entity, ref.id, ref.field]);
    return !seen.has(key) && seen.add(key);
  });
  if (unique.length === 0) return "unchanged";
  for (const { ref, shown } of unique) {
    const current = measureOf(project, ref);
    const target = { entity: ref.entity, id: ref.id } as Rejection["by"];
    if (!current) return reject("not-found", target);
    if (current.status !== "unconfirmed" || !sameValue(current.value, shown))
      return reject("stale-list", target);
  }
  const confirmed = (ref: ConfirmRef) =>
    unique.some((item) => sameRef(item.ref, ref));
  return {
    kind: "data",
    declared: unique.map(({ ref }) =>
      ref.entity === "dimension" ? { ...ref, field: "status" } : ref,
    ),
    project: {
      ...project,
      walls: project.walls.map((wall) =>
        confirmedFields(wall, "wall", confirmed),
      ),
      openings: project.openings.map((opening) =>
        confirmedFields(opening, "opening", confirmed),
      ),
      virtualBoundaries: project.virtualBoundaries.map((boundary) =>
        confirmedFields(boundary, "virtualBoundary", confirmed),
      ),
      dimensions: project.dimensions.map((dimension) =>
        confirmed({ entity: "dimension", id: dimension.id, field: "value" })
          ? { ...dimension, status: "confirmed" }
          : dimension,
      ),
    },
  };
}

const sameRef = (a: ConfirmRef, b: ConfirmRef): boolean =>
  a.entity === b.entity && a.id === b.id && a.field === b.field;

const sameValue = (a: MeasureValue, b: MeasureValue): boolean =>
  typeof a === "number" || typeof b === "number"
    ? a === b
    : a.x === b.x && a.y === b.y;

/** A entidade com a revisão dos campos pedidos, e mais nada diferente. */
function confirmedFields<Item extends { readonly id: string }>(
  item: Item,
  entity: MeasurementRef["entity"],
  confirmed: (ref: ConfirmRef) => boolean,
): Item {
  const entries: (readonly [string, unknown])[] = Object.entries(item);
  const fields = entries.flatMap(([field, measure]) =>
    isMeasure(measure) && confirmed({ entity, id: item.id, field })
      ? [[field, { ...measure, status: "confirmed" }] as const]
      : [],
  );
  return fields.length === 0
    ? item
    : { ...item, ...Object.fromEntries(fields) };
}

/** Origem e revisão de qualquer medida de entrada, com um comprimento ou as coordenadas de uma ponta. */
interface AnyMeasure {
  readonly value: MeasureValue;
  readonly source: string;
  readonly status: string;
}

const isMeasure = (value: unknown): value is AnyMeasure =>
  typeof value === "object" &&
  value !== null &&
  "status" in value &&
  "source" in value &&
  "value" in value;

/** O valor e a revisão de uma medida de entrada ou de uma cota, ou `undefined` se não existe. */
export function measureOf(
  { walls, openings, virtualBoundaries, dimensions }: Project,
  { entity, id, field }: ConfirmRef,
): { readonly value: MeasureValue; readonly status: string } | undefined {
  if (entity === "dimension") {
    const dimension = dimensions.find((item) => item.id === id);
    return dimension
      ? { value: dimension.value, status: dimension.status }
      : undefined;
  }
  const item = {
    wall: walls,
    opening: openings,
    virtualBoundary: virtualBoundaries,
  }[entity].find((candidate) => candidate.id === id);
  const measure: unknown =
    item && Object.entries(item).find(([key]) => key === field)?.[1];
  if (!isMeasure(measure)) return undefined;
  return { value: measure.value, status: measure.status };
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
  target: Rejection["by"],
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
  // Uma cota declara três campos, mas é uma só revisão: a do valor.
  const changed = declared.filter(
    (change): change is ConfirmRef =>
      change.entity === "wall" ||
      change.entity === "opening" ||
      change.entity === "virtualBoundary" ||
      (change.entity === "dimension" && change.field === "value"),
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
    relinkedOpeningIds: [
      ...changedOpeningLinks(before.analysis, after.analysis),
    ].sort(),
    unconfirmed: changed.filter(
      (ref) =>
        measureOf(before.project, ref)?.status === "confirmed" &&
        measureOf(after.project, ref)?.status !== "confirmed",
    ),
    divergentDimensionIds: [...divergentIn(after.analysis)]
      .filter((id) => !divergent.has(id))
      .sort(),
    object: null,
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
