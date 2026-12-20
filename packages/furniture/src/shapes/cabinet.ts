import type { Primitive } from "../parts.ts";
import { doorsShape } from "./wardrobe.ts";

export const cabinetShape = (w: number, p: number, a: number): Primitive[] =>
  doorsShape(w, p, a);
