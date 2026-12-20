import { shapeOf } from "@repo/furniture/shapes";
import { polygonArea } from "@repo/geometry/primitives";
import { ShapeUtils } from "three";
import { value as target } from "./mesh/target.ts";

export const value = [shapeOf, polygonArea, ShapeUtils, target];
