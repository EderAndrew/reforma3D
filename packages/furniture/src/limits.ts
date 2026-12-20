/**
 * Limites dos objetos (data-model.md § Limites). O envelope (`MAX_COORDINATE_MM`) e o tamanho do nome
 * (`MAX_NAME_LENGTH`) vêm de `@repo/geometry/limits` e não são repetidos aqui (R-04).
 */

/** Quantidade de objetos por casa. Provisório até a V-01. */
export const MAX_OBJECTS = 200;
export const MIN_OBJECT_SIZE_MM = 5;
export const MAX_OBJECT_SIZE_MM = 10_000;
export const MAX_OBJECT_ELEVATION_MM = 10_000;
/** `elevationMm + heightMm` nunca passa disto. */
export const MAX_OBJECT_TOP_MM = 10_000;
/** Triângulos de um objeto e de todos juntos (R-07). */
export const MAX_OBJECT_TRIANGLES = 1_000;
export const MAX_ALL_OBJECT_TRIANGLES = 100_000;
/** Distância entre o objeto e a cópia dele (P-13). */
export const OBJECT_GAP_MM = 100;
/** Passos do movimento por teclado: o grande e o fino (P-09). */
export const MOVE_STEPS_MM = [100, 10] as const;
