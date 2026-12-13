"use client";

import { PerspectiveCamera } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import { frameOverview } from "@repo/renderer/framing";
import { buildHouseScene, type HouseScene } from "@repo/renderer/house-scene";
import { useMemo, useRef } from "react";
import { MathUtils } from "three";

import {
  ContextLossWatcher,
  type ContextLossHandlers,
} from "@/components/scene/context-loss-watcher";

import { useHouse, type ReadyHouse } from "./house-context";
import { HouseModel } from "./house-model";
import { labelPointsOf } from "./label-point";
import { BACKGROUND, floorColorsOf } from "./palette";
import { RoomLabelLayer, RoomLabelTracker } from "./room-labels";
import { SceneLights } from "./scene-lights";
import { useSceneMaterials } from "./scene-materials";

/**
 * A casa na visão 3D inicial, desenhada sob demanda (FR-150). `flat` desliga o tone mapping, para as cores saírem como
 * na paleta, e o teto de 2 pixels por ponto limita o custo em telas densas (FR-151). Movimentos de câmera e ocultação
 * de paredes chegam na etapa 003.7.
 */
export function HouseCanvas(contextLoss: ContextLossHandlers) {
  const house = useHouse();
  const { scene, labels, floorColors, key } = useMemo(
    () => drawingOf(house),
    [house],
  );
  const materials = useSceneMaterials();
  const labelLayer = useRef<HTMLDivElement>(null);

  return (
    <>
      <Canvas frameloop="demand" dpr={[1, 2]} flat shadows="percentage">
        <color attach="background" args={[BACKGROUND]} />
        <SceneLights scene={scene} />
        <HouseModel
          key={key}
          scene={scene}
          floorColors={floorColors}
          materials={materials}
        />
        <RoomLabelTracker labels={labels} layer={labelLayer} />
        <OverviewCamera bounds={scene.bounds} />
        <ContextLossWatcher {...contextLoss} />
      </Canvas>
      <RoomLabelLayer ref={labelLayer} labels={labels} />
    </>
  );
}

/**
 * Tudo o que a cena mostra de uma casa. Uma falha na geração sobe para o `SceneErrorBoundary`: nunca aparece só parte
 * da casa (EC-26). A chave nova faz o R3F descartar as geometrias da casa anterior (R-10).
 */
function drawingOf({ project, analysis }: ReadyHouse) {
  const result = buildHouseScene(project, analysis);
  if (!result.ok) throw new Error(result.reason);
  return {
    scene: result.scene,
    labels: labelPointsOf(project, analysis, result.scene),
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
