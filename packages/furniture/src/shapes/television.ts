import { box, dims, fixed, MAIN, type Primitive } from "../parts.ts";

export function televisionShape(w: number, p: number, a: number): Primitive[] {
  const d = dims(w, p, a);
  const s = Math.min(5, p / 4);
  const b = Math.min(20, w / 20, a / 20);
  return [
    box([-d.hx, -d.hy + s, 0], [d.hx, d.hy, a], MAIN),
    box([-d.hx + b, -d.hy, b], [d.hx - b, -d.hy + s, a - b], fixed("screen")),
  ];
}
