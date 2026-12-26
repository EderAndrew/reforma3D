/**
 * Os textos da lista e do detalhe da conferência do espaço (SPEC-006, contracts/ui-spatial.md § Lista e detalhe).
 * Funções puras. Os nomes são lidos da casa atual, sempre com o tipo e entre aspas (SEC-012), e nenhum texto afirma que
 * algo cabe, passa ou está seguro (FR-162).
 */
import { typeOf } from "@repo/furniture/catalog";
import type { FurnitureObject } from "@repo/furniture/object";
import type { Project } from "@repo/geometry/project";
import type {
  Category,
  Certainty,
  ElementRef,
  Finding,
  Measure,
  Severity,
} from "@repo/spatial-validation/analyze";

import { formatLength } from "../../format";
import { OUTSIDE_ROOMS } from "../element-list-items";

export const LIST_TEXTS = {
  title: "Resultados da conferência",
  show: "Ver a conferência",
  waiting: "Em espera: o móvel está mudando de lugar.",
  empty: "Nenhum resultado na lista.",
  info: "Informações",
  severity: "Gravidade",
  allSeverities: "Todas",
  room: "Ambiente",
  allRooms: "Todos",
  previous: "Anterior",
  next: "Próximo",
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

const CATEGORY_TITLES: Partial<Record<Category, string>> = {
  "K-01": "Móveis no mesmo espaço",
  "K-02": "Possível conflito",
  "K-03": "Sobre tapete",
  "K-04": "Móveis que atravessam paredes",
  "K-05": "Portas e passagens ocupadas",
  "K-06": "Janelas ocupadas",
  "K-07": "Menos que o pedido em frente a portas e passagens",
  "K-08": "Móveis em parte fora da casa",
  "K-09": "Móveis fora da casa",
  "K-10": "Móveis mais altos que as paredes",
  "K-11": "Móveis sem nada encostado",
  "K-12": "Tapetes em portas e passagens",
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

export type WallName = (wallId: string) => string;
export type OpeningName = (openingId: string) => string;

/** Para um nome ficar no meio de uma frase. */
const lowerFirst = (name: string) =>
  name.charAt(0).toLowerCase() + name.slice(1);

/**
 * Como cada parede do resultado é chamada no meio de uma frase. Duas de mesmo nome são numeradas, na ordem do
 * resultado, para nenhuma parecer citada duas vezes (SC-005).
 */
function wallsOf(finding: Finding, wallName: WallName): Map<string, string> {
  const walls = finding.elements.filter(({ entity }) => entity === "wall");
  const names = new Map<string, string>();
  for (const [name, same] of Map.groupBy(walls, ({ id }) => wallName(id))) {
    const lower = lowerFirst(name);
    same.forEach(({ id }, index) => {
      const order = same.length > 1 ? ` (${String(index + 1)})` : "";
      names.set(id, `${lower}${order}`);
    });
  }
  // Na ordem do resultado, e não na dos nomes.
  return new Map(walls.map(({ id }) => [id, names.get(id) ?? ""]));
}

const lengthOf = ({ measures }: Finding, wanted: Measure["name"]) =>
  formatLength(measures.find(({ name }) => name === wanted)?.valueMm ?? 0);

export function sentenceOf(
  finding: Finding,
  label: LabelOf,
  wallName: WallName,
  openingName: OpeningName,
  roomName: (roomId: string) => string,
): string {
  const [first = "", second = ""] = finding.elements.map(({ id }) => label(id));
  const walls = [...wallsOf(finding, wallName).values()].map(
    (name) => `a ${name}`,
  );
  // "porta …", "passagem …" ou "janela …": os três são femininos.
  const [opening] = finding.elements
    .filter(({ entity }) => entity === "opening")
    .map(({ id }) => lowerFirst(openingName(id)));
  const objects = finding.elements
    .filter(({ entity }) => entity === "object")
    .map(({ id }) => label(id));
  switch (finding.category) {
    case "K-01":
      return `${first} e ${second} ocupam o mesmo espaço.`;
    case "K-02": {
      const house = opening ? [`a ${opening}`] : walls;
      if (house.length > 0)
        return `Pode haver um conflito entre ${first} e ${listed(house)}. Não foi possível comparar o desenho do móvel com ela.`;
      return `Pode haver um conflito entre ${first} e ${second}. Não foi possível comparar o desenho dos dois.`;
    }
    // O relatório traz o tapete antes do objeto.
    case "K-03":
      return `${second} está sobre o ${first}.`;
    case "K-04":
      return `${first} atravessa ${listed(walls)}.`;
    case "K-05":
      return finding.extent === "whole"
        ? `A ${opening ?? ""} está ocupada por inteiro.`
        : `A ${opening ?? ""} está ocupada em parte. ${measureTexts(finding).join(" ")}`;
    case "K-06":
      return `${listed(objects)} ${objects.length > 1 ? "ocupam" : "ocupa"} parte da ${opening ?? ""}.`;
    // Sem "parte do": o nome do tipo pode ser masculino ou feminino.
    case "K-07": {
      const rooms = finding.place.roomIds.map(roomName);
      const side =
        rooms.length === 0
          ? "do lado de fora dos ambientes"
          : `do lado ${rooms.length === 1 ? "do ambiente" : "dos ambientes"} ${listed(rooms)}`;
      return `Há ${lengthOf(finding, "frontDistance")} livres em frente à ${opening ?? ""}, ${side}. Você pediu ${lengthOf(finding, "requested")}.`;
    }
    case "K-08":
      return `${first} está em parte fora dos ambientes e das paredes da casa.`;
    case "K-09":
      return `${first} está fora dos ambientes e das paredes da casa.`;
    // Sem "é mais alto": o nome do tipo pode ser masculino ou feminino.
    case "K-10":
      return `O topo de ${first} fica acima das paredes do ambiente: ${lengthOf(finding, "objectTop")} e ${lengthOf(finding, "wallTop")}. O sistema não conhece o teto.`;
    case "K-11":
      return `${first} está a ${lengthOf(finding, "floorDistance")} do chão, sem nada encostado.`;
    case "K-12":
      return `${first} está na ${opening ?? ""}.`;
    default:
      return `Resultado sobre ${finding.elements.map(({ id }) => label(id)).join(" e ")}.`;
  }
}

export interface DetailContext {
  readonly objects: readonly FurnitureObject[];
  readonly label: LabelOf;
  readonly roomName: (roomId: string) => string;
  /** Só é preciso para os resultados com paredes. */
  readonly wallName?: WallName;
  /** Para dizer se o resultado usa medida ainda não revisada. */
  readonly project?: Project;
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

const OPENING_MEASURES: Partial<Record<Measure["name"], string>> = {
  freeWidth: "Largura livre",
  occupiedWidth: "Largura ocupada",
  occupiedHeight: "Altura ocupada",
};

/** As medidas de um vão. Ocupado por inteiro, não há largura livre a dizer (FR-061). */
const measureTexts = ({ measures, extent }: Finding): string[] =>
  measures.flatMap(({ name, valueMm }) => {
    const title = OPENING_MEASURES[name];
    return title === undefined || extent === "whole"
      ? []
      : [`${title}: ${formatLength(valueMm)}.`];
  });

/** "Quanto afastar": um só entre móveis, e um por parede. Sem o nome da parede, nada é dito sobre ela. */
function measureOf(
  finding: Finding,
  { wallName }: DetailContext,
): string | null {
  const walls = wallName
    ? wallsOf(finding, wallName)
    : new Map<string, string>();
  const sentences = finding.measures.flatMap(({ name, valueMm, of }) => {
    if (name !== "separation") return [];
    const from = of ? walls.get(of.id) : "";
    if (from === undefined) return [];
    return [
      `Para separar${from ? ` da ${from}` : ""}, afaste ${formatLength(valueMm)}.`,
    ];
  });
  return [...sentences, ...measureTexts(finding)].join(" ") || null;
}

/** As medidas dos móveis que entram no resultado. */
function catalogLimitsOf(
  finding: Finding,
  { objects, label }: DetailContext,
): string[] {
  return finding.elements.flatMap(({ entity, id }) => {
    if (entity !== "object") return [];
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

interface Measured {
  readonly status: string;
}
const isUnreviewed = (...measures: readonly Measured[]) =>
  measures.some(({ status }) => status !== "confirmed");

/**
 * O resultado depende de medida da casa ainda não revisada (FR-104): das paredes e dos vãos citados; nos limites da casa,
 * de qualquer parede; e, na altura, das paredes dos ambientes ocupados.
 */
function usesUnreviewed(
  { category, elements, place }: Finding,
  { walls, openings, rooms }: Project,
): boolean {
  const cited = (entity: "wall" | "opening") =>
    elements.filter((ref) => ref.entity === entity).map(({ id }) => id);
  const openingIds = new Set(cited("opening"));
  const own = openings.filter(({ id }) => openingIds.has(id));
  const wallIds = new Set([
    ...cited("wall"),
    ...own.map(({ wallId }) => wallId),
    ...(category === "K-08" || category === "K-09"
      ? walls.map(({ id }) => id)
      : []),
    ...(category === "K-10"
      ? rooms
          .filter(({ id }) => place.roomIds.includes(id))
          .flatMap((room) => room.walls.map(({ wallId }) => wallId))
      : []),
  ]);
  return (
    walls.some(
      (wall) =>
        wallIds.has(wall.id) &&
        isUnreviewed(
          wall.start,
          wall.end,
          wall.thickness,
          wall.height,
          wall.baseElevation,
        ),
    ) ||
    own.some(({ offset, width, height, elevation }) =>
      isUnreviewed(offset, width, height, elevation),
    )
  );
}

function boundOf({ category, certainty }: Finding): string {
  // O K-10 é possível porque não há teto, e não por falta do desenho.
  if (category === "K-10") return "A comparação é só com a altura das paredes.";
  return certainty === "identified"
    ? "Vale no desenho e nas medidas da casa, e não no produto real."
    : "Só o espaço que cada um ocupa por fora foi comparado.";
}

export function detailOf(
  finding: Finding,
  context: DetailContext,
): FindingDetailText {
  return {
    room: listed(finding.place.roomIds.map(context.roomName)) || OUTSIDE_ROOMS,
    measure: measureOf(finding, context),
    certainty: CERTAINTY_TEXTS[finding.certainty],
    limits: [
      boundOf(finding),
      ...catalogLimitsOf(finding, context),
      ...(context.project && usesUnreviewed(finding, context.project)
        ? [
            "Usa medida da casa ainda não revisada. Com a medida real, o resultado pode mudar.",
          ]
        : []),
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

/** Com filtro, o total sem filtro continua à vista (FR-135). */
export const filteredLineOf = (
  shown: number,
  total: number,
  isIncomplete: boolean,
): string =>
  `${shown === 0 ? "Nenhum resultado com esse filtro. " : ""}Com o filtro: ${formatCount(shown)} de ${amount(total, isIncomplete)}.`;

export const moreText = (step: number): string =>
  `Mostrar mais ${formatCount(step)}`;

/** Um controle de seleção por elemento do resultado, na ordem dele, com o nome que a frase usa (FR-133, NFR-013). */
export function selectTextsOf(
  finding: Finding,
  label: LabelOf,
  wallName: WallName,
  openingName: OpeningName,
): readonly { readonly element: ElementRef; readonly text: string }[] {
  const walls = wallsOf(finding, wallName);
  return finding.elements.map((element) => {
    const { entity, id } = element;
    const name =
      entity === "object"
        ? label(id)
        : entity === "wall"
          ? (walls.get(id) ?? "")
          : lowerFirst(openingName(id));
    return { element, text: `Selecionar ${name}` };
  });
}
