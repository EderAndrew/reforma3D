import { body, dims, front, MAIN, type Primitive } from "../parts.ts";

export function refrigeratorShape(
  w: number,
  p: number,
  a: number,
): Primitive[] {
  const d = dims(w, p, a);
  const two = a >= 1500;
  return [
    body(d, 0, a),
    ...front(d, {
      count: two ? 2 : 1,
      direction: "horizontal",
      z0: 0,
      z1: a,
      paint: MAIN,
      handle: "vertical",
      ...(two ? { cuts: [(2 * a) / 3] } : {}),
    }),
  ];
}
