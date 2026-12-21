/**
 * Os textos das medidas de um objeto (SPEC-005, FR-026, FR-029, FR-046, FR-070). Funções puras. A faixa vem do tipo e a
 * recusa cita a medida, o valor entendido e a faixa em metros, sem cortar nem ajustar o que a pessoa pediu (FR-025).
 * Os nomes dos objetos são da pessoa e de gêneros diferentes, e por isso o texto põe o nome antes da medida ("Sofá,
 * largura") e não "largura do Sofá".
 */
import type { Rejection } from "@repo/editor/edits";
import { typeOf } from "@repo/furniture/catalog";
import type { FurnitureObject } from "@repo/furniture/object";

import { formatLength, formatMeters } from "../../format";

export type SizeDimension = "width" | "depth" | "height";

export const SIZE_LABELS: Readonly<Record<SizeDimension, string>> = {
  width: "Largura",
  depth: "Profundidade",
  height: "Altura",
};

export const DIMENSIONS: readonly SizeDimension[] = [
  "width",
  "depth",
  "height",
];

/** "de 0,80 a 4,00 m": a faixa do tipo, dita no campo. */
export function rangeHelp(
  object: FurnitureObject,
  dimension: SizeDimension,
): string {
  const range = typeOf(object.type)[dimension];
  return `de ${formatMeters(range.minMm)} a ${formatMeters(range.maxMm)} m`;
}

/** O passo do histórico: "Sofá, largura". */
export const sizeHistoryLabel = (
  object: FurnitureObject,
  dimension: SizeDimension,
): string => `${object.name}, ${SIZE_LABELS[dimension].toLowerCase()}`;

/** O aviso depois de aplicar: "Sofá, largura: 2,40 m". */
export const sizeAnnouncement = (
  name: string,
  dimension: SizeDimension,
  valueMm: number,
): string =>
  `${name}, ${SIZE_LABELS[dimension].toLowerCase()}: ${formatLength(valueMm)}`;

export const restoredAnnouncement = (name: string): string =>
  `Medidas padrão de ${name} restauradas`;

export const ALREADY_DEFAULT = "Nada mudou: as medidas já são as padrão.";

/**
 * A recusa de uma medida fora da faixa, com a medida, o valor entendido e a faixa (FR-046). `null` para os outros
 * motivos, que seguem o texto comum das recusas.
 */
export function sizeRefusalText(
  rejection: Rejection,
  {
    name,
    dimension,
    valueMm,
  }: { name: string; dimension: SizeDimension; valueMm: number },
): string | null {
  if (rejection.reason !== "out-of-range" || !rejection.limits) return null;
  const { minimumMm, maximumMm } = rejection.limits;
  return `${name}, ${SIZE_LABELS[dimension].toLowerCase()}: ${formatLength(valueMm)} fica fora da faixa, de ${formatMeters(minimumMm)} a ${formatMeters(maximumMm)} m. Nada foi alterado.`;
}
