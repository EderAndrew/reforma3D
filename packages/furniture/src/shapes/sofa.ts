import { box, dims, feet, fixed, MAIN, type Primitive } from "../parts.ts";

/** Sofá e poltrona: o assento está na frente e o encosto atrás, entre os braços (furniture-api.md § Por tipo). */
export function seatedShape(
  width: number,
  depth: number,
  height: number,
  armShare: number,
  minArmedWidth: number,
): Primitive[] {
  const d = dims(width, depth, height);
  const p = Math.min(60, height / 10);
  const arm = width < minArmedWidth ? 0 : Math.min(150, armShare * width);
  const back = Math.min(200, depth / 4);
  const armTop = p + (3 * (height - p)) / 4;
  const seatTop = p + (height - p) / 2;
  const inner = d.hx - arm;
  const parts: Primitive[] = [...feet(d, 40, p, fixed("wood-dark"))];
  if (arm > 0) {
    parts.push(
      box([-d.hx, -d.hy, p], [-inner, d.hy, armTop], MAIN),
      box([inner, -d.hy, p], [d.hx, d.hy, armTop], MAIN),
    );
  }
  parts.push(
    box([-inner, d.hy - back, p], [inner, d.hy, height], MAIN),
    box([-inner, -d.hy, p], [inner, d.hy - back, seatTop], MAIN),
  );
  return parts;
}

export const sofaShape = (w: number, p: number, a: number): Primitive[] =>
  seatedShape(w, p, a, 0.12, 1100);
