/**
 * Tolerância espacial, em milímetros (SPEC-006, FR-020, FR-021, P-03). Única para objetos, paredes, vãos e limites: uma
 * sobreposição ou folga de até este valor, inclusive ele, é contato.
 *
 * Tem o mesmo número da `COINCIDENCE_TOLERANCE_MM` do Geometry Core, e não a reaproveita: aquela junta pontos da planta,
 * e mudar uma não pode mudar a outra (C-04). Não muda nenhuma medida.
 */
export const SPATIAL_TOLERANCE_MM = 1;

/**
 * De quanto a quanto vai a distância que a pessoa pode pedir em frente a portas e passagens (FR-068). São limites
 * técnicos da entrada, e não recomendação.
 */
export const MIN_REQUESTED_MM = 10;
export const MAX_REQUESTED_MM = 10_000;
