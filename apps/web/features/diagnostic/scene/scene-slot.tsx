"use client";

import { Box } from "lucide-react";
import dynamic from "next/dynamic";
import { useSyncExternalStore } from "react";

import { canUseWebGL2 } from "./webgl-support";

// Ocupa a altura disponível da região, nunca menos de 26rem (o placeholder tem a mesma caixa).
const SCENE_AREA = "min-h-[26rem] w-full flex-1 bg-secondary";

function ScenePlaceholder() {
  return (
    <div
      className={`${SCENE_AREA} flex flex-col items-center justify-center gap-3 px-6 text-center`}
    >
      <Box aria-hidden="true" className="size-10 text-primary-text" />
      <p className="text-foreground">Carregando visualização 3D…</p>
    </div>
  );
}

/** O chunk 3D (three, R3F, Drei) só é baixado depois que a detecção dá positivo (FR-082). */
const DiagnosticScene = dynamic(
  () => import("./diagnostic-scene").then((module) => module.DiagnosticScene),
  { ssr: false, loading: ScenePlaceholder },
);

let webgl2Support: boolean | undefined;
const noSubscription = () => () => undefined;
const detectOnce = () => (webgl2Support ??= canUseWebGL2());
const unknownOnServer = () => null;

export function SceneSlot() {
  // `null` no servidor e na hidratação; a detecção roda só no navegador, depois da montagem.
  const supported = useSyncExternalStore(
    noSubscription,
    detectOnce,
    unknownOnServer,
  );

  if (supported === null) return <ScenePlaceholder />;

  if (!supported) {
    // Texto provisório; o estado completo de "sem suporte" chega em US5.
    return (
      <div
        className={`${SCENE_AREA} flex items-center justify-center px-6 text-center`}
      >
        <p role="alert" className="max-w-sm text-foreground">
          Seu navegador ou dispositivo não suporta a visualização 3D. Os
          controles continuam disponíveis.
        </p>
      </div>
    );
  }

  return (
    <div className={`${SCENE_AREA} relative`}>
      <div className="absolute inset-0">
        <DiagnosticScene />
      </div>
    </div>
  );
}
