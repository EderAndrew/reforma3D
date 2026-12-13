import { polygonArea } from "@repo/geometry/primitives";
import { ShapeUtils } from "three";
import { value as target } from "./mesh/target.ts";

export const value = [polygonArea, ShapeUtils, target];
