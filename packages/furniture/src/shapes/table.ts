import { dims, tableShape, type Primitive } from "../parts.ts";

export function tableShapeOf(w: number, p: number, a: number): Primitive[] {
  const d = dims(w, p, a);
  return tableShape(d, Math.min(40, a / 15), Math.min(60, w / 10, p / 10));
}
