/**
 * As propriedades de cada elemento da casa (SPEC-004, FR-040, FR-043, FR-044). Funções puras, só a partir do projeto e da
 * análise do Geometry Core: nenhum valor é calculado aqui, e o que não pôde ser calculado vem como "Não calculado", e
 * nunca como zero. Os valores arredondados valem só para o texto.
 *
 * Este módulo descreve o que a tela mostra. Os campos de edição vêm com as histórias seguintes.
 */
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

/**
 * `input` é uma medida de entrada, que a pessoa poderá mudar, com origem e situação. `calculated` é só leitura, derivada
 * pelo Geometry Core.
 */
export type PropertyKind = "input" | "calculated";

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
}

export interface ElementProperties {
  readonly kind: string;
  readonly properties: readonly Property[];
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
});

const input = (
  id: string,
  label: string,
  measure: Measurement,
  valueMm: number | null,
): Property => ({
  id,
  label,
  kind: "input",
  value: valueMm === null ? NOT_CALCULATED : formatLength(valueMm),
  state: measurementStateOf(measure.source, measure.status),
  isUnreviewed: measure.status !== "confirmed",
});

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
      input("height", "Altura", wall.height, wall.height.value),
      input("thickness", "Espessura", wall.thickness, wall.thickness.value),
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
  return {
    kind: "Ambiente",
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
      ),
      input(
        "height",
        "Altura",
        opening.height,
        available ? measured.heightMm : null,
      ),
      input(
        "offset",
        corner
          ? `Distância até o canto com ${names.wall(corner)}`
          : "Distância até a ponta do trecho de parede",
        opening.offset,
        gap?.gapMm ?? null,
      ),
      ...(opening.type === "window"
        ? [
            input(
              "elevation",
              "Distância do chão",
              opening.elevation,
              available ? measured.elevationMm : null,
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
