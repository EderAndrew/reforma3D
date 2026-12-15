/**
 * Os textos de cada item de "Revisar posição" (SPEC-004, FR-078, FR-086, EC-68, contracts/ui-editor.md § Revisar). O
 * texto não diz que mudança causou a pendência (FR-087).
 */
import { formatMeters } from "../format";
import { ORIGIN_TEXTS } from "../review-texts";

import type { ElementNames } from "./element-names";
import type { PositionItem, Reading } from "./position-list";

export const THICKNESS_TEXT =
  "Esta distância depende de uma espessura não revisada.";
export const NO_POSITIONS_TEXT =
  "Nenhuma posição desta parede está por revisar.";

type Names = Pick<ElementNames, "room" | "wall" | "opening">;

/** "Início de Parede A", "Posição de Porta B": o que está sendo revisado. */
export function positionTitleOf(
  { ref }: Pick<PositionItem, "ref">,
  names: Names,
): string {
  const end = ref.field === "start" ? "Início" : "Fim";
  switch (ref.entity) {
    case "wall":
      return `${end} de ${names.wall(ref.id)}`;
    case "virtualBoundary":
      return `${end} da divisão entre ambientes`;
    case "opening":
      return `Posição de ${names.opening(ref.id)}`;
  }
}

/** "Parede A: Quarto, 3,90 m até Parede B." Sem face à frente, diz isso. */
export function readingTextOf(
  { wallId, roomId, distanceMm, towardWallId }: Reading,
  names: Names,
): string {
  const where = `${names.wall(wallId)}: ${names.room(roomId)}`;
  if (distanceMm === null) return `${where}, sem parede à frente.`;
  return `${where}, ${formatMeters(distanceMm)} m${towardWallId ? ` até ${names.wall(towardWallId)}` : ""}.`;
}

/** As frases do item, na ordem do contrato: encontro e distâncias, outra ponta, espessura e origem. */
export function positionLinesOf(
  item: PositionItem,
  names: Names,
): readonly string[] {
  const lines: string[] = [];
  if (item.meets.length > 0)
    lines.push(`Encontro com ${item.meets.map(names.wall).join(" e ")}.`);
  if (item.gap)
    lines.push(
      item.gap.cornerWallId
        ? `${formatMeters(item.gap.gapMm)} m do canto com ${names.wall(item.gap.cornerWallId)}.`
        : `${formatMeters(item.gap.gapMm)} m do começo do trecho de parede.`,
    );
  for (const reading of item.readings)
    lines.push(readingTextOf(reading, names));
  for (const id of item.otherPendingWallIds)
    lines.push(`${names.wall(id)} também tem outra ponta por revisar.`);
  if (item.hasUnreviewedThickness) lines.push(THICKNESS_TEXT);
  lines.push(`Origem: ${ORIGIN_TEXTS[item.source].toLowerCase()}.`);
  return lines;
}

/** "Marcar 2 medidas como revisadas", com a quantidade no botão (FR-079). */
export const confirmLabelOf = (count: number): string =>
  count === 1
    ? "Marcar 1 medida como revisada"
    : `Marcar ${String(count)} medidas como revisadas`;
