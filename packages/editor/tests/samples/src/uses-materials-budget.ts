import { EMPTY_BUDGET } from "@repo/materials-budget/budget";
import { MAX_MATERIALS } from "@repo/materials-budget/limits";

export const allowed = [EMPTY_BUDGET, MAX_MATERIALS] as const;
