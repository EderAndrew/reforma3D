/**
 * A ação "Aplicar esta altura a todas as paredes", ao lado do campo de altura (SPEC-004, FR-105, contracts/ui-editor.md
 * § Altura em todas as paredes). Só diz o que a ação faria: quantas paredes mudam, e o intervalo de hoje. Quem decide se
 * cabe é o `proposeEdit`, com a validação do Geometry Core.
 */
import { parseMeters } from "@repo/editor/length-input";
import type { Project } from "@repo/geometry/project";

import { formatLength } from "../format";

export type AllWallsHeightState =
  | {
      readonly available: true;
      readonly heightMm: number;
      /** Paredes com altura diferente da pedida. */
      readonly changing: number;
      readonly total: number;
      readonly summary: string;
      /** As alturas de hoje não são iguais: o resumo pede atenção a uma mureta (FR-105). */
      readonly hasDifferent: boolean;
    }
  | {
      readonly available: false;
      /** Aparece no lugar do resumo, com o botão desabilitado. */
      readonly reason: string;
    };

const withoutUnit = (length: string): string =>
  length.endsWith(UNIT) ? length.slice(0, -UNIT.length) : length;

/** A unidade vem colada ao número por um espaço que não quebra a linha. */
const UNIT = "\u00a0m";

/** `text` é o que está no campo de altura, digitado ou não: o botão acompanha o que a pessoa vê. */
export function allWallsHeightOf(
  { walls }: Project,
  text: string,
): AllWallsHeightState {
  const parsed = parseMeters(text);
  if (!parsed.ok || walls.length === 0)
    return { available: false, reason: "Digite uma altura válida." };
  const heightMm = parsed.valueMm;
  const heights = walls.map(({ height }) => height.value);
  const changing = heights.filter((value) => value !== heightMm).length;
  if (changing === 0)
    return {
      available: false,
      reason: `${walls.length === 1 ? "A parede já tem" : "Todas as paredes já têm"} ${formatLength(heightMm)}.`,
    };
  const [lowest, highest] = [Math.min(...heights), Math.max(...heights)];
  const hasDifferent = lowest !== highest;
  const noun = walls.length === 1 ? "parede" : "paredes";
  const today = hasDifferent
    ? `Hoje elas vão de ${withoutUnit(formatLength(lowest))} a ${formatLength(highest)}. Confira se alguma é uma mureta.`
    : `Hoje ${walls.length === 1 ? "ela tem" : "todas têm"} ${formatLength(lowest)}.`;
  return {
    available: true,
    heightMm,
    changing,
    total: walls.length,
    summary: `Muda ${String(changing)} de ${String(walls.length)} ${noun} para ${formatLength(heightMm)}. ${today}`,
    hasDifferent,
  };
}
