"use client";

import type { ElementRef } from "@repo/spatial-validation/analyze";
import { createContext, use } from "react";

/** O que a cena deve tracejar: os elementos do resultado aberto, e só dele (SPEC-006, FR-150). */
export interface Highlighted {
  readonly elements: readonly ElementRef[];
  /** O móvel arrastado, que fica sem traço (FR-122). */
  readonly movingId: string | null;
}

export const HighlightedContext = createContext<Highlighted | null>(null);

/** `null` fora da conferência do espaço, como em `/verificacao`, ou sem resultado aberto. */
export const useHighlighted = () => use(HighlightedContext);
