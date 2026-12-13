import { toSquareMeters } from "@repo/geometry/units";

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
    : "Não calculada";
}

export function formatRoomCount(count: number): string {
  if (count === 0) return "Nenhum ambiente";
  return count === 1 ? "1 ambiente" : `${String(count)} ambientes`;
}
