/**
 * Os seletores de cor de cada elemento (SPEC-004, FR-090 a FR-093, FR-098). Funções puras: dizem quais seletores
 * existem, qual é a cor de cada um, e o pedido e a prévia que cada escolha gera. A cor é sempre texto com nome ou código,
 * e nunca é apresentada como tinta, marca ou quantidade (FR-098).
 */
import type { Color, WallStretch } from "@repo/editor/appearance";
import type { Edit } from "@repo/editor/edits";
import { proposeEdit } from "@repo/editor/edits";
import type { House } from "@repo/editor/house";

import type { PaintPreview } from "../scene/paint";
import { FLOORS, ROLE_COLORS, SWATCHES, floorColorsOf } from "../scene/palette";

import type { Selection } from "./editor-store";
import type { ElementNames } from "./element-names";

export type CurrentColor =
  | { readonly kind: "default" }
  | { readonly kind: "color"; readonly color: Color }
  /** Só nas paredes de um ambiente: nem todas têm a mesma cor. */
  | { readonly kind: "mixed" };

export interface ColorSection {
  readonly kind: "face" | "floor" | "walls";
  readonly legend: string;
  readonly current: CurrentColor;
  /** A cor que o campo de cor própria mostra enquanto nada foi escolhido: a que a cena desenha. */
  readonly fallback: Color;
  /** O pedido de uma escolha. `null` restaura o padrão. */
  readonly edit: (color: Color | null) => Edit;
  readonly preview: (color: Color) => PaintPreview;
  /** O passo no histórico, em palavras (FR-117). */
  readonly label: (color: Color | null) => string;
}

/** "Azul claro, #c3d9e8", ou só o código de uma cor própria. */
export function describeColor(current: CurrentColor): string {
  if (current.kind === "default") return "Cor padrão";
  if (current.kind === "mixed") return "Cores diferentes";
  const swatch = SWATCHES.find(({ color }) => color === current.color);
  return swatch ? `${swatch.name}, ${swatch.color}` : current.color;
}

export function colorSectionsOf(
  selection: Selection,
  house: House,
  names: ElementNames,
): readonly ColorSection[] {
  if (selection.kind === "face") {
    const { wallId, side, roomId } = selection;
    const stretch: WallStretch = { wallId, side, roomId };
    // Um lado que não dá para um ambiente nem para fora não aceita cor (FR-094).
    if (!isPaintable(house, stretch)) return [];
    return [
      wallSection(
        "face",
        "Cor deste lado",
        [stretch],
        house,
        names.of(selection),
      ),
    ];
  }
  if (selection.kind === "room") {
    const { roomId } = selection;
    const room = house.project.rooms.find(({ id }) => id === roomId);
    if (!room) return [];
    const name = names.room(roomId);
    const stretches = room.walls.map(({ wallId, side }) => ({
      wallId,
      side,
      roomId,
    }));
    return [
      floorSection(roomId, name, house),
      wallSection("walls", "Pintar todas as paredes", stretches, house, name),
    ];
  }
  return [];
}

const isPaintable = (house: House, stretch: WallStretch): boolean =>
  proposeEdit(house, {
    type: "wall-color",
    targets: [stretch],
    color: "#ffffff",
  }).ok;

function wallSection(
  kind: "face" | "walls",
  legend: string,
  targets: readonly WallStretch[],
  house: House,
  where: string,
): ColorSection {
  const colors = targets.map(
    (target) =>
      house.appearance.walls.find(
        ({ wallId, side, roomId }) =>
          wallId === target.wallId &&
          side === target.side &&
          roomId === target.roomId,
      )?.color ?? null,
  );
  const [first = null] = colors;
  const current: CurrentColor = !colors.every((color) => color === first)
    ? { kind: "mixed" }
    : first === null
      ? { kind: "default" }
      : { kind: "color", color: first };
  const what = kind === "face" ? `de ${where}` : `das paredes de ${where}`;
  return {
    kind,
    legend,
    current,
    fallback: ROLE_COLORS.face,
    edit: (color) => ({ type: "wall-color", targets, color }),
    preview: (color) => ({ kind: "walls", targets, color }),
    label: (color) => (color === null ? `cor padrão ${what}` : `cor ${what}`),
  };
}

function floorSection(
  roomId: string,
  name: string,
  house: House,
): ColorSection {
  const chosen = house.appearance.floors.find(
    (floor) => floor.roomId === roomId,
  );
  return {
    kind: "floor",
    legend: "Cor do piso",
    current: chosen
      ? { kind: "color", color: chosen.color }
      : { kind: "default" },
    fallback: floorColorsOf(house.project).get(roomId) ?? FLOORS[0],
    edit: (color) => ({ type: "floor-color", roomId, color }),
    preview: (color) => ({ kind: "floor", roomId, color }),
    label: (color) =>
      color === null
        ? `cor padrão do piso de ${name}`
        : `cor do piso de ${name}`,
  };
}
