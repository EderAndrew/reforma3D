/**
 * Os textos da lista e do detalhe da conferência do espaço (SPEC-006, contracts/ui-spatial.md § Lista e detalhe).
 * Funções puras. Os nomes são lidos da casa atual, sempre com o tipo e entre aspas (SEC-012), e nenhum texto afirma que
 * algo cabe, passa ou está seguro (FR-162).
 */
import { typeOf } from "@repo/furniture/catalog";
import type { FurnitureObject } from "@repo/furniture/object";
import type {
  Category,
  Certainty,
  Finding,
  Severity,
} from "@repo/spatial-validation/analyze";

import { formatLength } from "../../format";
import { OUTSIDE_ROOMS } from "../element-list-items";

export const LIST_TEXTS = {
  title: "Resultados da conferência",
  show: "Ver a conferência",
  empty: "Nenhum resultado na lista.",
  info: "Informações",
} as const;

export const SEVERITY_TEXTS: Readonly<Record<Severity, string>> = {
  conflict: "Conflito",
  attention: "Atenção",
  info: "Informação",
};

const CERTAINTY_TEXTS: Readonly<Record<Certainty, string>> = {
  identified: "Identificado",
  possible: "Possível",
};

/** As categorias que o sistema confere hoje. As de parede, porta e limites chegam na etapa 006.2. */
const CATEGORY_TITLES: Partial<Record<Category, string>> = {
  "K-01": "Móveis no mesmo espaço",
  "K-02": "Possível conflito entre móveis",
  "K-03": "Sobre tapete",
};

/** Quantos caracteres de um nome aparecem antes das reticências (SEC-007). */
const NAME_LENGTH = 40;

const number = new Intl.NumberFormat("pt-BR");
export const formatCount = (count: number): string => number.format(count);

export type LabelOf = (objectId: string) => string;

const quoted = ({ type, name }: FurnitureObject) =>
  `${typeOf(type).name} "${name.length > NAME_LENGTH ? `${name.slice(0, NAME_LENGTH - 1)}…` : name}"`;

/**
 * `Sofá "Sofá 2"`. Dois iguais são distinguidos pelo ambiente e, no mesmo ambiente, por um número na ordem das
 * identidades (EC-68). `roomOf` só é chamado para os repetidos.
 */
export function labelsOf(
  objects: readonly FurnitureObject[],
  roomOf: (object: FurnitureObject) => string,
): LabelOf {
  const labels = new Map<string, string>();
  for (const [label, group] of Map.groupBy(objects, quoted)) {
    const [only] = group;
    if (only && group.length === 1) {
      labels.set(only.id, label);
      continue;
    }
    for (const [room, inRoom] of Map.groupBy(group, roomOf)) {
      const sorted = inRoom.toSorted((a, b) =>
        a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
      );
      sorted.forEach(({ id }, index) => {
        const order = sorted.length > 1 ? `, ${String(index + 1)}` : "";
        labels.set(id, `${label} (${room}${order})`);
      });
    }
  }
  return (objectId) => labels.get(objectId) ?? "";
}

export function sentenceOf(finding: Finding, label: LabelOf): string {
  const [first = "", second = ""] = finding.elements.map(({ id }) => label(id));
  switch (finding.category) {
    case "K-01":
      return `${first} e ${second} ocupam o mesmo espaço.`;
    case "K-02":
      return `Pode haver um conflito entre ${first} e ${second}. Não foi possível comparar o desenho dos dois.`;
    // O relatório traz o tapete antes do objeto.
    case "K-03":
      return `${second} está sobre o ${first}.`;
    default:
      return `Resultado sobre ${finding.elements.map(({ id }) => label(id)).join(" e ")}.`;
  }
}

export interface DetailContext {
  readonly objects: readonly FurnitureObject[];
  readonly label: LabelOf;
  readonly roomName: (roomId: string) => string;
}

export interface FindingDetailText {
  readonly room: string;
  readonly measure: string | null;
  readonly certainty: string;
  /** O que limita a conclusão (FR-017, FR-104). */
  readonly limits: readonly string[];
}

const DIMENSIONS = [
  ["width", "largura"],
  ["depth", "profundidade"],
  ["height", "altura"],
] as const;

const listed = (items: readonly string[]) =>
  items.length < 2
    ? items.join("")
    : `${items.slice(0, -1).join(", ")} e ${items.at(-1) ?? ""}`;

/** Só as medidas dos móveis entram nestas categorias: nenhuma depende de medida da casa. */
function catalogLimitsOf(
  finding: Finding,
  { objects, label }: DetailContext,
): string[] {
  return finding.elements.flatMap(({ id }) => {
    const object = objects.find((candidate) => candidate.id === id);
    if (!object) return [];
    const standard = DIMENSIONS.filter(
      ([key]) => object.sizeOrigin[key] === "catalog",
    ).map(([, name]) => name);
    return standard.length === 0
      ? []
      : [
          `Usa a medida padrão do catálogo em ${label(id)}: ${listed(standard)}. Com a medida real, o resultado pode mudar.`,
        ];
  });
}

export function detailOf(
  finding: Finding,
  context: DetailContext,
): FindingDetailText {
  const separation = finding.measures.find(({ name }) => name === "separation");
  return {
    room: listed(finding.place.roomIds.map(context.roomName)) || OUTSIDE_ROOMS,
    measure: separation
      ? `Para separar, afaste ${formatLength(separation.valueMm)}.`
      : null,
    certainty: CERTAINTY_TEXTS[finding.certainty],
    limits: [
      finding.certainty === "identified"
        ? "Vale no desenho e nas medidas da casa, e não no produto real."
        : "Só o espaço que cada um ocupa por fora foi comparado.",
      ...catalogLimitsOf(finding, context),
    ],
  };
}

/** Numa análise incompleta a quantidade é um mínimo, e nunca um total (FR-136, SC-023). */
const amount = (count: number, isIncomplete: boolean) =>
  `${isIncomplete ? "ao menos " : ""}${formatCount(count)}`;

export const categoryTitleOf = (
  category: Category,
  count: number,
  isIncomplete: boolean,
): string =>
  `${CATEGORY_TITLES[category] ?? "Outros resultados"}: ${amount(count, isIncomplete)}`;

export const countLineOf = (
  shown: number,
  total: number,
  isIncomplete: boolean,
): string =>
  `Mostrando ${formatCount(shown)} de ${amount(total, isIncomplete)}.${isIncomplete ? "" : " Todos foram conferidos."}`;

export const moreText = (step: number): string =>
  `Mostrar mais ${formatCount(step)}`;

export const selectText = (label: string): string => `Selecionar ${label}`;
