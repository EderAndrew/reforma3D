import { MAX_ISSUE_TEXT_LENGTH, MAX_ISSUES } from "./limits.ts";

/**
 * Resultado e erros do Geometry Core. Contrato: specs/002-geometry-core/contracts/errors.md.
 * Entrada inválida devolve um resultado e nunca lança exceção (FR-112).
 */

/** Na ordem em que os erros são devolvidos. */
const CATEGORIES = [
  "syntax",
  "limit",
  "structural",
  "semantic",
  "referential",
  "geometric",
  "unsupported",
  "dimensional",
] as const;

/** Na ordem em que os erros são devolvidos. */
const ENTITIES = [
  "project",
  "wall",
  "room",
  "opening",
  "virtualBoundary",
  "dimension",
  "primitive",
] as const;

export type IssueCategory = (typeof CATEGORIES)[number];
export type IssueEntity = (typeof ENTITIES)[number];

/** Código → mensagem, por categoria. O código é estável: mudar ou remover é quebra de contrato. */
const MESSAGES = {
  syntax: {
    "json.invalid": "O texto não é um JSON válido.",
  },
  limit: {
    "limit.exceeded": "Um limite de segurança foi ultrapassado.",
  },
  structural: {
    "schema.missing_version": "A versão do formato não foi informada.",
    "schema.unsupported_version": "A versão do formato não é aceita.",
    "schema.missing_field": "Falta um campo obrigatório.",
    "schema.invalid_type": "O campo tem um tipo inesperado.",
    "schema.invalid_value": "O campo tem um valor que não é aceito.",
    "schema.unexpected_field": "Há um campo que não faz parte do formato.",
    "schema.not_plain_data": "Os dados só podem ter objetos e listas simples.",
    "schema.circular_reference": "Os dados fazem referência a si mesmos.",
    "number.not_finite": "O número precisa ser finito.",
    "entity.duplicate_id": "O identificador está repetido.",
  },
  semantic: {
    "measurement.unknown": "A medida ainda é desconhecida.",
    "wall.invalid_thickness":
      "A espessura da parede está fora da faixa aceita.",
    "wall.invalid_height": "A altura da parede está fora da faixa aceita.",
    "wall.invalid_base_elevation":
      "A elevação da base da parede está fora da faixa aceita.",
    "opening.invalid_size":
      "A largura ou a altura da abertura está fora da faixa aceita.",
    "opening.invalid_elevation":
      "A elevação da abertura não pode ser negativa.",
    "opening.invalid_offset": "A posição da abertura não pode ser negativa.",
    "opening.elevation_not_zero":
      "Portas e passagens precisam ter elevação zero.",
    "opening.virtual_boundary_host":
      "Uma abertura não pode ficar em um limite virtual.",
    "virtual_boundary.same_room":
      "O limite virtual precisa separar dois ambientes diferentes.",
    "dimension.invalid_value": "O valor da cota está fora da faixa aceita.",
  },
  referential: {
    "reference.not_found": "O item citado não existe no projeto.",
  },
  geometric: {
    "segment.zero_length": "O segmento não tem comprimento.",
    "polygon.too_few_points": "O polígono precisa de ao menos três pontos.",
    "polygon.repeated_points": "O polígono tem pontos repetidos.",
    "polygon.self_intersecting": "O contorno do polígono cruza a si mesmo.",
    "polygon.zero_area": "O polígono não tem área.",
    "wall.too_short": "A parede é mais curta que o mínimo aceito.",
    "wall.duplicate": "Há duas paredes no mesmo lugar.",
    "wall.overlap": "Duas paredes se sobrepõem ao longo do eixo.",
    "wall.body_overlap": "O corpo de uma parede invade o de outra.",
    "junction.ambiguous":
      "Há pontas próximas demais para definir um único encontro de paredes.",
    "junction.misaligned":
      "As paredes quase se encontram, mas estão desalinhadas.",
    "room.boundary_open": "O contorno do ambiente não está fechado.",
    "room.boundary_mismatch":
      "As paredes informadas não correspondem ao contorno do ambiente.",
    "room.boundary_ambiguous":
      "As paredes informadas correspondem a mais de um contorno.",
    "room.degenerate": "O ambiente não tem área interna.",
    "room.overlap": "Dois ambientes ocupam o mesmo espaço.",
    "virtual_boundary.zero_length":
      "O limite virtual é mais curto que o mínimo aceito.",
    "virtual_boundary.duplicate": "Há dois limites virtuais no mesmo lugar.",
    "virtual_boundary.dangling":
      "Uma ponta do limite virtual não encontra parede nem outro limite.",
    "virtual_boundary.overlaps_wall": "O limite virtual está sobre uma parede.",
    "virtual_boundary.overlaps_virtual": "Dois limites virtuais se sobrepõem.",
    "virtual_boundary.crossing":
      "O limite virtual cruza uma parede ou outro limite.",
    "virtual_boundary.room_mismatch":
      "O limite virtual não separa os dois ambientes informados.",
    "opening.out_of_bounds": "A abertura ultrapassa os limites da parede.",
    "opening.overlap": "Duas aberturas se sobrepõem.",
    "opening.junction_conflict":
      "A abertura invade o encontro com outra parede.",
    "dimension.ambiguous_reference":
      "As faces citadas não definem uma única distância.",
  },
  unsupported: {
    "junction.angle_unsupported":
      "O ângulo entre as paredes é menor que o aceito.",
    "room.hole_unsupported":
      "Ambientes com um vazio interno ainda não são aceitos.",
  },
  dimensional: {
    "dimension.divergent": "A cota não corresponde à geometria.",
    "dimension.conflict": "Há cotas confirmadas que se contradizem.",
  },
} as const satisfies Record<IssueCategory, Record<string, string>>;

type CodesByCategory = {
  [Category in IssueCategory]: keyof (typeof MESSAGES)[Category];
};
export type IssueCode = CodesByCategory[IssueCategory];

type IssueDetails = Readonly<
  Record<string, number | string | readonly string[]>
>;

export interface Issue {
  readonly code: IssueCode;
  readonly category: IssueCategory;
  readonly entity: IssueEntity;
  readonly entityId: string | null;
  /** Caminho até o campo, como `walls[3].thickness.value`. */
  readonly field: string | null;
  /** Texto fixo por código. Para traduzir, use `code` e `details`. */
  readonly message: string;
  /** Medidas trazem a unidade no nome, como `distanceMm`. */
  readonly details: IssueDetails;
}

/** Erros já ordenados e cortados em `MAX_ISSUES`. */
export interface IssueList {
  readonly issues: readonly Issue[];
  readonly truncated: boolean;
}

export type Result<T> =
  | { readonly ok: true; readonly value: T }
  | ({ readonly ok: false } & IssueList);

const DEFINITIONS = new Map(
  CATEGORIES.flatMap((category) =>
    Object.entries(MESSAGES[category]).map(
      ([code, message]) => [code as IssueCode, { category, message }] as const,
    ),
  ),
);

export const ISSUE_CODES: readonly IssueCode[] = [...DEFINITIONS.keys()];

interface IssueInput {
  code: IssueCode;
  entity: IssueEntity;
  entityId?: string | null;
  field?: string | null;
  details?: IssueDetails;
}

/** Monta um erro. Todo texto é cortado, porque pode ter vindo da entrada. */
export function createIssue({
  code,
  entity,
  entityId = null,
  field = null,
  details = {},
}: IssueInput): Issue {
  const definition = DEFINITIONS.get(code);
  if (!definition) throw new Error(`Código de erro desconhecido: ${code}`);
  return {
    code,
    category: definition.category,
    entity,
    entityId: entityId === null ? null : cut(entityId),
    field: field === null ? null : cut(field),
    message: definition.message,
    details: Object.fromEntries(
      Object.entries(details).map(([key, value]) => [key, cutDetail(value)]),
    ),
  };
}

/**
 * Ordena e corta a lista. A ordem não depende da entrada (FR-120): nível, entidade, identificador,
 * código e, no empate, campo e detalhes.
 */
export function collectIssues(issues: readonly Issue[]): IssueList {
  return {
    issues: issues.toSorted(compareIssues).slice(0, MAX_ISSUES),
    truncated: issues.length > MAX_ISSUES,
  };
}

export function failure(
  issues: readonly Issue[],
): { readonly ok: false } & IssueList {
  return { ok: false, ...collectIssues(issues) };
}

function compareIssues(a: Issue, b: Issue): number {
  return (
    CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category) ||
    ENTITIES.indexOf(a.entity) - ENTITIES.indexOf(b.entity) ||
    compareText(a.entityId, b.entityId) ||
    compareText(a.code, b.code) ||
    compareText(a.field, b.field) ||
    compareText(JSON.stringify(a.details), JSON.stringify(b.details))
  );
}

/** Sem `localeCompare`, que muda com o idioma do ambiente. */
function compareText(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (a === null) return -1;
  if (b === null) return 1;
  return a < b ? -1 : 1;
}

function cutDetail(
  value: IssueDetails[string],
): number | string | readonly string[] {
  if (typeof value === "number") return value;
  return typeof value === "string" ? cut(value) : value.map(cut);
}

/** Descarta a primeira metade de um caractere composto que o corte tenha separado. */
function cut(text: string): string {
  if (text.length <= MAX_ISSUE_TEXT_LENGTH) return text;
  return text.slice(0, MAX_ISSUE_TEXT_LENGTH).replace(/[\uD800-\uDBFF]$/, "");
}
