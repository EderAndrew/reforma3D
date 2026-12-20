import { MAX_COORDINATE_MM } from "@repo/geometry/limits";
import { z } from "zod";
import { value as own } from "./base.ts";
import { value as shape } from "./shapes/inner.ts";

export const value = [MAX_COORDINATE_MM, z, own, shape];
