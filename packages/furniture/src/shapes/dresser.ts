import { body, dims, front, MAIN, type Primitive } from "../parts.ts";

export function dresserShape(w: number, p: number, a: number): Primitive[] {
  const d = dims(w, p, a);
  return [
    body(d, 0, a),
    ...front(d, {
      count: Math.max(1, Math.floor(a / 200)),
      direction: "horizontal",
      z0: 0,
      z1: a,
      paint: MAIN,
      handle: "horizontal",
    }),
  ];
}
