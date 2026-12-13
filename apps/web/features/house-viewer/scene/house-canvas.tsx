"use client";

import { Canvas } from "@react-three/fiber";
import { buildHouseScene } from "@repo/renderer/house-scene";
import { Fragment, useCallback, useEffect, useMemo, useRef } from "react";
import { MathUtils } from "three";

import {
  ContextLossWatcher,
  type ContextLossHandlers,
} from "@/components/scene/context-loss-watcher";

import { StatusMessage } from "../project-status";
import type { Viewpoints } from "../view-state";

import { useShownHouse, type ReadyHouse } from "./house-context";
import { HouseModel } from "./house-model";
import { InteriorCamera } from "./interior-camera";
import { labelPointsOf } from "./label-point";
import { openingMarksOf } from "./opening-marks";
import { OverviewCamera } from "./overview-camera";
import { BACKGROUND, floorColorsOf } from "./palette";
import { RoomLabelLayer, RoomLabelTracker } from "./room-labels";
import { SceneLights } from "./scene-lights";
import { useSceneMaterials } from "./scene-materials";
import { TopCamera } from "./top-camera";
import type { RestartHiding } from "./wall-hiding";

/** A geração acontece uma vez por casa, antes de existir um canvas (FR-134). */
export function HouseCanvas(contextLoss: ContextLossHandlers) {
  const { house, viewpoints } = useShownHouse();
  const drawing = useMemo(
    () => drawingOf(house, viewpoints),
    [house, viewpoints],
  );
  // O `alert` esconde a descrição da cena, que ensina a mover a câmera.
  return drawing ? (
    <DrawnHouse drawing={drawing} contextLoss={contextLoss} />
  ) : (
    <div role="alert" className="flex h-full flex-col">
      <StatusMessage kind="too-complex" />
    </div>
  );
}

/**
 * A casa no modo escolhido, desenhada sob demanda (FR-150). `flat` desliga o tone mapping, para as cores saírem como na
 * paleta, e o teto de 2 pixels por ponto limita o custo em telas densas (FR-151). Cada modo tem a sua câmera, que nasce
 * no início dele: a troca é imediata e não refaz a geometria (FR-117, FR-134).
 */
function DrawnHouse({
  drawing: { scene, labels, openingMarks, floorColors, key },
  contextLoss,
}: {
  drawing: Drawing;
  contextLoss: ContextLossHandlers;
}) {
  const { viewpoints, view, camera, onSceneChange } = useShownHouse();
  const viewpoint = view.roomId ? viewpoints.get(view.roomId) : undefined;
  const materials = useSceneMaterials();
  const labelLayer = useRef<HTMLDivElement>(null);
  const hiding = useRef<RestartHiding>(null);
  const restartHiding = useCallback(() => hiding.current?.(), []);

  useEffect(() => {
    onSceneChange(true);
    return () => {
      onSceneChange(false);
    };
  }, [onSceneChange]);

  return (
    <>
      <Canvas frameloop="demand" dpr={[1, 2]} flat shadows="percentage">
        <color attach="background" args={[BACKGROUND]} />
        <SceneLights scene={scene} shadows={view.shadows} />
        {/* Outra casa, outro modelo e outra câmera. Uma chave só: repetida entre irmãos, a casa anterior ficaria na cena. */}
        <Fragment key={key}>
          <HouseModel
            scene={scene}
            openingMarks={openingMarks}
            showOpeningMarks={view.mode === "top"}
            hidesWalls={view.mode === "overview" && view.hideWalls}
            hiding={hiding}
            floorColors={floorColors}
            materials={materials}
          />
          <RoomLabelTracker labels={labels} layer={labelLayer} />
          {view.mode === "overview" && (
            <OverviewCamera
              ref={camera}
              bounds={scene.bounds}
              onStart={restartHiding}
            />
          )}
          {view.mode === "top" && (
            <TopCamera ref={camera} bounds={scene.bounds} />
          )}
          {view.mode === "interior" && viewpoint?.available && (
            <InteriorCamera
              key={view.roomId}
              ref={camera}
              viewpoint={viewpoint}
              bounds={scene.bounds}
            />
          )}
        </Fragment>
        <ContextLossWatcher {...contextLoss} />
      </Canvas>
      <RoomLabelLayer
        ref={labelLayer}
        labels={labels}
        hidden={view.mode === "interior"}
      />
    </>
  );
}

type Drawing = NonNullable<ReturnType<typeof drawingOf>>;

/**
 * Tudo o que a cena mostra de uma casa, ou `null` se ela passa do limite de triângulos, o que não se resolve tentando
 * de novo (SEC-002). Outra falha na geração sobe para o `SceneErrorBoundary`: nunca aparece só parte
 * da casa (EC-26). A chave nova faz o R3F descartar as geometrias da casa anterior (R-10).
 */
function drawingOf({ project, analysis }: ReadyHouse, viewpoints: Viewpoints) {
  const result = buildHouseScene(project, analysis);
  if (!result.ok) {
    if (result.reason === "too-complex") return null;
    throw new Error(result.reason);
  }
  return {
    scene: result.scene,
    labels: labelPointsOf(project, viewpoints, result.scene),
    openingMarks: openingMarksOf(result.scene),
    floorColors: floorColorsOf(project),
    key: MathUtils.generateUUID(),
  };
}
