"use client";

import { useThree } from "@react-three/fiber";
import { useEffect } from "react";

/** Prazo para o navegador restaurar o contexto gráfico antes da alternativa visual (SPEC-001 EC-06). */
const CONTEXT_RECOVERY_MS = 5_000;

/** O que toda cena carregada por `SceneSlot` recebe. */
export interface ContextLossHandlers {
  /** `true` quando o contexto é perdido, `false` quando volta. */
  onInterruptedChange: (interrupted: boolean) => void;
  /** O contexto não voltou dentro do prazo. */
  onUnrecovered: () => void;
}

/**
 * Acompanha a perda e a restauração do contexto gráfico (SPEC-001 FR-072, SPEC-003 FR-154). Vai dentro
 * do `<Canvas>`. É um efeito, e não `onCreated`, para que listeners e prazo sejam removidos na
 * desmontagem (EC-09), antes de o R3F descartar o contexto de propósito.
 */
export function ContextLossWatcher({
  onInterruptedChange,
  onUnrecovered,
}: ContextLossHandlers) {
  const canvas = useThree((state) => state.gl.domElement);
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    let deadline: number | undefined;

    const handleLost = (event: Event) => {
      // Sem `preventDefault` o navegador nunca tenta restaurar o contexto.
      event.preventDefault();
      onInterruptedChange(true);
      window.clearTimeout(deadline);
      deadline = window.setTimeout(onUnrecovered, CONTEXT_RECOVERY_MS);
    };
    const handleRestored = () => {
      window.clearTimeout(deadline);
      onInterruptedChange(false);
      invalidate();
    };

    canvas.addEventListener("webglcontextlost", handleLost);
    canvas.addEventListener("webglcontextrestored", handleRestored);
    return () => {
      window.clearTimeout(deadline);
      canvas.removeEventListener("webglcontextlost", handleLost);
      canvas.removeEventListener("webglcontextrestored", handleRestored);
    };
  }, [canvas, invalidate, onInterruptedChange, onUnrecovered]);

  return null;
}
