import {
  body,
  dims,
  doorCount,
  front,
  MAIN,
  type Primitive,
} from "../parts.ts";

/** Guarda-roupa e armário: corpo inteiro e portas lado a lado, uma a cada 500 mm. */
export function doorsShape(w: number, p: number, a: number): Primitive[] {
  const d = dims(w, p, a);
  return [
    body(d, 0, a),
    ...front(d, {
      count: doorCount(w, 500),
      direction: "vertical",
      z0: 0,
      z1: a,
      paint: MAIN,
      handle: "vertical",
    }),
  ];
}

export const wardrobeShape = doorsShape;
