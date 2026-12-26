import { FURNITURE_TYPES } from "@repo/furniture/catalog";
import { MAX_COORDINATE_MM } from "@repo/geometry/limits";
import { z } from "zod";
import { value as own } from "./base.ts";

export const value = [FURNITURE_TYPES, MAX_COORDINATE_MM, z, own];
