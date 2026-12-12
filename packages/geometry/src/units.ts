import { createIssue, failure, type Result } from "./issues.ts";

/**
 * Conversões explícitas (FR-012). O domínio guarda milímetros e milímetros quadrados (ADR-0004).
 * Nada é arredondado: arredondar é responsabilidade de quem exibe (FR-013).
 */

export type LengthUnit = "mm" | "cm" | "m";

const MM_PER_UNIT: Readonly<Record<LengthUnit, number>> = {
  mm: 1,
  cm: 10,
  m: 1000,
};
const SQUARE_MM_PER_SQUARE_M = MM_PER_UNIT.m ** 2;

export function toMillimeters(value: number, unit: LengthUnit): Result<number> {
  return finite(value * MM_PER_UNIT[unit]);
}

export function fromMillimeters(
  valueMm: number,
  unit: LengthUnit,
): Result<number> {
  return finite(valueMm / MM_PER_UNIT[unit]);
}

export function toSquareMeters(areaMm2: number): Result<number> {
  return finite(areaMm2 / SQUARE_MM_PER_SQUARE_M);
}

/** Basta conferir o resultado: uma entrada não finita nunca vira um número finito aqui. */
function finite(value: number): Result<number> {
  if (Number.isFinite(value)) return { ok: true, value };
  return failure([
    createIssue({
      code: "number.not_finite",
      entity: "primitive",
      field: "value",
    }),
  ]);
}
