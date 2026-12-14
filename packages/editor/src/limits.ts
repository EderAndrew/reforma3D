/**
 * Limites da edição (SPEC-004, data-model.md § Constantes). São de segurança e de uso, e não capacidade comprovada. Os
 * da geometria continuam em `@repo/geometry/limits` e não são repetidos aqui (SEC-003).
 */

/** Passos que podem ser desfeitos e refeitos (FR-115). */
export const MAX_HISTORY_STEPS = 100;

/** Texto JSON somado de tudo o que o histórico guarda. Na medição da R-04, cerca de 24 MB de memória (SEC-004). */
export const MAX_HISTORY_CHARACTERS = 16_777_216;

/** Em bytes, conferido antes de ler um arquivo (SEC-013). */
export const MAX_HOUSE_FILE_BYTES = 4_194_304;

/** Em caracteres, conferido antes de interpretar o texto de uma casa (SEC-013). */
export const MAX_HOUSE_CHARACTERS = 2_097_152;

/** Cores escolhidas, de paredes e pisos. */
export const MAX_COLORS = 5_000;
