import { frameOf } from "@repo/furniture/frame";
import { shapeOf } from "@repo/furniture/shapes";
import { MAX_COORDINATE_MM } from "@repo/geometry/limits";
import { value as own } from "./base.ts";
import { value as inner } from "./planar/inner.ts";

export const value = [frameOf, shapeOf, MAX_COORDINATE_MM, own, inner];
