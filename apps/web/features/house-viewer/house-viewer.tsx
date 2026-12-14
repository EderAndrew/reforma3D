"use client";

import { openProject } from "@repo/renderer/open-project";
import { useId, useMemo, useReducer, useRef, useState } from "react";

import { SceneSlot, type SceneLoader } from "@/components/scene/scene-slot";
import { cn } from "@/lib/utils";

import { CameraControls } from "./camera-controls";
import { DisplayControls } from "./display-controls";
import { formatRoomCount } from "./format";
import { HouseSummary } from "./house-summary";
import { MeasurementPanel } from "./measurement-panel";
import { ModeControls } from "./mode-controls";
import { ProjectStatus } from "./project-status";
import type { CommandCamera } from "./scene/camera-commands";
import { HouseContext, type ReadyHouse } from "./scene/house-context";
import {
  initialView,
  reduceView,
  viewpointsOf,
  type ViewAction,
  type ViewState,
} from "./view-state";

/** Texto de contracts/ui-visualization.md (SPEC-003). */
export const UNSUPPORTED_BROWSER =
  "Seu navegador ou dispositivo não suporta a visualização 3D. As informações da casa continuam disponíveis.";

export const loadHouse: SceneLoader = () =>
  import("./scene/house-canvas").then((module) => module.HouseCanvas);

/**
 * Visualização de uma casa: cena à esquerda, controles e informações à direita, ou empilhados em telas estreitas.
 * Recebe qualquer dado como projeto, e só o que passa na validação é desenhado (FR-011, FR-165). Sem um projeto válido
 * não há o que controlar nem descrever, e a situação ocupa a largura toda.
 */
export function HouseViewer({ project }: { project: unknown }) {
  const opened = useMemo(() => openProject(project), [project]);
  const id = useId();
  const titleId = `${id}-scene`;
  const controlsId = `${id}-controls`;
  const descriptionId = `${id}-description`;
  const summaryId = `${id}-summary`;
  const measurementsId = `${id}-measurements`;
  const house = opened.kind === "ready" ? opened : null;
  const drawable = house?.isEmpty ? null : house;

  const viewpoints = useMemo(
    () => (house ? viewpointsOf(house) : new Map<never, never>()),
    [house],
  );
  const [view, dispatch] = useReducer(
    (state: ViewState, action: ViewAction) =>
      reduceView(state, action, viewpoints),
    viewpoints,
    initialView,
  );
  const [hasScene, setHasScene] = useState(false);
  const camera = useRef<CommandCamera>(null);
  // Outro projeto volta tudo ao início (EC-37), antes que a cena receba a casa nova com as escolhas da anterior.
  const [viewed, setViewed] = useState(opened);
  if (viewed !== opened) {
    setViewed(opened);
    dispatch({ type: "openProject" });
  }

  return (
    <div
      className={cn(
        "mt-8 grid items-start gap-6",
        house && "lg:grid-cols-[minmax(0,1fr)_20rem]",
      )}
    >
      <section
        aria-labelledby={titleId}
        aria-describedby={hasScene ? descriptionId : undefined}
        className="group/scene flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-card lg:sticky lg:top-6 lg:min-h-[36rem]"
      >
        <h2 id={titleId} className="sr-only">
          Casa em 3D
        </h2>
        {drawable && (
          <>
            <HouseContext
              value={{
                house: drawable,
                viewpoints,
                view,
                camera,
                onSceneChange: setHasScene,
              }}
            >
              <SceneSlot
                loadScene={loadHouse}
                unsupportedMessage={UNSUPPORTED_BROWSER}
              />
            </HouseContext>
            <p
              id={descriptionId}
              className="border-t border-border px-5 py-3 text-sm text-muted-foreground group-has-[[role=alert]]/scene:hidden"
            >
              {descriptionOf(drawable, view)}
            </p>
          </>
        )}
        {/* Existe antes do aviso, para que leitores de tela anunciem a troca por um projeto que não aparece. */}
        <div
          role="status"
          className={drawable ? undefined : "flex flex-1 flex-col"}
        >
          {!drawable && <ProjectStatus opened={opened} />}
        </div>
      </section>

      {house && (
        <div className="flex min-w-0 flex-col gap-6">
          <section aria-labelledby={controlsId} className={PANEL}>
            <h2 id={controlsId} className="text-base font-semibold">
              Controles de visualização
            </h2>
            <ModeControls
              rooms={house.project.rooms}
              viewpoints={viewpoints}
              view={view}
              disabled={!hasScene}
              onAction={dispatch}
            />
            <CameraControls
              mode={view.mode}
              disabled={!hasScene}
              onCommand={(command) => camera.current?.(command)}
            />
            <DisplayControls
              view={view}
              disabled={!hasScene}
              onAction={dispatch}
            />
          </section>

          <section aria-labelledby={summaryId} className={PANEL}>
            <h2 id={summaryId} className="text-base font-semibold">
              Sobre a casa
            </h2>
            <HouseSummary {...house} />
          </section>

          <section aria-labelledby={measurementsId} className={PANEL}>
            <h2 id={measurementsId} className="text-base font-semibold">
              Medidas
            </h2>
            {/* A chave fecha o detalhe ao abrir outra casa (EC-37). */}
            <MeasurementPanel key={house.project.id} house={house} />
          </section>
        </div>
      )}
    </div>
  );
}

export const PANEL = "rounded-xl border border-border bg-card p-6 shadow-card";

const HOW_TO_ZOOM = "Use a roda do mouse ou dois dedos para aproximar.";

/** O que a cena mostra e o que se pode fazer nela, no modo atual. */
export function descriptionOf(
  { project: { rooms } }: ReadyHouse,
  { mode, roomId }: ViewState,
): string {
  const house =
    rooms.length === 0
      ? "Paredes da casa"
      : `Casa com ${formatRoomCount(rooms.length)}`;
  switch (mode) {
    case "overview":
      return `${house}, de cima e de lado. Arraste para girar. ${HOW_TO_ZOOM}`;
    case "top":
      return `${house}, em planta. Arraste para mover. ${HOW_TO_ZOOM}`;
    case "interior": {
      const room = rooms.find(({ id }) => id === roomId)?.name ?? "Ambiente";
      return `${room}, por dentro, na altura dos olhos. Arraste para olhar em volta.`;
    }
  }
}
