/**
 * As propriedades de cada elemento da casa (SPEC-004, FR-040, FR-043, FR-044). Funções puras, só a partir do projeto e da
 * análise do Geometry Core: nenhum valor é calculado aqui, e o que não pôde ser calculado vem como "Não calculado", e
 * nunca como zero. Os valores arredondados valem só para o texto.
 *
 * Este módulo descreve o que a tela mostra. Os campos de edição vêm com as histórias seguintes.
 */
import type { ConfirmItem } from "@repo/editor/edits";
import type { Analysis } from "@repo/geometry/analysis";
import { openingGapOf } from "@repo/geometry/opening-position";
import type {
  Measurement,
  Opening,
  OpeningType,
  Project,
  Wall,
  WallSide,
} from "@repo/geometry/project";

import { formatArea, formatLength } from "../format";
import { measurementStateOf, NOT_CALCULATED } from "../review-texts";

import type { Selection } from "./editor-store";
import type { ElementNames } from "./element-names";
import {
  keyOf,
  refOf,
  type HouseMeasureTarget,
  type MeasureTarget,
  type NameTarget,
} from "./pending-value";

/**
 * `input` é uma medida de entrada, que a pessoa poderá mudar, com origem e situação. `calculated` é só leitura, derivada
 * pelo Geometry Core.
 */
export type PropertyKind = "input" | "calculated";

/** O que se pode mudar nesta medida de entrada (FR-060). */
export interface PropertyEditor {
  readonly key: string;
  readonly target: MeasureTarget;
  /** O valor de hoje, em milímetros. */
  readonly valueMm: number;
  /** Quem cresce e para onde, em palavras da casa (FR-063). */
  readonly help: string;
  /** O passo do histórico: "altura da parede …" (FR-117). */
  readonly historyLabel: string;
  /** O que "Marcar como revisada" leva. `null` quando já está revisada (FR-077). */
  readonly confirm: ConfirmItem | null;
  /**
   * Aplicar o mesmo valor ainda é uma alteração: a medida de um objeto com origem "padrão do catálogo" passa a "informada"
   * (SPEC-005, FR-026, EC-56).
   */
  readonly reapplies?: boolean;
}

export interface Property {
  readonly id: string;
  /** Nome em linguagem comum. */
  readonly label: string;
  readonly kind: PropertyKind;
  /** Já com unidade: "14,00 m²", "15,00 m", "Não calculado". */
  readonly value: string;
  /** "Informada no projeto · não revisada". `null` em um valor calculado. */
  readonly state: string | null;
  /** A medida de entrada ainda não foi revisada. */
  readonly isUnreviewed: boolean;
  /** `null` quando a medida não é editável nesta tela, ou é só um resultado. */
  readonly editor: PropertyEditor | null;
}

/** O nome de um elemento que a pessoa pode mudar: um texto, e não uma medida (FR-100). */
export interface NameEditor {
  readonly key: string;
  readonly target: NameTarget;
  /** O nome de hoje, como está no projeto. */
  readonly value: string;
  /** O passo do histórico: "nome do ambiente …" (FR-117). */
  readonly historyLabel: string;
}

export interface ElementProperties {
  readonly kind: string;
  readonly properties: readonly Property[];
  /** Só o ambiente tem nome editável aqui. */
  readonly name?: NameEditor;
}

const TYPE_WORDS: Readonly<Record<OpeningType, string>> = {
  door: "Porta",
  window: "Janela",
  passage: "Passagem",
};

const REVIEWED = "Medidas revisadas";
const UNREVIEWED = "Há medidas não revisadas";

const calculated = (id: string, label: string, value: string): Property => ({
  id,
  label,
  kind: "calculated",
  value,
  state: null,
  isUnreviewed: false,
  editor: null,
});

/** Como a edição de uma medida é descrita, com o que só quem monta a propriedade sabe. */
interface EditorSpec {
  readonly target: HouseMeasureTarget;
  /** Quando o valor do campo não é o da medida, como a distância até o canto, que a posição no eixo não mostra. */
  readonly valueMm?: number;
  readonly help: string;
  readonly historyLabel: string;
}

const input = (
  id: string,
  label: string,
  measure: Measurement,
  valueMm: number | null,
  spec: EditorSpec | null = null,
): Property => ({
  id,
  label,
  kind: "input",
  value: valueMm === null ? NOT_CALCULATED : formatLength(valueMm),
  state: measurementStateOf(measure.source, measure.status),
  isUnreviewed: measure.status !== "confirmed",
  editor:
    spec === null
      ? null
      : {
          key: keyOf(spec.target),
          target: spec.target,
          valueMm: spec.valueMm ?? measure.value,
          help: spec.help,
          historyLabel: spec.historyLabel,
          confirm:
            measure.status === "confirmed"
              ? null
              : { ref: refOf(spec.target), shown: measure.value },
        },
});

/** Só a primeira letra, para o nome entrar no meio de uma frase. */
const lowered = (name: string): string =>
  name.charAt(0).toLocaleLowerCase("pt-BR") + name.slice(1);

const lengthOf = (valueMm: number | null): string =>
  valueMm === null ? NOT_CALCULATED : formatLength(valueMm);

const situationOf = (isReviewed: boolean): string =>
  isReviewed ? REVIEWED : UNREVIEWED;

const list = new Intl.ListFormat("pt-BR", { type: "conjunction" });
const listed = (items: readonly string[], none: string): string =>
  items.length === 0 ? none : list.format(items);

/** O nome de uma abertura já tem "e": com outro "e" entre elas, não se sabe onde uma acaba. */
const openingsText = (names: readonly string[]): string =>
  names.length === 0 ? "Nenhuma" : names.join("; ");

export function propertiesOf(
  selection: Selection,
  project: Project,
  analysis: Analysis,
  names: ElementNames,
): ElementProperties | null {
  switch (selection.kind) {
    case "wall":
      return wallProperties(selection.wallId, project, analysis, names);
    case "face":
      return faceProperties(selection, project, analysis, names);
    case "room":
      return roomProperties(selection.roomId, project, analysis, names);
    case "opening":
      return openingProperties(selection.openingId, project, analysis, names);
    // O painel do objeto é outro: lê a casa, e não só o projeto (SPEC-005, T057).
    case "object":
      return null;
  }
}

const isWallReviewed = ({ start, end, thickness, height }: Wall): boolean =>
  [start, end, thickness, height].every(({ status }) => status === "confirmed");

/** O que há de um lado da parede. Um lado pode dar para vários ambientes e para fora. */
function sideText(
  wallId: string,
  side: WallSide,
  { surfaces }: Analysis,
  names: ElementNames,
): string {
  const spaces = surfaces
    .filter((surface) => surface.wallId === wallId && surface.side === side)
    .map(({ space }) => spaceText(space, names));
  return listed([...new Set(spaces)], NOT_CALCULATED);
}

function spaceText(
  space: Analysis["surfaces"][number]["space"],
  names: ElementNames,
): string {
  if (space.kind === "room") return names.room(space.roomId);
  return space.kind === "exterior" ? "Lado de fora" : "Espaço sem ambiente";
}

function wallProperties(
  wallId: string,
  project: Project,
  analysis: Analysis,
  names: ElementNames,
): ElementProperties | null {
  const wall = project.walls.find(({ id }) => id === wallId);
  if (!wall) return null;
  const walls = analysis.walls.find(({ id }) => id === wallId);
  const openings = project.openings.filter((o) => o.wallId === wallId);
  return {
    kind: "Parede",
    properties: [
      input("height", "Altura", wall.height, wall.height.value, {
        target: { type: "wall-size", wallId, field: "height" },
        help: "A parede cresce para cima, a partir do chão.",
        historyLabel: `altura da ${lowered(names.wall(wallId))}`,
      }),
      input("thickness", "Espessura", wall.thickness, wall.thickness.value, {
        target: { type: "wall-size", wallId, field: "thickness" },
        help: "A parede cresce metade para cada lado.",
        historyLabel: `espessura da ${lowered(names.wall(wallId))}`,
      }),
      calculated(
        "length",
        "Comprimento",
        lengthOf(walls?.referenceLengthMm ?? null),
      ),
      calculated(
        "left",
        "De um lado",
        sideText(wallId, "left", analysis, names),
      ),
      calculated(
        "right",
        "Do outro lado",
        sideText(wallId, "right", analysis, names),
      ),
      calculated(
        "openings",
        "Aberturas",
        openingsText(openings.map(({ id }) => names.opening(id))),
      ),
      calculated("review", "Situação", situationOf(isWallReviewed(wall))),
    ],
  };
}

function faceProperties(
  selection: Extract<Selection, { kind: "face" }>,
  _project: Project,
  analysis: Analysis,
  names: ElementNames,
): ElementProperties {
  const { wallId, side, roomId } = selection;
  const pieces = analysis.surfaces.filter(
    ({ wallId: id, side: pieceSide, space }) =>
      id === wallId &&
      pieceSide === side &&
      (roomId === null
        ? space.kind !== "room"
        : space.kind === "room" && space.roomId === roomId),
  );
  const isKnown =
    pieces.length > 0 && pieces.every(({ available }) => available);
  // Um lado pode ser cortado em trechos, por exemplo por uma divisória: as medidas são a soma deles.
  const sum = (pick: (piece: AvailablePiece) => number): number | null =>
    isKnown
      ? pieces.reduce(
          (total, piece) => total + (piece.available ? pick(piece) : 0),
          0,
        )
      : null;
  return {
    kind: "Lado de parede",
    properties: [
      calculated("wall", "Parede", names.wall(wallId)),
      calculated(
        "faces",
        "Dá para",
        listed(
          [...new Set(pieces.map(({ space }) => spaceText(space, names)))],
          NOT_CALCULATED,
        ),
      ),
      calculated(
        "length",
        "Comprimento",
        lengthOf(sum(({ lengthMm }) => lengthMm)),
      ),
      calculated(
        "gross",
        "Área bruta",
        formatArea(sum(({ grossAreaMm2 }) => grossAreaMm2)),
      ),
      calculated(
        "openings",
        "Área de aberturas",
        formatArea(sum(({ openingAreaMm2 }) => openingAreaMm2)),
      ),
      calculated(
        "net",
        "Área líquida",
        formatArea(sum(({ netAreaMm2 }) => netAreaMm2)),
      ),
    ],
  };
}

type AvailablePiece = Extract<
  Analysis["surfaces"][number],
  { readonly available: true }
>;

function roomProperties(
  roomId: string,
  project: Project,
  analysis: Analysis,
  names: ElementNames,
): ElementProperties | null {
  const room = analysis.rooms.find(({ id }) => id === roomId);
  if (!room || !project.rooms.some(({ id }) => id === roomId)) return null;
  const openingIds = new Set(
    analysis.openings.flatMap((opening) =>
      opening.available &&
      opening.deductions.some(
        ({ surface }) =>
          surface.space.kind === "room" && surface.space.roomId === roomId,
      )
        ? [opening.id]
        : [],
    ),
  );
  const available = room.available;
  const target: NameTarget = { type: "room-name", roomId };
  const currentName = project.rooms.find(({ id }) => id === roomId)?.name ?? "";
  return {
    kind: "Ambiente",
    name: {
      key: keyOf(target),
      target,
      value: currentName,
      historyLabel: `nome do ambiente ${currentName}`,
    },
    properties: [
      calculated(
        "area",
        "Área útil",
        formatArea(available ? room.usableAreaMm2 : null),
      ),
      calculated(
        "perimeter",
        "Perímetro",
        lengthOf(available ? room.perimeterMm : null),
      ),
      calculated(
        "wall-perimeter",
        "Perímetro com parede",
        lengthOf(available ? room.wallPerimeterMm : null),
      ),
      calculated(
        "virtual-perimeter",
        "Perímetro sem parede",
        lengthOf(available ? room.virtualPerimeterMm : null),
      ),
      calculated(
        "openings",
        "Aberturas",
        openingsText(
          project.openings
            .filter(({ id }) => openingIds.has(id))
            .map(({ id }) => names.opening(id)),
        ),
      ),
      calculated(
        "review",
        "Situação",
        available ? situationOf(room.isConfirmed) : NOT_CALCULATED,
      ),
    ],
  };
}

function openingProperties(
  openingId: string,
  project: Project,
  analysis: Analysis,
  names: ElementNames,
): ElementProperties | null {
  const opening: Opening | undefined = project.openings.find(
    ({ id }) => id === openingId,
  );
  const measured = analysis.openings.find(({ id }) => id === openingId);
  if (!opening || !measured) return null;
  const available = measured.available;
  const rooms = available
    ? [
        ...new Set(
          measured.deductions.flatMap(({ surface: { space } }) =>
            space.kind === "room" ? [space.roomId] : [],
          ),
        ),
      ].map(names.room)
    : [];
  // Pelo canto, medida na face: "início da parede" não diz nada a quem está na casa (FR-064).
  const gap = openingGapOf(analysis, openingId);
  const corner = gap?.cornerWallId ?? null;
  const sees =
    opening.type === "window" ? "Ambientes de cada lado" : "Ambientes que liga";
  return {
    kind: TYPE_WORDS[opening.type],
    properties: [
      input(
        "width",
        "Largura",
        opening.width,
        available ? measured.widthMm : null,
        {
          target: { type: "opening-size", openingId, field: "width" },
          // A ponta de referência é a que a posição usa, e é ela que fica parada (FR-063).
          help: `A ponta ${corner ? `perto do canto com ${names.wall(corner)}` : "do começo do trecho de parede"} fica parada. A abertura cresce para o outro lado.`,
          historyLabel: `largura da ${lowered(names.opening(openingId))}`,
        },
      ),
      input(
        "height",
        "Altura",
        opening.height,
        available ? measured.heightMm : null,
        {
          target: { type: "opening-size", openingId, field: "height" },
          help: "A parte de baixo fica parada.",
          historyLabel: `altura da ${lowered(names.opening(openingId))}`,
        },
      ),
      input(
        "offset",
        corner
          ? `Distância até o canto com ${names.wall(corner)}`
          : "Distância até a ponta do trecho de parede",
        opening.offset,
        gap?.gapMm ?? null,
        gap
          ? {
              target: { type: "opening-gap", openingId },
              valueMm: gap.gapMm,
              help: "Medida pela face da parede. A abertura muda de lugar, com o mesmo tamanho.",
              historyLabel: `posição da ${lowered(names.opening(openingId))}`,
            }
          : null,
      ),
      ...(opening.type === "window"
        ? [
            input(
              "elevation",
              "Distância do chão",
              opening.elevation,
              available ? measured.elevationMm : null,
              {
                target: { type: "opening-size", openingId, field: "elevation" },
                help: "Muda a altura da parte de baixo, sem mudar o tamanho do vão.",
                historyLabel: `distância do chão da ${lowered(names.opening(openingId))}`,
              },
            ),
          ]
        : []),
      calculated("type", "Tipo", TYPE_WORDS[opening.type]),
      calculated("wall", "Parede", names.wall(opening.wallId)),
      calculated("rooms", sees, listed(rooms, "Nenhum ambiente")),
      calculated(
        "area",
        "Área do vão",
        formatArea(available ? measured.areaMm2 : null),
      ),
    ],
  };
}
