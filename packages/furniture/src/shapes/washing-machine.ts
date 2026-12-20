import { box, dims, fixed, MAIN, type Primitive } from "../parts.ts";

export function washingMachineShape(
  w: number,
  p: number,
  a: number,
): Primitive[] {
  const d = dims(w, p, a);
  const metal = fixed("metal-dark");
  const q = Math.min(100, a / 8);
  const k = Math.min(120, p / 5);
  return [
    box([-d.hx, -d.hy, 0], [d.hx, d.hy, a - q], MAIN),
    box([-d.hx, d.hy - k, a - q], [d.hx, d.hy, a], metal),
    box([-d.hx, -d.hy, a - q], [d.hx, d.hy - k, a - 5], MAIN),
    box([-d.hx + 30, -d.hy + 30, a - 5], [d.hx - 30, d.hy - 30, a], metal),
  ];
}
