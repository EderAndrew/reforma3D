/**
 * Limites do orçamento (contracts/limits.md e contracts/materials-budget-api.md § `/limits`). O tamanho do nome e o das
 * referências vêm de `@repo/geometry/limits` e não são repetidos aqui.
 */

export const MAX_MATERIALS = 100;
/** Aplicações em paredes e em ambientes, somadas (A-03). */
export const MAX_APPLICATIONS = 3_000;
export const MAX_LINKS = 200;
/** O mesmo número de objetos que uma casa pode ter. O pacote não importa os limites da mobília (R-01). */
export const MAX_OBJECT_PRICES = 200;
/** Acima disso, o material é "grande demais". */
export const MAX_PACKAGES = 100_000;
export const MAX_PRICE_CENTS = 99_999_999;
export const MAX_NOTE_LENGTH = 200;

/** Excesso real desprezado na compra: 1 mm², ou 0,001 mm em rodapé (FR-062). Cada tolerância tem um só uso. */
export const BASE_RESIDUE_MM2 = 1;
export const BASE_RESIDUE_MM = 0.001;

/** Faixa guardada de um campo numérico, sempre inteiro. `step` é o múltiplo exigido. */
export interface FieldRange {
  readonly min: number;
  readonly max: number;
  readonly step: number;
}

const range = (min: number, max: number, step = 1): FieldRange => ({
  min,
  max,
  step,
});

/** data-model.md § Material e § WallApplication. */
export const FIELD_RANGES = {
  marginPerMille: range(0, 1_000),
  priceCents: range(0, MAX_PRICE_CENTS),
  yieldMm2: range(10_000, 1_000_000_000, 1_000),
  coats: range(1, 10),
  contentMl: range(10, 1_000_000),
  coverageMm2: range(10_000, 1_000_000_000, 1_000),
  pieceMm: range(10, 100_000),
  gramsPerM2: range(1, 1_000_000),
  contentG: range(10, 1_000_000),
  areaMm2: range(10_000, 10_000_000_000, 10_000),
} as const;
