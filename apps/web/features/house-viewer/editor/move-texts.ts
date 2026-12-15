/**
 * Os textos de "Mover parede" (SPEC-004, FR-088, FR-106, FR-108, contracts/ui-editor.md § Campos e § Prévia do
 * deslocamento). Funções puras: o lado em termos da casa e as distâncias antes e depois, com os nomes que a pessoa vê.
 */
import type { Clearance } from "@repo/geometry/clearances";
import type { MoveSide } from "@repo/geometry/move-wall";

import { formatMeters } from "../format";

import type { ElementNames } from "./element-names";

/** Aviso fixo e não bloqueante, junto de "Mover parede" (FR-108, P-31). */
export const MOVE_NOTICE =
  "O editor não verifica se a parede pode ser movida na obra. Consulte um profissional habilitado.";
export const CALCULATING_TEXT = "Calculando…";
export const PREVIEW_TITLE = "Como ficaria";

const joinNames = (names: readonly string[]): string =>
  names.length < 2
    ? (names[0] ?? "")
    : `${names.slice(0, -1).join(", ")} e ${names[names.length - 1] ?? ""}`;

/** "Para o lado de Quarto e Lavanderia", ou "Para fora" quando nenhum ambiente encolhe (FR-088). */
export function sideLabelOf(
  { roomIds }: Pick<MoveSide, "roomIds">,
  names: Pick<ElementNames, "room">,
): string {
  return roomIds.length === 0
    ? "Para fora"
    : `Para o lado de ${joinNames(roomIds.map(names.room))}`;
}

const keyOf = ({ side, roomId }: Clearance) => `${side}:${roomId}`;

const distanceOf = (clearance: Clearance | undefined): string =>
  clearance?.opposite
    ? `${formatMeters(clearance.opposite.distanceMm)} m`
    : "sem parede à frente";

/**
 * Uma linha por lado e ambiente, como "Quarto: 4,00 → 3,90 m". Se a parede oposta não é a mesma antes e depois, o texto
 * cita as duas, e quando a distância é só uma das paredes, cita a que vale (FR-106).
 */
export function previewLinesOf(
  before: readonly Clearance[],
  after: readonly Clearance[],
  names: Pick<ElementNames, "room" | "wall">,
): readonly string[] {
  const keys = [...new Set([...before, ...after].map(keyOf))];
  const lines = keys.flatMap((key) => {
    const [was, will] = [
      before.find((item) => keyOf(item) === key),
      after.find((item) => keyOf(item) === key),
    ];
    const room = names.room((was ?? will)?.roomId ?? "");
    const [wasWall, willWall] = [
      was?.opposite?.wallId ?? null,
      will?.opposite?.wallId ?? null,
    ];
    if (was?.opposite && will?.opposite && wasWall === willWall)
      return [
        `${room}: ${formatMeters(was.opposite.distanceMm)} → ${formatMeters(will.opposite.distanceMm)} m`,
      ];
    const ahead = (clearance: Clearance | undefined, wall: string | null) =>
      wall === null
        ? distanceOf(clearance)
        : `${distanceOf(clearance)} até ${names.wall(wall)}`;
    return [`${room}: ${ahead(was, wasWall)} → ${ahead(will, willWall)}`];
  });
  // Dois ambientes podem ter o mesmo texto, como a sala e a cozinha integradas: uma linha basta.
  return [...new Set(lines)];
}
