import { box, dims, type Primitive } from "../parts.ts";

/** Uma caixa só, do volume inteiro. As seis faces, inclusive a de baixo, saem no renderer (Q13). */
export function rugShape(w: number, p: number, a: number): Primitive[] {
  const d = dims(w, p, a);
  return [box([-d.hx, -d.hy, 0], [d.hx, d.hy, a])];
}
