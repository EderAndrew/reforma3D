import { box, dims, fixed, MAIN, type Primitive } from "../parts.ts";

export function pictureShape(w: number, p: number, a: number): Primitive[] {
  const d = dims(w, p, a);
  const f = Math.min(30, 0.1 * Math.min(w, a));
  const frame = fixed("frame");
  return [
    box([-d.hx, -d.hy, 0], [d.hx, d.hy, f], frame),
    box([-d.hx, -d.hy, a - f], [d.hx, d.hy, a], frame),
    box([-d.hx, -d.hy, f], [-d.hx + f, d.hy, a - f], frame),
    box([d.hx - f, -d.hy, f], [d.hx, d.hy, a - f], frame),
    box(
      [-d.hx + f, -d.hy + Math.min(2, p / 4), f],
      [d.hx - f, d.hy, a - f],
      MAIN,
    ),
  ];
}
