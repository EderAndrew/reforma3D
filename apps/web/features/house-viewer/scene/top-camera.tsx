"use client";

import { OrbitControls, OrthographicCamera } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { frameTop } from "@repo/renderer/framing";
import type { HouseScene } from "@repo/renderer/house-scene";
import {
  useCallback,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type Ref,
} from "react";
import {
  MOUSE,
  MathUtils,
  TOUCH,
  type OrthographicCamera as TopCameraImpl,
} from "three";

import type { CommandCamera } from "./camera-commands";
import { topLimits } from "./camera-keeping";

/** O Y da planta é −Z na cena, e fica para cima na tela. */
const UP = [0, 0, -1] as const;
/** Arrastar move a planta. Sem rotação (P-06). */
const MOUSE_BUTTONS = {
  LEFT: MOUSE.PAN,
  MIDDLE: MOUSE.DOLLY,
  RIGHT: MOUSE.PAN,
};
const TOUCHES = { ONE: TOUCH.PAN, TWO: TOUCH.DOLLY_PAN };

/**
 * Vista superior: a planta sem perspectiva, como no projeto (FR-112). Move e aproxima de 1 a 10 vezes, com o centro da
 * tela sempre sobre a casa (R-06). Redimensionar mantém o centro e a aproximação (FR-101). Para começar outra casa do
 * início, use uma `key` por casa. Quando só a casa muda, a câmera fica onde está: mudam os limites e o início para onde
 * "Restaurar" volta (FR-081, FR-082).
 */
export function TopCamera({
  bounds,
  ref,
}: {
  bounds: HouseScene["bounds"];
  ref: Ref<CommandCamera>;
}) {
  // Só as medidas: rolar a página troca o objeto `size` inteiro, e não pede outro desenho.
  const width = useThree((state) => state.size.width);
  const height = useThree((state) => state.size.height);
  const invalidate = useThree((state) => state.invalidate);
  const framing = useMemo(
    () => frameTop(bounds, { width, height }),
    [bounds, width, height],
  );
  // Em estado, e não em ref: os controles precisam nascer com esta câmera, e não com a do modo anterior.
  const [camera, setCamera] = useState<TopCameraImpl | null>(null);
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  /** A tela e a aproximação do enquadramento já aplicado, para manter a da pessoa ao redimensionar. */
  const applied = useRef<{
    width: number;
    height: number;
    zoom: number;
  } | null>(null);

  useLayoutEffect(() => {
    const orbit = controls.current;
    if (!orbit) return;
    const view = orbit.object as TopCameraImpl;
    const previous = applied.current;
    applied.current = {
      width,
      height,
      zoom: framing.zoom,
    };

    if (previous === null) {
      const [x, y, z] = framing.position;
      view.position.set(x, y, z);
      orbit.target.set(x, 0, z);
      view.zoom = framing.zoom;
    } else if (previous.width !== width || previous.height !== height) {
      view.zoom *= framing.zoom / previous.zoom;
    }
    // Se só a casa mudou, a câmera não se move (FR-081).
    const { near, far, ...limits } = topLimits(framing, {
      zoom: view.zoom,
      height: view.position.y,
    });
    Object.assign(orbit, limits);
    Object.assign(view, { near, far });
    view.updateProjectionMatrix();
    invalidate();
  }, [camera, framing, width, height, invalidate]);

  const keepOverHouse = useCallback(() => {
    if (!controls.current) return;
    const { target, object } = controls.current;
    const { min, max } = bounds;
    target.x = MathUtils.clamp(target.x, min[0], max[0]);
    target.z = MathUtils.clamp(target.z, min[2], max[2]);
    object.position.x = target.x;
    object.position.z = target.z;
  }, [bounds]);

  useImperativeHandle(
    ref,
    (): CommandCamera => (command) => {
      const orbit = controls.current;
      if (!orbit) return;
      const view = orbit.object as TopCameraImpl;
      switch (command.type) {
        case "move":
          orbit.target.x +=
            (command.right * (view.right - view.left)) / view.zoom;
          orbit.target.z -= (command.up * (view.top - view.bottom)) / view.zoom;
          keepOverHouse();
          break;
        case "zoom":
          orbit.dollyOut(command.factor);
          break;
        case "restore": {
          // O início é calculado com a casa de agora, e não com a de quando o modo começou (FR-081, FR-115).
          const [x, y, z] = framing.position;
          const { near, far, zoom, maxZoom } = framing;
          Object.assign(orbit, { minZoom: zoom, maxZoom });
          Object.assign(view, { near, far });
          orbit.target0.set(x, 0, z);
          orbit.position0.set(x, y, z);
          orbit.zoom0 = zoom;
          orbit.reset();
          return;
        }
        case "turn":
          return;
      }
      orbit.update();
    },
    [framing, keepOverHouse],
  );

  return (
    <>
      <OrthographicCamera
        ref={setCamera}
        makeDefault
        up={UP}
        near={framing.near}
        far={framing.far}
      />
      {camera && (
        <OrbitControls
          ref={controls}
          camera={camera}
          enableDamping={false}
          enableRotate={false}
          mouseButtons={MOUSE_BUTTONS}
          touches={TOUCHES}
          minZoom={framing.zoom}
          maxZoom={framing.maxZoom}
          onChange={keepOverHouse}
        />
      )}
    </>
  );
}
