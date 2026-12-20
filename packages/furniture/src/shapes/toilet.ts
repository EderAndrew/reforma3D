import { box, cylinder, dims, type Primitive } from "../parts.ts";

export function toiletShape(w: number, p: number, a: number): Primitive[] {
  const d = dims(w, p, a);
  const tank = Math.min(200, p / 3);
  return [
    box([-d.hx, d.hy - tank, 0], [d.hx, d.hy, a]),
    cylinder([-d.hx, -d.hy, 0], [d.hx, d.hy - tank, Math.min(400, a)]),
  ];
}
