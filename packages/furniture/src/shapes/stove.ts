import {
  body,
  box,
  cylinder,
  dims,
  fixed,
  front,
  type Primitive,
} from "../parts.ts";

export function stoveShape(w: number, p: number, a: number): Primitive[] {
  const d = dims(w, p, a);
  const metal = fixed("metal-dark");
  const t = Math.min(30, a / 20);
  const burner = Math.min(90, w / 6);
  const centers: [number, number][] = [
    [-w / 4, -p / 4],
    [w / 4, -p / 4],
    [-w / 4, p / 4],
    [w / 4, p / 4],
  ];
  if (w >= 700) centers.push([0, 0]);
  return [
    body(d, 0, a - t),
    box([-d.hx, -d.hy, a - t], [d.hx, d.hy, a - 5], metal),
    ...centers.map(([cx, cy]) =>
      cylinder(
        [cx - burner / 2, cy - burner / 2, a - 5],
        [cx + burner / 2, cy + burner / 2, a],
        metal,
      ),
    ),
    ...front(d, {
      count: 1,
      direction: "vertical",
      z0: a / 6,
      z1: (7 * a) / 10,
      paint: fixed("screen"),
      handle: "horizontal",
    }),
  ];
}
