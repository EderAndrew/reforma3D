"use client";

import { Box, RotateCw } from "lucide-react";
import dynamic from "next/dynamic";
import {
  useCallback,
  useState,
  useSyncExternalStore,
  type ComponentType,
} from "react";

import { canUseWebGL2 } from "@/lib/webgl-support";

import type { ContextLossHandlers } from "./context-loss-watcher";
import { SceneErrorBoundary } from "./scene-error-boundary";
import { SceneFallback } from "./scene-fallback";

/** Carrega o componente da cena. Deve usar `import()` para que o código 3D fique num chunk à parte. */
export type SceneLoader = () => Promise<ComponentType<ContextLossHandlers>>;

// Ocupa a altura disponível da região, nunca menos de 26rem (o placeholder tem a mesma caixa).
const SCENE_AREA = "h-full min-h-[26rem] w-full flex-1 bg-secondary";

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

let webgl2Support: boolean | undefined;
const noSubscription = () => () => undefined;
const detectOnce = () => (webgl2Support ??= canUseWebGL2());
const unknownOnServer = () => null;

/** A cena e o aviso de interrupção. Remontada pelo boundary a cada nova tentativa. */
function LiveScene({
  loadScene,
  onUnrecovered,
}: {
  loadScene: SceneLoader;
  onUnrecovered: () => void;
}) {
  // O chunk 3D só é baixado depois que a detecção dá positivo (SPEC-001 FR-082). É criado a cada
  // tentativa porque o `dynamic` memoriza a falha: com uma instância única, "Tentar novamente" nunca se
  // recuperaria de um download interrompido.
  const [Scene] = useState(() =>
    dynamic(loadScene, { ssr: false, loading: ScenePlaceholder }),
  );
  const [interrupted, setInterrupted] = useState(false);

  return (
    <>
      <div className="absolute inset-0">
        <Scene
          onInterruptedChange={setInterrupted}
          onUnrecovered={onUnrecovered}
        />
      </div>
      {/* A live region existe antes do aviso, para que leitores de tela anunciem a mudança. */}
      <div role="status">
        {interrupted && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-secondary px-6 text-center">
            <RotateCw
              aria-hidden="true"
              className="size-10 text-primary-text"
            />
            <p className="text-foreground">
              A visualização 3D foi interrompida. Tentando recuperar…
            </p>
          </div>
        )}
      </div>
    </>
  );
}

/**
 * Lugar de uma cena 3D: detecta WebGL 2, carrega a cena sob demanda e contém as falhas (SPEC-003 FR-141,
 * FR-163, R-12). `unsupportedMessage` aparece sem suporte, depois de uma perda de contexto não
 * recuperada e quando a cena falha. `loadScene` deve ter identidade estável.
 */
export function SceneSlot({
  loadScene,
  unsupportedMessage,
}: {
  loadScene: SceneLoader;
  unsupportedMessage: string;
}) {
  // `null` no servidor e na hidratação; a detecção roda só no navegador, depois da montagem.
  const supported = useSyncExternalStore(
    noSubscription,
    detectOnce,
    unknownOnServer,
  );
  const [unrecovered, setUnrecovered] = useState(false);
  // Identidade estável: trocar o callback reiniciaria o prazo de recuperação da cena.
  const handleUnrecovered = useCallback(() => {
    setUnrecovered(true);
  }, []);

  if (supported === null) return <ScenePlaceholder />;

  return (
    <div className={`${SCENE_AREA} relative flex flex-col`}>
      {supported && !unrecovered ? (
        <SceneErrorBoundary fallbackMessage={unsupportedMessage}>
          <LiveScene loadScene={loadScene} onUnrecovered={handleUnrecovered} />
        </SceneErrorBoundary>
      ) : (
        <SceneFallback message={unsupportedMessage} />
      )}
    </div>
  );
}
