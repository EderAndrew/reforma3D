import type { Draft, Project } from "../project/types.ts";

/**
 * Compara os dados de dois projetos ou de dois rascunhos, sem depender da ordem nem da identidade em memória
 * (FR-105). A comparação é exata, sem tolerância, e não diz se os dados são válidos.
 *
 * Paredes em sentidos opostos são dados diferentes, embora tenham as mesmas medidas.
 */
export const areEquivalent = (
  one: Project | Draft,
  other: Project | Draft,
): boolean => canonicalOf(one) === canonicalOf(other);

/** As faces da cota não têm ordem, como as duas pontas de uma fita métrica. */
const canonicalOf = (document: Project | Draft): string =>
  describe({
    ...document,
    dimensions: document.dimensions.map(({ from, to, ...dimension }) => ({
      ...dimension,
      faces: [from, to],
    })),
  });

/** Texto igual para dados iguais. Todas as listas do formato são conjuntos: a ordem delas não conta. */
function describe(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(describe).sort().join()}]`;
  if (typeof value === "object" && value !== null)
    return `{${Object.entries(value)
      .map(([key, item]) => `${JSON.stringify(key)}:${describe(item)}`)
      .sort()
      .join()}}`;
  // `String` descarta o sinal de −0 e mantém `NaN` diferente de `null`.
  return typeof value === "string" ? JSON.stringify(value) : String(value);
}
