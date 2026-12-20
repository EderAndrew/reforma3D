import { cylinder, dims, fixed, MAIN, type Primitive } from "../parts.ts";

export function plantShape(w: number, p: number, a: number): Primitive[] {
  const d = dims(w, p, a);
  const pot = Math.min(400, 0.35 * a);
  const wide = pot + 0.6 * (a - pot);
  const nx = 0.3 * w;
  const ny = 0.3 * p;
  return [
    cylinder([-nx, -ny, 0], [nx, ny, pot], fixed("clay")),
    cylinder([-d.hx, -d.hy, pot], [d.hx, d.hy, wide], MAIN),
    cylinder([-nx, -ny, wide], [nx, ny, a], MAIN),
  ];
}
