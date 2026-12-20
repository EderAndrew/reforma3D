import { box, dims, feet, MAIN, type Primitive } from "../parts.ts";

export function chairShape(w: number, p: number, a: number): Primitive[] {
  const d = dims(w, p, a);
  const t = Math.min(40, a / 20);
  const s = Math.min(40, w / 10, p / 10);
  const backDepth = Math.min(40, p / 10);
  return [
    ...feet(d, s, a / 2 - t, MAIN),
    box([-d.hx, -d.hy, a / 2 - t], [d.hx, d.hy, a / 2], MAIN),
    box([-d.hx, d.hy - backDepth, a / 2], [d.hx, d.hy, a], MAIN),
  ];
}
