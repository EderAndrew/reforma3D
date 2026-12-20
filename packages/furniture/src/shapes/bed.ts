import { box, dims, fixed, MAIN, type Primitive } from "../parts.ts";

export function bedShape(w: number, p: number, a: number): Primitive[] {
  const d = dims(w, p, a);
  const wood = fixed("wood-dark");
  const headboard = a >= 600;
  const base = headboard ? Math.min(550, a / 2) : a;
  const headDepth = Math.min(60, p / 20);
  const baseBack = headboard ? d.hy - headDepth : d.hy;
  return [
    ...(headboard ? [box([-d.hx, baseBack, 0], [d.hx, d.hy, a], wood)] : []),
    box([-d.hx, -d.hy, 0], [d.hx, baseBack, base / 2], wood),
    box([-d.hx, -d.hy, base / 2], [d.hx, baseBack, base], MAIN),
  ];
}
