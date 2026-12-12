/**
 * TEMPORÁRIO — não é contrato de domínio (FR-042).
 *
 * Store de diagnóstico da fundação técnica. Não é persistida, não tem histórico e não guarda a
 * câmera (FR-043, FR-044). Uma instância por Provider de cliente (research R-17).
 * Ver specs/001-project-foundation/data-model.md §4.
 */
import { z } from "zod";
import { createStore } from "zustand/vanilla";

import {
  DIAGNOSTIC_CONFIG,
  DiagnosticColor,
  type DiagnosticValidationIssue,
  validateWith,
} from "./diagnostic-config";

export const DiagnosticInteraction = z.enum(["idle", "interacting"]);
export type DiagnosticInteraction = z.infer<typeof DiagnosticInteraction>;

const PALETTE_HEXES = new Set(
  DIAGNOSTIC_CONFIG.palette.map((entry) => entry.hex),
);

const PaletteColor = DiagnosticColor.refine((hex) => PALETTE_HEXES.has(hex), {
  error: "Cor fora da paleta de diagnóstico.",
});

export type DiagnosticActionResult =
  { ok: true } | { ok: false; issues: DiagnosticValidationIssue[] };

export interface DiagnosticState {
  color: DiagnosticColor;
  visible: boolean;
  interaction: DiagnosticInteraction;
  /** Incrementado apenas por `reset()`; a cena observa e restaura a câmera (R-17). */
  cameraResetRequest: number;
}

export interface DiagnosticActions {
  setColor: (value: unknown) => DiagnosticActionResult;
  setVisible: (value: unknown) => DiagnosticActionResult;
  setInteraction: (value: unknown) => DiagnosticActionResult;
  reset: () => void;
}

export type DiagnosticStore = DiagnosticState & DiagnosticActions;

function initialColor(): DiagnosticColor {
  const entry = DIAGNOSTIC_CONFIG.palette.find(
    (item) => item.id === DIAGNOSTIC_CONFIG.initialColorId,
  );
  if (!entry) throw new Error("Configuração de diagnóstico inconsistente.");
  return entry.hex;
}

function initialValues(): Omit<DiagnosticState, "cameraResetRequest"> {
  return {
    color: initialColor(),
    visible: DIAGNOSTIC_CONFIG.initialVisible,
    interaction: "idle",
  };
}

export function createDiagnosticStore() {
  return createStore<DiagnosticStore>()((set) => {
    /** Valida antes de aplicar; se inválido, não chama `set` e o estado fica intacto (EC-10). */
    function apply<K extends keyof DiagnosticState>(
      field: K,
      schema: z.ZodType<DiagnosticState[K]>,
      value: unknown,
    ): DiagnosticActionResult {
      const result = validateWith(schema, value, [field]);
      if (!result.ok) return result;
      set({ [field]: result.value } as Pick<DiagnosticState, K>);
      return { ok: true };
    }

    return {
      ...initialValues(),
      cameraResetRequest: 0,
      setColor: (value) => apply("color", PaletteColor, value),
      setVisible: (value) => apply("visible", z.boolean(), value),
      setInteraction: (value) =>
        apply("interaction", DiagnosticInteraction, value),
      reset: () => {
        set((state) => ({
          ...initialValues(),
          cameraResetRequest: state.cameraResetRequest + 1,
        }));
      },
    };
  });
}
