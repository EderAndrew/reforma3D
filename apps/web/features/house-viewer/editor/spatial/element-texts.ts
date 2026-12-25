/**
 * Os textos da conferência no painel do elemento (SPEC-006, contracts/ui-spatial.md § Painel). "Encostado" nunca é apoio,
 * fixação nem estabilidade (FR-024, FR-041), e nada afirma que cabe ou passa (FR-162).
 */
import type { Touching } from "@repo/spatial-validation/relations";

import { OUTSIDE_ROOMS } from "../element-list-items";

import type { LabelOf, WallName } from "./finding-texts";

export const PANEL_TEXTS = {
  title: "Conferência deste elemento",
  empty: "Nenhum resultado sobre este elemento.",
  // Numa análise incompleta, a falta de resultado não é afirmada (SC-023).
  incomplete: "Nenhum resultado na lista. A conferência está incompleta.",
} as const;

export const DOOR_LEAF_TEXT = "A abertura da folha não é conferida.";

const SIDES: Readonly<Record<Touching["side"], string>> = {
  front: "na frente",
  back: "atrás",
  left: "à esquerda",
  right: "à direita",
  above: "em cima",
  below: "embaixo",
};

const listed = (items: readonly string[]) =>
  items.length < 2
    ? items.join("")
    : `${items.slice(0, -1).join(", ")} e ${items.at(-1) ?? ""}`;

export const roomsText = (rooms: readonly string[]) =>
  rooms.length === 0
    ? `Ambientes que ocupa: ${OUTSIDE_ROOMS.toLowerCase()}.`
    : `${rooms.length === 1 ? "Ambiente que ocupa" : "Ambientes que ocupa"}: ${listed(rooms)}.`;

export function touchingText(
  touching: readonly Touching[],
  label: LabelOf,
  wallName: WallName,
): string {
  const parts = touching.map(({ element, side }) => {
    const name =
      element.entity === "wall" ? wallName(element.id) : label(element.id);
    const lower =
      element.entity === "wall"
        ? name.charAt(0).toLowerCase() + name.slice(1)
        : name;
    return `${lower} (${SIDES[side]})`;
  });
  // Como rótulo, "Encostado em" não concorda com o nome do tipo (FR-041).
  return `Encostado em: ${listed(parts)}.`;
}

export const partsClearText = (label: string) =>
  `Em parte no espaço de ${label}, sem partes que se cruzam.`;
