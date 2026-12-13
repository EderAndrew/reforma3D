"use client";

import { SceneSlot, type SceneLoader } from "@/components/scene/scene-slot";

/** Texto do contrato da SPEC-001 (contracts/ui-diagnostic-page.md § Estados). */
const UNSUPPORTED =
  "Seu navegador ou dispositivo não suporta a visualização 3D. Os controles continuam disponíveis.";

const loadDiagnosticScene: SceneLoader = () =>
  import("./diagnostic-scene").then((module) => module.DiagnosticScene);

/** A cena de diagnóstico no lugar de cena compartilhado (SPEC-003 R-12). */
export function DiagnosticSceneSlot() {
  return (
    <SceneSlot
      loadScene={loadDiagnosticScene}
      unsupportedMessage={UNSUPPORTED}
    />
  );
}
