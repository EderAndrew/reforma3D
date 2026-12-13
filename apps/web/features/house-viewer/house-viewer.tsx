"use client";

import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { openProject, type OpenedProject } from "@repo/renderer/open-project";
import { useState } from "react";

import { SceneSlot, type SceneLoader } from "@/components/scene/scene-slot";

/** Textos de contracts/ui-visualization.md (SPEC-003). */
const UNSUPPORTED_BROWSER =
  "Seu navegador ou dispositivo não suporta a visualização 3D. As informações da casa continuam disponíveis.";

const NOT_SHOWN: Record<Exclude<OpenedProject["kind"], "ready">, string> = {
  incomplete:
    "Não é possível mostrar a casa sem todas as medidas das paredes e aberturas.",
  unsupported: "O projeto usa um recurso que a visualização ainda não aceita.",
  draft: "Ele precisa ser concluído e validado antes de aparecer em 3D.",
  invalid: "Não é possível mostrar a casa até que eles sejam corrigidos.",
};

const NOT_SHOWN_TITLE: typeof NOT_SHOWN = {
  incomplete: "Faltam medidas",
  unsupported: "Ainda não conseguimos mostrar esta casa",
  draft: "Este projeto é um rascunho",
  invalid: "Este projeto tem problemas",
};

/**
 * Abre a casa de referência (Fixture F), provisória até a etapa 003.8, e só carrega o código 3D quando há o que desenhar
 * (FR-013). As demais situações viram texto.
 */
export function HouseViewer() {
  const [opened] = useState(() => openProject(referenceHouse.project));

  if (opened.kind !== "ready")
    return (
      <Message
        title={NOT_SHOWN_TITLE[opened.kind]}
        text={NOT_SHOWN[opened.kind]}
      />
    );
  if (opened.isEmpty)
    return (
      <Message
        title="Casa sem paredes"
        text="Este projeto ainda não tem paredes nem ambientes."
      />
    );

  const { project, analysis } = opened;
  const loadScene: SceneLoader = async () => {
    const { HouseCanvas } = await import("./scene/house-canvas");
    return function LoadedHouse(contextLoss) {
      return (
        <HouseCanvas project={project} analysis={analysis} {...contextLoss} />
      );
    };
  };
  return (
    <SceneSlot loadScene={loadScene} unsupportedMessage={UNSUPPORTED_BROWSER} />
  );
}

function Message({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex min-h-[26rem] flex-col items-center justify-center gap-2 bg-secondary px-6 text-center">
      <h3 className="font-semibold">{title}</h3>
      <p className="max-w-prose text-pretty text-muted-foreground">{text}</p>
    </div>
  );
}
