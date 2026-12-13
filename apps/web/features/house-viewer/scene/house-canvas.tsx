"use client";

import { PerspectiveCamera } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import { frameOverview } from "@repo/renderer/framing";
import { buildHouseScene, type HouseScene } from "@repo/renderer/house-scene";
import { useEffect, useMemo, useRef } from "react";
import { MathUtils } from "three";

import {
  ContextLossWatcher,
  type ContextLossHandlers,
} from "@/components/scene/context-loss-watcher";

import type { Viewpoints } from "../view-state";

import { useShownHouse, type ReadyHouse } from "./house-context";
import { HouseModel } from "./house-model";
import { InteriorCamera } from "./interior-camera";
import { labelPointsOf } from "./label-point";
import { openingMarksOf } from "./opening-marks";
import { BACKGROUND, floorColorsOf } from "./palette";
import { RoomLabelLayer, RoomLabelTracker } from "./room-labels";
import { SceneLights } from "./scene-lights";
import { useSceneMaterials } from "./scene-materials";
import { TopCamera } from "./top-camera";

/**
 * A casa no modo escolhido, desenhada sob demanda (FR-150). `flat` desliga o tone mapping, para as cores saírem como na
 * paleta, e o teto de 2 pixels por ponto limita o custo em telas densas (FR-151). Cada modo tem a sua câmera, que nasce
 * no início dele: a troca é imediata e não refaz a geometria (FR-117, FR-134).
 */
export function HouseCanvas(contextLoss: ContextLossHandlers) {
  const { house, viewpoints, view, onSceneChange } = useShownHouse();
  const { scene, labels, openingMarks, floorColors, key } = useMemo(
    () => drawingOf(house, viewpoints),
    [house, viewpoints],
  );
  const viewpoint = view.roomId ? viewpoints.get(view.roomId) : undefined;
  const materials = useSceneMaterials();
  const labelLayer = useRef<HTMLDivElement>(null);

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
        <SceneLights scene={scene} />
        <HouseModel
          key={key}
          scene={scene}
          openingMarks={openingMarks}
          showOpeningMarks={view.mode === "top"}
          floorColors={floorColors}
          materials={materials}
        />
        <RoomLabelTracker labels={labels} layer={labelLayer} />
        {view.mode === "overview" && <OverviewCamera bounds={scene.bounds} />}
        {view.mode === "top" && <TopCamera bounds={scene.bounds} />}
        {view.mode === "interior" && viewpoint?.available && (
          <InteriorCamera
            key={`${key}/${view.roomId ?? ""}`}
            viewpoint={viewpoint}
            bounds={scene.bounds}
          />
        )}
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

/**
 * Tudo o que a cena mostra de uma casa. Uma falha na geração sobe para o `SceneErrorBoundary`: nunca aparece só parte
 * da casa (EC-26). A chave nova faz o R3F descartar as geometrias da casa anterior (R-10).
 */
function drawingOf({ project, analysis }: ReadyHouse, viewpoints: Viewpoints) {
  const result = buildHouseScene(project, analysis);
  if (!result.ok) throw new Error(result.reason);
  return {
    scene: result.scene,
    labels: labelPointsOf(project, viewpoints, result.scene),
    openingMarks: openingMarksOf(result.scene),
    floorColors: floorColorsOf(project),
    key: MathUtils.generateUUID(),
  };
}

/** A casa inteira, de entre a direita e a frente da planta, para o tamanho atual da tela (FR-100, FR-111, R-06). */
function OverviewCamera({ bounds }: { bounds: HouseScene["bounds"] }) {
  const size = useThree((state) => state.size);
  const { position, target, fovDegrees, near, far } = useMemo(
    () => frameOverview(bounds, size),
    [bounds, size],
  );
  return (
    <PerspectiveCamera
      makeDefault
      position={[...position]}
      fov={fovDegrees}
      near={near}
      far={far}
      onUpdate={(camera) => {
        camera.lookAt(...target);
      }}
    />
  );
}
