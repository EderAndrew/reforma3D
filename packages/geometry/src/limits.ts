/**
 * Tolerâncias e limites do Geometry Core. Comprimentos em milímetros.
 * Origem: research.md R-03 e R-09, data-model.md § Limites, ADR-0004.
 *
 * Cada tolerância vale só para as operações citadas nela. Os limites são de segurança: não são
 * capacidade de desempenho comprovada (SEC-008).
 */

// Tolerâncias

/** Compara valores informados diretamente. Muito acima do erro binário e muito abaixo de uma medida real. */
export const COMPUTATION_EPSILON_MM = 1e-6;

/** Coincidência de pontos e ponto sobre segmento. Arredondar um ponto a 1 mm o desloca até 0,71 mm. */
export const COINCIDENCE_TOLERANCE_MM = 1;

/** Paralelismo, sempre junto com a distância. Equivale a 1 mm de desvio em 1 m. */
export const PARALLEL_TOLERANCE_RAD = 0.001;

/**
 * A partir deste trecho comum, dois segmentos não paralelos se sobrepõem. Em um canto de 15° ou mais,
 * pontas que passam 1 mm geram menos de 8 mm em comum.
 */
export const MIN_SHARED_STRETCH_MM = 10;

/** Menor ângulo entre paredes vizinhas em uma junção: 15° (R-05). */
export const MIN_JUNCTION_ANGLE_RAD = Math.PI / 12;

/** Distância máxima entre o canto e o encontro dos eixos, em espessuras da parede mais grossa (R-05). */
export const MAX_CORNER_DISTANCE_RATIO = 4;

/** Até esta área, um ambiente é nulo. É um quadrado de 10 cm. */
export const MIN_ROOM_AREA_MM2 = 10_000;

/** Compara áreas. É mil vezes menor que o erro aceito pelo NFR-001. */
export const AREA_EPSILON_MM2 = 1;

/** Só classifica cotas (FR-024). Não serve para colisão, encaixe de móveis nem validação de espaços. */
export const DIMENSION_DIVERGENCE_TOLERANCE_MM = 10;

// Faixas das medidas

/** Vale para cada eixo, nos dois sentidos: 100 m da origem. */
export const MAX_COORDINATE_MM = 100_000;

/** Dez vezes a tolerância de coincidência, para as pontas nunca se confundirem. */
export const MIN_WALL_LENGTH_MM = 10;
export const MIN_VIRTUAL_BOUNDARY_LENGTH_MM = 10;

/** De um painel fino a uma parede muito espessa. */
export const MIN_WALL_THICKNESS_MM = 10;
export const MAX_WALL_THICKNESS_MM = 1_000;

/** De uma mureta a um pé-direito de 10 m. */
export const MIN_WALL_HEIGHT_MM = 100;
export const MAX_WALL_HEIGHT_MM = 10_000;

/** Elevação da base da parede, a partir de zero. */
export const MAX_BASE_ELEVATION_MM = 10_000;

/** Largura ou altura de uma abertura. */
export const MAX_OPENING_SIZE_MM = 20_000;

/** Acima da maior distância possível entre dois pontos aceitos, cerca de 283 m. */
export const MAX_DIMENSION_VALUE_MM = 300_000;

// Quantidades por projeto. A casa de referência usa 8 paredes, 5 ambientes e 9 aberturas.

export const MAX_WALLS = 200;
export const MAX_ROOMS = 50;
export const MAX_OPENINGS = 200;
export const MAX_VIRTUAL_BOUNDARIES = 50;
export const MAX_DIMENSIONS = 300;

/** As duas faces de todas as paredes. */
export const MAX_FACES_PER_ROOM = 400;

/** Contadas durante a busca: poucas paredes podem gerar muitos cruzamentos. */
export const MAX_JUNCTIONS = 1_000;

export const MAX_POLYGON_VERTICES = 1_000;

// Dados externos

/** Em caracteres. O mínimo é 1. */
export const MAX_ID_LENGTH = 64;
export const MAX_NAME_LENGTH = 100;

/** Níveis de objetos e listas. */
export const MAX_DEPTH = 10;

/** Total de valores na estrutura. */
export const MAX_VALUES = 50_000;

/** Em caracteres, verificado antes de `JSON.parse`. */
export const MAX_JSON_LENGTH = 1_048_576;

// Erros

export const MAX_ISSUES = 100;

/** Em caracteres. Evita copiar a planta para dentro de um erro (SEC-006). */
export const MAX_ISSUE_TEXT_LENGTH = 64;
