/**
 * Os textos de recusa do editor (SPEC-004, FR-046, FR-056, FR-057, NFR-008, SEC-008, R-14, contracts/ui-editor.md
 * § Motivos de recusa). Funções puras: recebem o motivo e os nomes da casa e devolvem texto para a pessoa. Nenhum texto
 * traz código de erro nem identificador, porque nomes de elementos vêm de `ElementNames`. Toda recusa termina com
 * "Nada foi alterado.".
 */
import type { Issue, IssueCode } from "@repo/geometry/issues";
import type { MoveRefusal } from "@repo/geometry/move-wall";
import type { EntityRef, Project } from "@repo/geometry/project";
import type { Rejection } from "@repo/editor/edits";
import { MAX_OBJECTS } from "@repo/furniture/limits";
import {
  MAX_APPLICATIONS,
  MAX_LINKS,
  MAX_MATERIALS,
} from "@repo/materials-budget/limits";

import { formatLength } from "../format";

import type { ElementNames } from "./element-names";

export interface RejectionContext {
  readonly project: Project;
  readonly names: ElementNames;
}

export const NOTHING_CHANGED = "Nada foi alterado.";
export const NOT_A_NUMBER = "Digite só números, como 2,75, com até 3 casas.";
export const NAME_TEXT = "Digite um nome de 1 a 100 caracteres.";
export const COLOR_TEXT = "Use um código como #c3d9e8.";
export const STALE_LIST_TEXT =
  "As medidas mudaram desde que a lista foi aberta. Confira de novo.";
export const UNINTENDED_TEXT = "Esta mudança alteraria outras partes da casa.";
export const IMPOSSIBLE_ROOM_TEXT =
  "A casa ficaria com um ambiente impossível.";
export const SCENE_TEXT = "Esta mudança passa do que a visualização aceita.";
const TOO_MANY_COLORS_TEXT =
  "A casa já tem cores demais. Restaure algumas para a cor padrão.";
/** O limite de objetos, dito no botão desativado e na recusa (FR-154). */
export const TOO_MANY_OBJECTS_TEXT = `A casa já tem ${String(MAX_OBJECTS)} objetos, o máximo desta versão. Remova um para inserir outro.`;
const NO_INSERTION_POINT_TEXT =
  "Este ambiente não tem um ponto livre para receber o objeto.";
const OUTSIDE_ENVELOPE_TEXT = "O objeto ficaria longe demais da casa.";
const NOT_FOUND_TEXT = "Este item não está mais na casa.";
const GENERIC_TEXT = "Esta mudança não cabe na casa.";
const INVALID_MATERIAL_TEXT = "Confira os dados do material.";
const WRONG_MATERIAL_TYPE_TEXT = "Este tipo de material não serve para isto.";
const count = (value: number): string => value.toLocaleString("pt-BR");
const TOO_MANY_MATERIALS_TEXT = `A casa já tem ${count(MAX_MATERIALS)} materiais, o máximo desta versão. Remova um para cadastrar outro.`;
const TOO_MANY_APPLICATIONS_TEXT = `A casa passaria de ${count(MAX_APPLICATIONS)} aplicações de material, o máximo desta versão.`;
const TOO_MANY_LINKS_TEXT = `A casa passaria de ${count(MAX_LINKS)} ligações de auxiliares, o máximo desta versão.`;

/** Quantas aberturas são descritas. As demais viram uma contagem (R-14). */
export const MAX_OPENING_LINES = 3;

const MOVE_PREFIX = "Não dá para mover até aí:";

/** Palavras que abrem o nome de um elemento e não são nomes próprios: no meio da frase, vão em minúscula. */
const GENERIC_START = /^(Parede|Porta|Janela|Passagem|Divisão)\b/;
const inSentence = (name: string): string =>
  GENERIC_START.test(name)
    ? `${name.charAt(0).toLowerCase()}${name.slice(1)}`
    : name;

/** Termina uma recusa: o texto, e "Nada foi alterado.". */
export const withNothingChanged = (text: string): string =>
  `${text} ${NOTHING_CHANGED}`;

function boundaryName(
  { project, names }: RejectionContext,
  boundaryId: string,
): string {
  const boundary = project.virtualBoundaries.find(
    ({ id }) => id === boundaryId,
  );
  if (!boundary) return "a divisão entre ambientes";
  const [one, other] = boundary.roomIds;
  return `a divisão entre ${names.room(one)} e ${names.room(other)}`;
}

function wallOf(
  context: RejectionContext,
  by: EntityRef | null,
): string | null {
  return by?.entity === "wall" ? inSentence(context.names.wall(by.id)) : null;
}

/** Os motivos de `moveWall` (contrato G1). */
export function moveRefusalText(
  { reason, by }: Pick<MoveRefusal, "reason" | "by">,
  context: RejectionContext,
): string {
  const wall = wallOf(context, by);
  const boundary =
    by?.entity === "virtualBoundary" ? boundaryName(context, by.id) : null;
  switch (reason) {
    case "blocked":
      if (by?.entity === "opening")
        return `${MOVE_PREFIX} ${inSentence(context.names.opening(by.id))} está no caminho.`;
      if (boundary) return `${MOVE_PREFIX} ${boundary} está no caminho.`;
      return `${MOVE_PREFIX} há outra parede no caminho.`;
    case "linked-wall-consumed":
      return `${MOVE_PREFIX} ${wall ?? "a parede ligada"} ficaria sem comprimento.`;
    case "support-lost":
      return `${MOVE_PREFIX} ${wall ?? "a parede de apoio"} termina antes.`;
    case "not-orthogonal":
      return "Paredes inclinadas ainda não podem ser movidas.";
    case "free-end":
      return "Divisórias e paredes com uma ponta solta ainda não podem ser movidas.";
    case "not-perpendicular":
      return `Esta parede encontra ${wall ?? "outra parede"} em um ângulo que o editor ainda não aceita mover.`;
    case "boundary-not-perpendicular":
      return `${capitalize(boundary ?? "a divisão entre ambientes")} encontra esta parede em um ângulo que o editor ainda não aceita mover.`;
    case "invalid-distance":
      return "Digite uma distância maior que zero.";
    case "wall-not-found":
      return NOT_FOUND_TEXT;
  }
}

const capitalize = (text: string): string =>
  `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

const number = (value: unknown): number | null =>
  typeof value === "number" ? value : null;
const list = (value: unknown): readonly string[] =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];

const joinNames = (items: readonly string[]): string =>
  items.length < 2
    ? (items[0] ?? "")
    : `${items.slice(0, -1).join(", ")} e ${items[items.length - 1] ?? ""}`;

const ROOM_CODES: ReadonlySet<IssueCode> = new Set([
  "room.boundary_open",
  "room.boundary_mismatch",
  "room.boundary_ambiguous",
  "room.degenerate",
  "room.overlap",
  "room.hole_unsupported",
]);

function openingLine(
  issue: Issue,
  context: RejectionContext,
  heightMm: number | null,
): string | null {
  const { names, project } = context;
  const id = issue.entityId;
  if (id === null) return null;
  const opening = names.opening(id);
  const details = issue.details;
  if (issue.code === "opening.out_of_bounds") {
    const limitMm = number(details.limitMm);
    if (limitMm === null || !Number.isFinite(limitMm))
      return `${opening} não cabe.`;
    // Com a altura de todas as paredes, a abertura é citada com a parede, e o limite é a altura pedida.
    if (heightMm !== null) {
      const wallId = project.openings.find((item) => item.id === id)?.wallId;
      const where = wallId ? `, em ${inSentence(names.wall(wallId))}` : "";
      return `${opening}${where}, não cabe em ${formatLength(limitMm)}.`;
    }
    return `${opening} não cabe: a parede tem ${formatLength(limitMm)}.`;
  }
  if (issue.code === "opening.junction_conflict") {
    const walls = list(details.wallIds).map((wallId) =>
      inSentence(names.wall(wallId)),
    );
    return `${opening} invadiria o encontro com ${walls.length > 0 ? joinNames(walls) : "outra parede"}.`;
  }
  if (issue.code === "opening.overlap") {
    const other = list(details.openingIds).find((item) => item !== id);
    return `${opening} ficaria sobre ${other ? inSentence(names.opening(other)) : "outra abertura"}.`;
  }
  return null;
}

/** O texto de um erro do Geometry Core, sem código nem identificador (R-14). Sempre devolve texto. */
export function issueText(
  issue: Issue,
  context: RejectionContext,
  heightMm: number | null = null,
): string {
  const line = openingLine(issue, context, heightMm);
  if (line !== null) return line;
  if (ROOM_CODES.has(issue.code)) return IMPOSSIBLE_ROOM_TEXT;
  return issue.message.length > 0 ? issue.message : GENERIC_TEXT;
}

/** Elemento editado, depois aberturas, paredes e ambientes (R-14). */
function rankOf(issue: Issue, by: Rejection["by"]): number {
  if (by !== null && issue.entityId === by.id && issue.entity === by.entity)
    return 0;
  switch (issue.entity) {
    case "opening":
      return 1;
    case "wall":
      return 2;
    case "room":
      return 3;
    default:
      return 4;
  }
}

/**
 * Os problemas de um projeto candidato, em linhas. Até três aberturas, e a quantidade das demais. Linhas iguais
 * aparecem uma vez.
 */
export function issueLines(
  issues: readonly Issue[],
  by: Rejection["by"],
  context: RejectionContext,
  heightMm: number | null = null,
): readonly string[] {
  const ranked = issues
    .map((issue, index) => ({ issue, index, rank: rankOf(issue, by) }))
    .toSorted((a, b) => a.rank - b.rank || a.index - b.index);
  const lines: string[] = [];
  const openingLines = new Set<string>();
  for (const { issue } of ranked) {
    const line = issueText(issue, context, heightMm);
    if (issue.entity === "opening") openingLines.add(line);
    else if (!lines.includes(line)) lines.push(line);
  }
  const shown = [...openingLines].slice(0, MAX_OPENING_LINES);
  const rest = openingLines.size - shown.length;
  const opening = rest > 0 ? [...shown, `E mais ${String(rest)}.`] : shown;
  // O elemento editado, quando não é uma abertura, vem antes delas.
  const firstIsOpening = ranked[0]?.issue.entity === "opening";
  const edited = ranked[0]?.rank === 0 && !firstIsOpening;
  return edited
    ? [...lines.slice(0, 1), ...opening, ...lines.slice(1)]
    : [...opening, ...lines];
}

/**
 * O texto de uma recusa de `proposeEdit`. `heightMm` é a altura pedida em todas as paredes, quando é o caso: muda a
 * frase das aberturas que não cabem.
 */
export function editRejectionText(
  rejection: Rejection,
  context: RejectionContext,
  heightMm: number | null = null,
): string {
  const { reason, limits, issues, by, moveReason } = rejection;
  switch (reason) {
    case "move-refused":
      return moveReason
        ? moveRefusalText(
            {
              reason: moveReason,
              by:
                by?.entity === "wall" ||
                by?.entity === "opening" ||
                by?.entity === "virtualBoundary"
                  ? by
                  : null,
            },
            context,
          )
        : GENERIC_TEXT;
    case "invalid-value":
      return NOT_A_NUMBER;
    case "out-of-range":
      return limits
        ? `Use um valor entre ${formatLength(limits.minimumMm)} e ${formatLength(limits.maximumMm)}.`
        : GENERIC_TEXT;
    case "unintended-change":
      return UNINTENDED_TEXT;
    case "stale-list":
      return STALE_LIST_TEXT;
    case "invalid-name":
      return NAME_TEXT;
    case "invalid-color":
      return COLOR_TEXT;
    case "too-many-colors":
      return TOO_MANY_COLORS_TEXT;
    case "link-changed":
      return by?.entity === "opening"
        ? `${context.names.opening(by.id)} passaria a ligar outros ambientes.`
        : GENERIC_TEXT;
    case "not-found":
      return NOT_FOUND_TEXT;
    case "invalid-project": {
      const lines = issueLines(issues, by, context, heightMm);
      return lines.length > 0 ? lines.join(" ") : GENERIC_TEXT;
    }
    // Só operações de objeto recusam por estes motivos (SPEC-005, A-09). A tela não repete a regra: dá o texto.
    case "too-many-objects":
      return TOO_MANY_OBJECTS_TEXT;
    case "no-insertion-point":
      return NO_INSERTION_POINT_TEXT;
    case "outside-envelope":
      return OUTSIDE_ENVELOPE_TEXT;
    // Só operações do orçamento recusam por estes motivos (SPEC-007).
    case "invalid-material":
      return INVALID_MATERIAL_TEXT;
    case "wrong-material-type":
      return WRONG_MATERIAL_TYPE_TEXT;
    case "too-many-materials":
      return TOO_MANY_MATERIALS_TEXT;
    case "too-many-applications":
      return TOO_MANY_APPLICATIONS_TEXT;
    case "too-many-links":
      return TOO_MANY_LINKS_TEXT;
    case "house-too-large":
      return rejection.alreadyTooLarge
        ? "O projeto está grande demais para ser salvo."
        : "O projeto ficaria grande demais para ser salvo.";
  }
}

/** A recusa de uma alteração, completa. */
export const editRejectionMessage = (
  rejection: Rejection,
  context: RejectionContext,
  heightMm: number | null = null,
): string => {
  const message = withNothingChanged(
    editRejectionText(rejection, context, heightMm),
  );
  // A saída de quem já passou do máximo vem depois de "Nada foi alterado." (contracts/limits.md § A-10).
  return rejection.alreadyTooLarge
    ? `${message} Desfaça mudanças ou remova itens.`
    : message;
};
