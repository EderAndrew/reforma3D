/**
 * A situação da conferência do espaço na tela (SPEC-006, data-model.md § Situação na tela, R-11). Funções puras. O
 * relatório é guardado junto com a entrada que o gerou: só aparece enquanto essa entrada é a da casa atual, e por isso
 * um resultado antigo não tem como aparecer como atual (FR-123, SEC-009).
 *
 * As funções da análise chegam como parâmetro, porque o pacote é carregado depois da primeira pintura (FR-125).
 */
import type {
  SpatialInput,
  SpatialReport,
} from "@repo/spatial-validation/analyze";

export interface SpatialCheck {
  readonly analyzeSpace: (input: SpatialInput) => SpatialReport;
  readonly sameSpatialInput: (a: SpatialInput, b: SpatialInput) => boolean;
}

export interface CurrentHouse {
  /** Muda ao abrir outra casa. */
  readonly openedCount: number;
  readonly input: SpatialInput;
}

export interface Checked extends CurrentHouse {
  /** `null` quando a análise falhou. */
  readonly report: SpatialReport | null;
}

export type Situation =
  | { readonly status: "running" }
  | {
      readonly status: "complete" | "incomplete" | "editing";
      readonly report: SpatialReport;
    }
  | { readonly status: "unavailable" };

const isCurrent = (
  checked: Checked,
  current: CurrentHouse,
  check: SpatialCheck,
) =>
  checked.openedCount === current.openedCount &&
  check.sameSpatialInput(checked.input, current.input);

export const needsAnalysis = (
  checked: Checked | null,
  current: CurrentHouse,
  check: SpatialCheck,
): boolean => checked === null || !isCurrent(checked, current, check);

/** Uma falha inesperada vira um resultado sem relatório. Nada vai para o console (FR-182, SEC-008). */
export function analysisOf(
  current: CurrentHouse,
  check: SpatialCheck,
): Checked {
  try {
    return { ...current, report: check.analyzeSpace(current.input) };
  } catch {
    return { ...current, report: null };
  }
}

export function situationOf(
  checked: Checked | null,
  current: CurrentHouse,
  isEditing: boolean,
  check: SpatialCheck | null,
): Situation {
  if (!check || !checked || !isCurrent(checked, current, check))
    return { status: "running" };
  const { report } = checked;
  if (!report) return { status: "unavailable" };
  return { status: isEditing ? "editing" : report.status, report };
}
