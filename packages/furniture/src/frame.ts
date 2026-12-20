import { typeOf, type FurnitureTypeId } from "./catalog.ts";
import { OBJECT_GAP_MM } from "./limits.ts";

/**
 * Valores derivados da orientação de um objeto (SPEC-005, FR-180, R-02). São os mesmos usados pelo destaque, pela cópia
 * e pela fidelidade (FR-181). Só cálculo: quem confere limites e monta a operação é o editor.
 */

type Point = readonly [number, number];

/**
 * O que a orientação precisa saber do objeto. Estrutural, para o módulo do objeto poder usar este sem ciclo, e
 * genérico nas funções que devolvem o objeto, para elas devolverem o mesmo tipo recebido.
 */
export interface Placed {
  readonly type: FurnitureTypeId;
  readonly widthMm: number;
  readonly depthMm: number;
  readonly heightMm: number;
  readonly sizeOrigin: {
    readonly width: "catalog" | "user";
    readonly depth: "catalog" | "user";
    readonly height: "catalog" | "user";
  };
  readonly position: { readonly xMm: number; readonly yMm: number };
  readonly rotationDeg: number;
  readonly elevationMm: number;
}

/** O mínimo para os cantos de um objeto ainda não conferido. */
type Footprint = Pick<
  Placed,
  | "widthMm"
  | "depthMm"
  | "heightMm"
  | "position"
  | "rotationDeg"
  | "elevationMm"
>;

export interface ObjectFrame {
  /** A direita de quem olha de frente: `(cos θ, sin θ)`. */
  readonly right: Point;
  /** Para onde a frente olha: `(sin θ, −cos θ)`. Em 0°, `(0, −1)`. */
  readonly front: Point;
  /** Frente-esquerda, frente-direita, trás-direita e trás-esquerda, na planta. */
  readonly corners: readonly [Point, Point, Point, Point];
  /** Caixa envolvente da projeção, da base ao topo. */
  readonly box: {
    readonly min: readonly [number, number, number];
    readonly max: readonly [number, number, number];
  };
  readonly baseMm: number;
  readonly topMm: number;
}

export type Direction = "front" | "back" | "right" | "left";
export type Dimension = "width" | "depth" | "height";

/** Seno e cosseno exatos nos ângulos retos (R-02). */
function sinCos(deg: number): readonly [number, number] {
  switch (((deg % 360) + 360) % 360) {
    case 0:
      return [0, 1];
    case 90:
      return [1, 0];
    case 180:
      return [0, -1];
    case 270:
      return [-1, 0];
    default: {
      const radians = (deg * Math.PI) / 180;
      return [Math.sin(radians), Math.cos(radians)];
    }
  }
}

/** `-0` vira `0`, para o texto gravado e as comparações não variarem. */
const clean = (value: number): number => value + 0;

function axes(deg: number): { right: Point; front: Point } {
  const [sin, cos] = sinCos(deg);
  return {
    right: [clean(cos), clean(sin)],
    front: [clean(sin), clean(-cos)],
  };
}

export function frameOf(object: Footprint): ObjectFrame {
  const { right, front } = axes(object.rotationDeg);
  const { xMm, yMm } = object.position;
  const halfL = object.widthMm / 2;
  const halfP = object.depthMm / 2;
  const at = (f: number, r: number): Point => [
    clean(xMm + front[0] * f * halfP + right[0] * r * halfL),
    clean(yMm + front[1] * f * halfP + right[1] * r * halfL),
  ];
  const corners = [at(1, -1), at(1, 1), at(-1, 1), at(-1, -1)] as const;
  const xs = corners.map((c) => c[0]);
  const ys = corners.map((c) => c[1]);
  const baseMm = object.elevationMm;
  const topMm = object.elevationMm + object.heightMm;
  return {
    right,
    front,
    corners,
    box: {
      min: [Math.min(...xs), Math.min(...ys), baseMm],
      max: [Math.max(...xs), Math.max(...ys), topMm],
    },
    baseMm,
    topMm,
  };
}

/** Centro depois de andar `distanceMm` no sentido local pedido (P-09). */
export function moveBy(
  object: Footprint,
  direction: Direction,
  distanceMm: number,
): { xMm: number; yMm: number } {
  const { right, front } = axes(object.rotationDeg);
  const [vx, vy] =
    direction === "front"
      ? front
      : direction === "back"
        ? [-front[0], -front[1]]
        : direction === "right"
          ? right
          : [-right[0], -right[1]];
  return {
    xMm: clean(object.position.xMm + vx * distanceMm),
    yMm: clean(object.position.yMm + vy * distanceMm),
  };
}

function shiftedDepth(
  object: Footprint,
  depthMm: number,
): { xMm: number; yMm: number } {
  const { front } = axes(object.rotationDeg);
  const half = (depthMm - object.depthMm) / 2;
  return {
    xMm: clean(object.position.xMm + front[0] * half),
    yMm: clean(object.position.yMm + front[1] * half),
  };
}

/**
 * Muda uma medida pela regra do P-08: a largura e a altura não movem o centro, e a profundidade deixa a face de
 * trás parada. A origem da medida vira `user`, mesmo quando o valor não muda (EC-56).
 */
export function resized<T extends Placed>(
  object: T,
  dimension: Dimension,
  valueMm: number,
): T {
  const sizeOrigin = { ...object.sizeOrigin, [dimension]: "user" as const };
  switch (dimension) {
    case "width":
      return { ...object, widthMm: valueMm, sizeOrigin };
    case "depth":
      return {
        ...object,
        depthMm: valueMm,
        sizeOrigin,
        position: shiftedDepth(object, valueMm),
      };
    case "height":
      return { ...object, heightMm: valueMm, sizeOrigin };
  }
}

/** As três medidas voltam ao padrão do tipo, na ordem largura, profundidade, altura, como uma operação só. */
export function restoredSize<T extends Placed>(object: T): T {
  const type = typeOf(object.type);
  return {
    ...object,
    widthMm: type.width.defaultMm,
    depthMm: type.depth.defaultMm,
    heightMm: type.height.defaultMm,
    sizeOrigin: { width: "catalog", depth: "catalog", height: "catalog" },
    position: shiftedDepth(object, type.depth.defaultMm),
  };
}

/** Centro da cópia: à direita, a `L + OBJECT_GAP_MM` (P-13). */
export function copyPositionOf(object: Footprint): {
  xMm: number;
  yMm: number;
} {
  const { right } = axes(object.rotationDeg);
  const distance = object.widthMm + OBJECT_GAP_MM;
  return {
    xMm: clean(object.position.xMm + right[0] * distance),
    yMm: clean(object.position.yMm + right[1] * distance),
  };
}
