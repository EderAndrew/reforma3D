import { body, dims, front, MAIN, type Primitive } from "../parts.ts";

export function nightstandShape(w: number, p: number, a: number): Primitive[] {
  const d = dims(w, p, a);
  return [
    body(d, 0, a),
    ...front(d, {
      count: 1,
      direction: "horizontal",
      z0: a / 2,
      z1: a,
      paint: MAIN,
      handle: "horizontal",
    }),
  ];
}
