import { polygonArea } from "@repo/geometry/primitives";
import { z } from "zod";
import { value as own } from "./base.ts";

export const value = [polygonArea, z, own];
