import {
  box,
  dims,
  doorCount,
  fixed,
  front,
  MAIN,
  BODY_FRONT_OFFSET,
  type Primitive,
} from "../parts.ts";

export function vanityShape(w: number, p: number, a: number): Primitive[] {
  const d = dims(w, p, a);
  const tap = Math.min(150, a / 6);
  const bodyTop = a - tap - 20;
  const counterTop = a - tap;
  const bowlW = Math.min(w - 80, 500);
  const bowlD = Math.min(p - 80, 350);
  const hx = bowlW / 2;
  const hy = bowlD / 2;
  return [
    box([-d.hx, -d.hy + BODY_FRONT_OFFSET, 0], [d.hx, d.hy, bodyTop], MAIN),
    ...front(d, {
      count: doorCount(w, 500),
      direction: "vertical",
      z0: 0,
      z1: bodyTop,
      paint: MAIN,
      handle: "vertical",
    }),
    // Tampo em quatro peças ao redor da cuba.
    box([-d.hx, -d.hy, bodyTop], [d.hx, -hy, counterTop], MAIN),
    box([-d.hx, hy, bodyTop], [d.hx, d.hy, counterTop], MAIN),
    box([-d.hx, -hy, bodyTop], [-hx, hy, counterTop], MAIN),
    box([hx, -hy, bodyTop], [d.hx, hy, counterTop], MAIN),
    // Cuba rebaixada 3 mm, e a torneira atrás dela.
    box([-hx, -hy, bodyTop], [hx, hy, counterTop - 3], fixed("porcelain")),
    box([-10, hy, counterTop], [10, hy + 20, a], fixed("metal-dark")),
  ];
}
