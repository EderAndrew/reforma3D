import { fromMillimeters, toSquareMeters } from "@repo/geometry/units";

import { NOT_CALCULATED, NOT_CALCULATED_AREA } from "./review-texts";

/** Textos com números da interface, em português. A conversão de unidade é a do Geometry Core. */

const area = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** `null` é uma área que não pôde ser calculada, e nunca aparece como zero. */
export function formatArea(areaMm2: number | null): string {
  const squareMeters = areaMm2 === null ? null : toSquareMeters(areaMm2);
  return squareMeters?.ok
    ? `${area.format(squareMeters.value)}\u00a0m²`
    : NOT_CALCULATED_AREA;
}

const length = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 3,
});

/** Metros, com os milímetros só quando existem: uma diferença de 8 mm não pode sumir no arredondamento. */
export function formatLength(lengthMm: number): string {
  const meters = fromMillimeters(lengthMm, "m");
  return meters.ok ? `${length.format(meters.value)}\u00a0m` : NOT_CALCULATED;
}

/** Só o número, como a pessoa o digita em um campo: "2,70", "3,975" (FR-045). A unidade fica ao lado do campo. */
export function formatMeters(lengthMm: number): string {
  const meters = fromMillimeters(lengthMm, "m");
  return meters.ok ? length.format(meters.value) : "";
}

export function formatRoomCount(count: number): string {
  if (count === 0) return "Nenhum ambiente";
  return count === 1 ? "1 ambiente" : `${String(count)} ambientes`;
}
