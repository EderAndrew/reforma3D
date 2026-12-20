import {
  body,
  dims,
  doorCount,
  feet,
  fixed,
  front,
  MAIN,
  type Primitive,
} from "../parts.ts";

export function tvStandShape(w: number, p: number, a: number): Primitive[] {
  const d = dims(w, p, a);
  const legs = a < 300 ? 0 : Math.min(100, a / 5);
  return [
    ...(legs > 0 ? feet(d, 30, legs, fixed("wood-dark")) : []),
    body(d, legs, a),
    ...front(d, {
      count: doorCount(w, 600),
      direction: "vertical",
      z0: legs,
      z1: a,
      paint: MAIN,
      handle: "vertical",
    }),
  ];
}
