import type { ScenePoint } from "./coordinates.ts";
import type { HouseScene } from "./house-scene.ts";

/**
 * Câmera inicial, limites e planos de alcance, pela caixa da casa e pelo tamanho da área de desenho (FR-100, FR-102,
 * R-06). Só contas: quem move a câmera é o app. Posições em metros e ângulos em radianos, salvo indicação.
 */

export interface Viewport {
  readonly width: number;
  readonly height: number;
}

export interface OverviewFraming {
  readonly position: ScenePoint;
  /** Centro da casa, em torno do qual a câmera gira. */
  readonly target: ScenePoint;
  /** Abertura vertical, em graus, como no Three.js. */
  readonly fovDegrees: number;
  readonly near: number;
  readonly far: number;
  readonly minDistance: number;
  readonly maxDistance: number;
  /** Ângulo com a vertical: zero olha de cima. O maior ainda fica acima do piso (FR-111). */
  readonly minPolarAngle: number;
  readonly maxPolarAngle: number;
}

export interface TopFraming {
  /** Acima do centro da casa, olhando para baixo. */
  readonly position: ScenePoint;
  /** Pixels por metro com a planta inteira na tela: é também a menor aproximação. */
  readonly zoom: number;
  readonly maxZoom: number;
  readonly near: number;
  readonly far: number;
}

const radians = (degrees: number): number => (degrees * Math.PI) / 180;

const FOV_DEGREES = 35;
/** Parte livre da tela em cada borda. */
const SCREEN_MARGIN = 0.08;
/** Entre a direita e a frente da planta. A 55°, o piso dos cinco ambientes da Fixture F aparece (R-06). */
const AZIMUTH = radians(-45);
const ELEVATION = radians(55);
const MIN_ELEVATION = radians(15);
const MAX_ELEVATION = radians(85);
const MIN_DISTANCE_RATIO = 0.3;
const MAX_DISTANCE_RATIO = 2;
/** Menor distância do que é desenhado, quando a câmera pode entrar na casa. */
const MIN_NEAR_M = 0.05;
const MAX_TOP_ZOOM_RATIO = 10;
/** Distância da câmera da vista superior até o ponto mais alto. Sem perspectiva, não muda a imagem. */
const TOP_CLEARANCE_M = 1;

/**
 * A menor distância em que os oito cantos da casa cabem na tela, com a margem. Uma área de desenho ainda sem tamanho é
 * tratada como quadrada (EC-33).
 */
export function frameOverview(
  { min, max }: HouseScene["bounds"],
  { width, height }: Viewport,
): OverviewFraming {
  const aspect = width > 0 && height > 0 ? width / height : 1;
  const tanVertical = Math.tan(radians(FOV_DEGREES) / 2);
  const tanHorizontal = tanVertical * aspect;
  const usable = 1 - 2 * SCREEN_MARGIN;

  const target: ScenePoint = [
    (min[0] + max[0]) / 2,
    (min[1] + max[1]) / 2,
    (min[2] + max[2]) / 2,
  ];
  const half: ScenePoint = [
    (max[0] - min[0]) / 2,
    (max[1] - min[1]) / 2,
    (max[2] - min[2]) / 2,
  ];

  // Eixos da câmera. O Y da planta é −Z na cena.
  const [cosA, sinA] = [Math.cos(AZIMUTH), -Math.sin(AZIMUTH)];
  const [cosE, sinE] = [Math.cos(ELEVATION), Math.sin(ELEVATION)];
  const backward: ScenePoint = [cosA * cosE, sinE, sinA * cosE];
  const right: ScenePoint = [sinA, 0, -cosA];
  const up: ScenePoint = [-cosA * sinE, cosE, -sinA * sinE];

  const distance = Math.max(
    ...cornersAround(half).map(
      (corner) =>
        dot(corner, backward) +
        Math.max(
          Math.abs(dot(corner, right)) / (tanHorizontal * usable),
          Math.abs(dot(corner, up)) / (tanVertical * usable),
        ),
    ),
  );
  const minDistance = distance * MIN_DISTANCE_RATIO;
  const maxDistance = distance * MAX_DISTANCE_RATIO;

  // O que está à borda da tela tem menos profundidade do que distância: por isso o cosseno da meia diagonal.
  const cosDiagonal = 1 / Math.hypot(1, tanVertical, tanHorizontal);
  return {
    position: [
      target[0] + backward[0] * distance,
      target[1] + backward[1] * distance,
      target[2] + backward[2] * distance,
    ],
    target,
    fovDegrees: FOV_DEGREES,
    near: Math.max(
      closestApproach(half, minDistance) * cosDiagonal,
      MIN_NEAR_M,
    ),
    far: maxDistance + Math.hypot(...half),
    minDistance,
    maxDistance,
    minPolarAngle: Math.PI / 2 - MAX_ELEVATION,
    maxPolarAngle: Math.PI / 2 - MIN_ELEVATION,
  };
}

/**
 * A planta inteira, sem perspectiva, com a mesma margem da visão 3D (FR-100, FR-112). A maior das duas medidas, na
 * proporção da tela, encosta na margem.
 */
export function frameTop(
  { min, max }: HouseScene["bounds"],
  { width, height }: Viewport,
): TopFraming {
  const [screenWidth, screenHeight] =
    width > 0 && height > 0 ? [width, height] : [1, 1];
  const usable = 1 - 2 * SCREEN_MARGIN;
  const zoom = Math.min(
    (screenWidth * usable) / (max[0] - min[0]),
    (screenHeight * usable) / (max[2] - min[2]),
  );
  return {
    position: [
      (min[0] + max[0]) / 2,
      max[1] + TOP_CLEARANCE_M,
      (min[2] + max[2]) / 2,
    ],
    zoom,
    maxZoom: zoom * MAX_TOP_ZOOM_RATIO,
    near: TOP_CLEARANCE_M / 2,
    far: max[1] - min[1] + 2 * TOP_CLEARANCE_M,
  };
}

/**
 * Menor distância entre a câmera e a casa em qualquer giro e inclinação permitidos. A casa entra como o cilindro que
 * contém a caixa, e o ponto mais próximo fica na inclinação mais perto da borda dele. Zero se a câmera pode entrar.
 */
function closestApproach(half: ScenePoint, distance: number): number {
  const radius = Math.hypot(half[0], half[2]);
  const elevation = Math.min(
    Math.max(Math.atan2(half[1], radius), MIN_ELEVATION),
    MAX_ELEVATION,
  );
  return Math.hypot(
    Math.max(distance * Math.cos(elevation) - radius, 0),
    Math.max(distance * Math.sin(elevation) - half[1], 0),
  );
}

const dot = (a: ScenePoint, b: ScenePoint): number =>
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const cornersAround = ([x, y, z]: ScenePoint): ScenePoint[] =>
  [-x, x].flatMap((cx) =>
    [-y, y].flatMap((cy) => [-z, z].map((cz): ScenePoint => [cx, cy, cz])),
  );
