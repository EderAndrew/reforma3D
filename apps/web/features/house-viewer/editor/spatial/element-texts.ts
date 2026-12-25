/**
 * Os textos da conferência no painel do elemento (SPEC-006, contracts/ui-spatial.md § Painel). "Encostado" nunca é apoio,
 * fixação nem estabilidade (FR-024, FR-041), e nada afirma que cabe ou passa (FR-162).
 */
import type { Distance } from "@repo/spatial-validation/distances";
import type { Touching } from "@repo/spatial-validation/relations";

import { formatLength } from "../../format";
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

/** O nome no meio de uma frase: o da parede perde a maiúscula, e o do móvel é o nome que a pessoa vê. */
function nameOf(
  { entity, id }: Touching["element"],
  label: LabelOf,
  wallName: WallName,
): string {
  if (entity !== "wall") return label(id);
  const name = wallName(id);
  return name.charAt(0).toLowerCase() + name.slice(1);
}

export function touchingText(
  touching: readonly Touching[],
  label: LabelOf,
  wallName: WallName,
): string {
  const parts = touching.map(
    ({ element, side }) =>
      `${nameOf(element, label, wallName)} (${SIDES[side]})`,
  );
  // Como rótulo, "Encostado em" não concorda com o nome do tipo (FR-041).
  return `Encostado em: ${listed(parts)}.`;
}

export const partsClearText = (label: string) =>
  `Em parte no espaço de ${label}, sem partes que se cruzam.`;

export const SPACE_TEXTS = {
  title: "Espaço em volta",
  // Entre superfícies, com o sentido em palavras (FR-081, FR-084).
  hint: "Distância livre a partir de cada face do móvel, até a primeira superfície à frente dela. Tapete no chão, limite virtual e vão não contam.",
  outside: "Este móvel está todo fora da casa: não há distâncias.",
  // Um elemento que não pôde ser conferido pode ser o obstáculo mais próximo (SC-023).
  incomplete: "A conferência está incompleta: pode faltar um obstáculo.",
} as const;

/** Os lados do próprio móvel, na ordem em que o painel os mostra. */
export const SPACE_SIDES = [
  ["front", "Frente"],
  ["back", "Trás"],
  ["left", "Esquerda"],
  ["right", "Direita"],
] as const;

/** Sem artigo antes do nome: o gênero do nome dado pela pessoa não é conhecido (FR-085). */
export function distanceText(
  distance: Distance,
  label: LabelOf,
  wallName: WallName,
): string {
  if (distance.kind === "none") return "Nada encontrado até o limite da casa.";
  const name = nameOf(distance.obstacle, label, wallName);
  return distance.kind === "inside"
    ? `${formatLength(0)}: este lado já está ocupado por ${name}.`
    : `${formatLength(distance.valueMm)} até: ${name}.`;
}

export const DOOR_SPACE_TEXTS = {
  title: "Espaço em frente",
  hint: "Distância livre a partir de cada face da parede, na largura e na altura do vão. Tapete no chão não conta.",
  incomplete: SPACE_TEXTS.incomplete,
} as const;

/**
 * Como cada lado da porta é chamado, pelos ambientes dele. Os dois iguais, como numa divisória, ganham um número
 * (FR-065). Sem gênero para concordar com o nome que a pessoa deu ao ambiente.
 */
export function sideTitles(
  sides: readonly (readonly string[])[],
): readonly string[] {
  const titles = sides.map((rooms) =>
    rooms.length === 0
      ? "Lado de fora dos ambientes"
      : `Lado ${rooms.length === 1 ? "do ambiente" : "dos ambientes"} ${listed(rooms)}`,
  );
  return new Set(titles).size === titles.length
    ? titles
    : titles.map((title, index) => `${title} (${String(index + 1)})`);
}

export function doorDistanceText(
  distance: Distance,
  label: LabelOf,
  wallName: WallName,
): string {
  if (distance.kind === "none") return "Nada encontrado.";
  if (distance.kind === "inside")
    return distanceText(distance, label, wallName);
  return `${formatLength(distance.valueMm)} livres até: ${nameOf(distance.obstacle, label, wallName)}.`;
}
