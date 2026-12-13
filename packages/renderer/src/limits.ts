/**
 * Limites e medidas de apresentação do renderer (data-model.md § Constantes). Nenhum deles altera uma medida do
 * projeto: as medidas vêm só do Geometry Core (FR-002).
 */

/**
 * Triângulos por cena, conferidos antes de alocar (SEC-002, R-08). Os limites do Geometry Core levam a menos de
 * 60.000: até 4.400 lados de parede, 200 vãos com cerca de 120 triângulos cada, topos, contatos e pisos. O teto
 * deixa folga sem permitir que uma entrada hostil esgote a memória.
 */
export const MAX_SCENE_TRIANGLES = 100_000;

/** Altura dos olhos na visão interna, em mm acima do piso (R-06). */
export const EYE_HEIGHT_MM = 1_600;

/**
 * Menor distância do ponto de observação até a borda do ambiente, em mm (R-06, P-06). Abaixo disso a câmera
 * atravessaria a parede. É restrição de câmera, e não de circulação ou acessibilidade.
 */
export const MIN_VIEWPOINT_CLEARANCE_MM = 300;

/**
 * Ocultação das paredes externas pelo seno do ângulo entre a face externa e a direção até a câmera, em planta
 * (R-06). A parede some acima de 0,10, cerca de 6°, e volta abaixo de 0. A diferença evita que ela pisque.
 */
export const HIDE_WALL_SINE = 0.1;
export const SHOW_WALL_SINE = 0;

/** Largura da moldura no plano da parede, em mm. Só apresentação: o vão não muda (FR-067, R-07). */
export const FRAME_WIDTH_MM = 50;

/** Profundidade da moldura, em mm. Fica dentro da espessura da parede (FR-067). */
export const FRAME_DEPTH_MM = 60;

/** Abaixo desta largura, em mm, a moldura é omitida, porque o vão ou a parede não a comportam (EC-45). */
export const MIN_FRAME_MM = 5;
