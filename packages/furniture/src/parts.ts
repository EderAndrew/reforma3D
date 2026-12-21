/**
 * Primitivas e componentes comuns das formas (contracts/furniture-api.md § Formas). Espaço local em mm, com origem no
 * centro da base, `x` para a direita, `y` para trás (a frente está em `y = −P/2`) e `z` para cima. Só caixas e prismas
 * elípticos de 16 lados, foscos e de cor sólida (FR-030, FR-031).
 */

export type Tone =
  | "wood-dark"
  | "metal-dark"
  | "screen"
  | "porcelain"
  | "clay"
  | "frame"
  | "door-line";

export type Paint =
  { readonly role: "main" } | { readonly role: "fixed"; readonly tone: Tone };

export type Vec3 = readonly [number, number, number];

export interface Primitive {
  /** `ellipticCylinder` é inscrito na caixa `min`–`max`, tocando as quatro faces dela nos eixos. */
  readonly kind: "box" | "ellipticCylinder";
  readonly min: Vec3;
  readonly max: Vec3;
  readonly paint: Paint;
}

export type Shape = readonly Primitive[];

export const TONES: Readonly<Record<Tone, string>> = Object.freeze({
  "wood-dark": "#4a3b30",
  "metal-dark": "#3a3d40",
  screen: "#1c1f22",
  porcelain: "#f4f4f2",
  clay: "#a65a3a",
  frame: "#3b3b3b",
  "door-line": "#5e6163",
});

export const MAIN: Paint = Object.freeze({ role: "main" });

export const fixed = (tone: Tone): Paint =>
  Object.freeze({ role: "fixed", tone });

export function box(min: Vec3, max: Vec3, paint: Paint = MAIN): Primitive {
  return { kind: "box", min, max, paint };
}

export function cylinder(min: Vec3, max: Vec3, paint: Paint = MAIN): Primitive {
  return { kind: "ellipticCylinder", min, max, paint };
}

/** Medidas do objeto, com as metades que quase toda forma usa. */
export interface Dims {
  readonly width: number;
  readonly depth: number;
  readonly height: number;
  readonly hx: number;
  readonly hy: number;
}

export function dims(width: number, depth: number, height: number): Dims {
  return { width, depth, height, hx: width / 2, hy: depth / 2 };
}

/** Quatro caixas `t × t` nos cantos, de `z = 0` a `top` (componente `pés`). */
export function feet(
  d: Dims,
  t: number,
  top: number,
  paint: Paint,
): Primitive[] {
  const out: Primitive[] = [];
  for (const sx of [-1, 1] as const) {
    for (const sy of [-1, 1] as const) {
      const x0 = sx < 0 ? -d.hx : d.hx - t;
      const y0 = sy < 0 ? -d.hy : d.hy - t;
      out.push(box([x0, y0, 0], [x0 + t, y0 + t, top], paint));
    }
  }
  return out;
}

/** Espessura da face de cada painel, o fundo e a profundidade em que o corpo começa (componente `frente`). */
const PANEL_Y = 10;
const PANEL_THICKNESS = 5;
const BACKING_THICKNESS = 1;
const GAP = 4;
export const BODY_FRONT_OFFSET = PANEL_Y + PANEL_THICKNESS + BACKING_THICKNESS;
const HANDLE_DEPTH = 10;
const HANDLE_THICKNESS = 15;

export type Handle = "vertical" | "horizontal" | "none";

export interface FrontOptions {
  readonly count: number;
  /** `vertical`: painéis lado a lado (portas). `horizontal`: empilhados (gavetas). */
  readonly direction: "vertical" | "horizontal";
  readonly z0: number;
  readonly z1: number;
  readonly paint: Paint;
  readonly handle: Handle;
  /** Alturas (z) das divisões, quando os painéis não são iguais. Só em `horizontal`. */
  readonly cuts?: readonly number[];
}

/**
 * Faixa frontal com painéis de 5 mm em `y ∈ [−P/2 + 10, −P/2 + 15]`, 4 mm de vão entre eles, fundo de 1 mm no tom
 * `door-line` logo atrás e puxadores em `y ∈ [−P/2, −P/2 + 10]`. O corpo começa em `y = −P/2 + BODY_FRONT_OFFSET`.
 */
export function front(d: Dims, options: FrontOptions): Primitive[] {
  const { count, direction, z0, z1, paint, handle } = options;
  const y0 = -d.hy + PANEL_Y;
  const y1 = y0 + PANEL_THICKNESS;
  const out: Primitive[] = [
    box(
      [-d.hx, y1, z0],
      [d.hx, y1 + BACKING_THICKNESS, z1],
      fixed("door-line"),
    ),
  ];
  const along = direction === "vertical" ? d.width : z1 - z0;
  const bounds: number[] = [];
  if (options.cuts !== undefined) {
    bounds.push(0, ...options.cuts.map((cut) => cut - z0), along);
  } else {
    for (let i = 0; i <= count; i += 1) bounds.push((along * i) / count);
  }
  for (let i = 0; i < count; i += 1) {
    const from = (bounds[i] ?? 0) + (i === 0 ? 0 : GAP / 2);
    const to = (bounds[i + 1] ?? along) - (i === count - 1 ? 0 : GAP / 2);
    const [x0, x1, pz0, pz1] =
      direction === "vertical"
        ? [-d.hx + from, -d.hx + to, z0, z1]
        : [-d.hx, d.hx, z0 + from, z0 + to];
    out.push(box([x0, y0, pz0], [x1, y1, pz1], paint));
    if (handle === "none") continue;
    out.push(handlePiece(d, handle, x0, x1, pz0, pz1, i, count));
  }
  return out;
}

function handlePiece(
  d: Dims,
  kind: Exclude<Handle, "none">,
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  index: number,
  count: number,
): Primitive {
  const tone = fixed("metal-dark");
  const yMin = -d.hy;
  const yMax = -d.hy + HANDLE_DEPTH;
  const w = x1 - x0;
  const h = z1 - z0;
  if (kind === "vertical") {
    const length = Math.min(300, h / 3);
    const inset = Math.min(25, w / 4);
    // Junto ao lado de abrir: os pares abrem para o meio, e a porta única, para a direita.
    const rightSide = count === 1 || index < count / 2;
    const hx0 = rightSide ? x1 - inset - HANDLE_THICKNESS : x0 + inset;
    const zc = z0 + h / 2;
    return box(
      [hx0, yMin, zc - length / 2],
      [hx0 + HANDLE_THICKNESS, yMax, zc + length / 2],
      tone,
    );
  }
  const length = Math.min(150, w / 3);
  const inset = Math.min(25, h / 4);
  const xc = x0 + w / 2;
  const top = z1 - inset;
  return box(
    [xc - length / 2, yMin, top - HANDLE_THICKNESS],
    [xc + length / 2, yMax, top],
    tone,
  );
}

/** Tampo de mesa: inteiro em x e y, `t` de espessura no alto, e quatro pernas `s × s` (mesa de centro, mesa). */
export function tableShape(
  d: Dims,
  thickness: number,
  leg: number,
): Primitive[] {
  const legs = feet(d, leg, d.height - thickness, MAIN);
  return [
    ...legs,
    box([-d.hx, -d.hy, d.height - thickness], [d.hx, d.hy, d.height], MAIN),
  ];
}

/** Corpo de móvel de portas ou gavetas: o corpo atrás da frente, de `z0` a `z1`, inteiro em x. */
export function body(
  d: Dims,
  z0: number,
  z1: number,
  paint: Paint = MAIN,
): Primitive {
  return box([-d.hx, -d.hy + BODY_FRONT_OFFSET, z0], [d.hx, d.hy, z1], paint);
}

/** Portas lado a lado em todo o móvel (guarda-roupa, armário, rack, gabinete). */
export function doorCount(width: number, perDoor: number): number {
  return Math.max(1, Math.round(width / perDoor));
}
