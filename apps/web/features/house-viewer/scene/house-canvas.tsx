"use client";

import { Canvas } from "@react-three/fiber";
import { EMPTY_APPEARANCE } from "@repo/editor/appearance";
import type { FurnitureObject } from "@repo/furniture/object";
import { buildHouseScene, type HouseScene } from "@repo/renderer/house-scene";
import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { MathUtils } from "three";

import {
  ContextLossWatcher,
  type ContextLossHandlers,
} from "@/components/scene/context-loss-watcher";

import { StatusMessage } from "../project-status";
import type { Viewpoints } from "../view-state";

import {
  useShownHouse,
  type EditedScene,
  type ReadyHouse,
} from "./house-context";
import { FindingHighlight } from "./finding-highlight";
import { ElementPointerLayer } from "./element-highlight";
import { ObjectDragLayer } from "./object-drag-layer";
import { FurnitureLayer } from "./furniture-layer";
import { HouseModel } from "./house-model";
import { InteriorCamera } from "./interior-camera";
import { labelPointsOf } from "./label-point";
import { openingMarksOf } from "./opening-marks";
import { OverviewCamera } from "./overview-camera";
import { paintOf } from "./paint";
import { BACKGROUND, floorColorsOf } from "./palette";
import { RoomLabelLayer, RoomLabelTracker } from "./room-labels";
import { SceneLights } from "./scene-lights";
import { useSceneMaterials } from "./scene-materials";
import { TopCamera } from "./top-camera";
import type { RestartHiding } from "./wall-hiding";

/**
 * A geração acontece uma vez por casa, antes de existir um canvas (FR-134). Com edição, a cena vem pronta e só o que
 * a alteração mudou é refeito: a casa aberta e a cena têm chaves à parte (FR-081, FR-084).
 */
export function HouseCanvas(contextLoss: ContextLossHandlers) {
  const { house, viewpoints, edited } = useShownHouse();
  const generated = useGeneratedScene(house, edited);
  const scene = edited?.scene ?? generated;
  // Só as chaves, e não o `edited` inteiro: uma alteração de objeto ou de cor troca `edited` e não pode refazer o que a cena
  // deriva da casa (rótulos e marcas), nem soltar geometrias que ficariam presas na GPU (SC-013, NFR-006).
  const openedKey = edited?.openedKey;
  const sceneKey = edited?.sceneKey;
  const hasEdits = edited !== undefined;
  const drawing = useMemo(
    () =>
      scene
        ? drawingOf(
            house,
            viewpoints,
            scene,
            hasEdits
              ? { openedKey: openedKey ?? 0, sceneKey: sceneKey ?? 0 }
              : undefined,
          )
        : null,
    [house, viewpoints, scene, hasEdits, openedKey, sceneKey],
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
 * A cena da própria casa, quando ninguém a trouxe pronta: uma por casa, e com edição uma por casa aberta. Passa do
 * limite de triângulos, o que não se resolve tentando de novo (SEC-002), e vira `null`. Outra falha na geração sobe
 * para o `SceneErrorBoundary`: nunca aparece só parte da casa (EC-26).
 */
function useGeneratedScene(
  house: ReadyHouse,
  edited: EditedScene | undefined,
): HouseScene | null {
  const owner: unknown = edited ? edited.openedKey : house;
  const [made, setMade] = useState<{
    owner: unknown;
    scene: HouseScene | null;
  } | null>(null);
  if (edited?.scene) return null;
  if (made !== null && made.owner === owner) return made.scene;
  const result = buildHouseScene(house.project, house.analysis);
  if (!result.ok && result.reason !== "too-complex")
    throw new Error(result.reason);
  const scene = result.ok ? result.scene : null;
  setMade({ owner, scene });
  return scene;
}

/**
 * A casa no modo escolhido, desenhada sob demanda (FR-150). `flat` desliga o tone mapping, para as cores saírem como na
 * paleta, e o teto de 2 pixels por ponto limita o custo em telas densas (FR-151). Cada modo tem a sua câmera, que nasce
 * no início dele: a troca é imediata e não refaz a geometria (FR-117, FR-134).
 */
function DrawnHouse({
  drawing: { scene, labels, openingMarks, defaultFloors, key, openedKey },
  contextLoss,
}: {
  drawing: Drawing;
  contextLoss: ContextLossHandlers;
}) {
  const { house, viewpoints, view, camera, picking, edited, onSceneChange } =
    useShownHouse();
  const appearance = edited?.appearance ?? EMPTY_APPEARANCE;
  const preview = edited?.preview ?? null;
  const objects = edited?.objects ?? NO_OBJECTS;
  const { floorColors, wallPaint } = useMemo(
    () => paintOf(defaultFloors, appearance, preview),
    [defaultFloors, appearance, preview],
  );
  const viewpoint = view.roomId ? viewpoints.get(view.roomId) : undefined;
  const analysed = house.analysis.rooms.find(({ id }) => id === view.roomId);
  const room = { polygon: analysed?.available ? analysed.polygon : [] };
  const materials = useSceneMaterials();
  const labelLayer = useRef<HTMLDivElement>(null);
  const hiding = useRef<RestartHiding>(null);
  const hidesWalls = view.mode === "overview" && view.hideWalls;
  /** As paredes ocultas: sobrevivem à troca do modelo e recomeçam com a casa aberta ou com a ocultação. */
  const hiddenRef = useRef<ReadonlySet<string> | null>(null);
  useLayoutEffect(() => {
    hiddenRef.current = null;
  }, [openedKey, hidesWalls]);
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
        <SceneLights scene={scene} objects={objects} shadows={view.shadows} />
        {/* Outra cena, outro modelo. As duas chaves têm prefixo: repetidas entre irmãos, a casa anterior ficaria na cena. */}
        <Fragment key={`model-${key}`}>
          <HouseModel
            scene={scene}
            openingMarks={openingMarks}
            showOpeningMarks={view.mode === "top"}
            hidesWalls={hidesWalls}
            hiding={hiding}
            hiddenRef={hiddenRef}
            floorColors={floorColors}
            wallPaint={wallPaint}
            materials={materials}
          />
          <RoomLabelTracker labels={labels} layer={labelLayer} />
        </Fragment>
        {/* Fora do modelo: uma alteração de objeto troca só esta camada, e nunca a casa (SC-013). */}
        <FurnitureLayer
          objects={objects}
          origin={scene.origin}
          materials={materials}
        />
        {picking && (
          <ElementPointerLayer
            scene={scene}
            objects={objects}
            selection={picking.selection}
            hiddenRef={hiddenRef}
            onSelect={picking.onSelect}
            onHiddenChange={picking.onHiddenChange}
            guide={picking.guide}
            canDrag={
              view.mode !== "interior" && picking.selection?.kind === "object"
            }
          />
        )}
        {/* O traço do resultado aberto da conferência, antes do contorno da seleção (SPEC-006, FR-151). */}
        <FindingHighlight
          scene={scene}
          objects={objects}
          hiddenRef={hiddenRef}
        />
        {/* Só o objeto já selecionado, nas vistas superior e 3D: na visão interna o movimento é pelo painel (FR-081). */}
        {picking && view.mode !== "interior" && (
          <ObjectDragLayer
            objects={objects}
            selectedId={
              picking.selection?.kind === "object"
                ? picking.selection.objectId
                : null
            }
            origin={scene.origin}
            onDrop={picking.onMoveObject}
            onDragChange={picking.onDragChange}
          />
        )}
        {/* A câmera é da casa aberta, e por isso uma alteração não a recria (FR-081). */}
        <Fragment key={`camera-${openedKey}`}>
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
              room={room}
              origin={scene.origin}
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

const NO_OBJECTS: readonly FurnitureObject[] = [];

type Drawing = NonNullable<ReturnType<typeof drawingOf>>;

/**
 * Tudo o que a cena mostra de uma casa. A chave do modelo faz o R3F descartar as geometrias da cena anterior (R-10): sem
 * edição, é nova a cada casa. Com edição, vem da casa aberta e da cena, e a da casa aberta também é a das câmeras.
 */
function drawingOf(
  { project }: ReadyHouse,
  viewpoints: Viewpoints,
  scene: HouseScene,
  edited: Pick<EditedScene, "openedKey" | "sceneKey"> | undefined,
) {
  const key = edited
    ? `${String(edited.openedKey)}:${String(edited.sceneKey)}`
    : MathUtils.generateUUID();
  return {
    scene,
    labels: labelPointsOf(project, viewpoints, scene),
    openingMarks: openingMarksOf(scene),
    defaultFloors: floorColorsOf(project),
    key,
    openedKey: edited ? String(edited.openedKey) : key,
  };
}
