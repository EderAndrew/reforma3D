"use client";

import type { House } from "@repo/editor/house";
import type { SpatialReport } from "@repo/spatial-validation/analyze";
import { useCallback, useEffect, useMemo, useState } from "react";

import {
  analysisOf,
  needsAnalysis,
  situationOf,
  type Checked,
  type SpatialCheck,
  type Situation,
} from "./check-state";

/**
 * A conferência do espaço da casa aberta (SPEC-006, R-11), fora da store do editor e do histórico. O pacote da análise é
 * carregado depois da primeira pintura, para a abertura não esperar por ele (FR-125). Cada análise roda numa tarefa
 * própria, depois da confirmação, e nunca durante um arraste (FR-122). A casa vem da store, que só recebe o que saiu de
 * `openHouse` ou de `proposeEdit` (SEC-001). Nada é escrito no console (SEC-008).
 */
export function useSpatialCheck(
  house: House,
  openedCount: number,
  isEditing: boolean,
): {
  situation: Situation;
  /** O último relatório desta casa, que a lista mantém enquanto a análise seguinte não termina. */
  lastReport: SpatialReport | null;
  /** Quantas análises já rodaram, para os testes conferirem que nada a mais foi refeito (SC-012). */
  runs: number;
  retry: () => void;
} {
  const [check, setCheck] = useState<SpatialCheck | null>(null);
  const [hasLoadFailed, setHasLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [checked, setChecked] = useState<Checked | null>(null);
  const [runs, setRuns] = useState(0);

  const { project, analysis, objects } = house;
  const current = useMemo(
    () => ({ openedCount, input: { project, analysis, objects } }),
    [openedCount, project, analysis, objects],
  );

  useEffect(() => {
    let isCurrent = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const frame = requestAnimationFrame(() => {
      timer = setTimeout(() => {
        import("@repo/spatial-validation/analyze").then(
          (loaded) => {
            if (isCurrent) setCheck(loaded);
          },
          () => {
            if (isCurrent) setHasLoadFailed(true);
          },
        );
      }, 0);
    });
    return () => {
      isCurrent = false;
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [attempt]);

  useEffect(() => {
    if (!check || isEditing || !needsAnalysis(checked, current, check)) return;
    const timer = setTimeout(() => {
      setChecked(analysisOf(current, check));
      setRuns((count) => count + 1);
    }, 0);
    return () => {
      clearTimeout(timer);
    };
  }, [check, checked, current, isEditing]);

  const retry = useCallback(() => {
    setChecked(null);
    setHasLoadFailed(false);
    setAttempt((count) => count + 1);
  }, []);

  const situation: Situation = hasLoadFailed
    ? { status: "unavailable" }
    : situationOf(checked, current, isEditing, check);
  const lastReport =
    !hasLoadFailed && checked?.openedCount === openedCount
      ? checked.report
      : null;
  return { situation, lastReport, runs, retry };
}
