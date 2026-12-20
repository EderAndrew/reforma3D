import { typeOf } from "@repo/furniture/catalog";
import { polygonArea } from "@repo/geometry/primitives";
import { z } from "zod";
import { value as own } from "./base.ts";

export const value = [typeOf, polygonArea, z, own];
