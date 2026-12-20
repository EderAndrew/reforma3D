import type { Primitive } from "../parts.ts";
import { seatedShape } from "./sofa.ts";

export const armchairShape = (w: number, p: number, a: number): Primitive[] =>
  seatedShape(w, p, a, 0.15, 650);
