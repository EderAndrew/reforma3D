import { dims, tableShape, type Primitive } from "../parts.ts";

export function coffeeTableShape(w: number, p: number, a: number): Primitive[] {
  const d = dims(w, p, a);
  return tableShape(d, Math.min(40, a / 10), Math.min(50, w / 10, p / 10));
}
