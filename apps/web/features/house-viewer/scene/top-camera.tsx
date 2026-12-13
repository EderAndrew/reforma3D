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
 * início, use uma `key` por casa.
 */
export function TopCamera({
  bounds,
  ref,
}: {
  bounds: HouseScene["bounds"];
  ref: Ref<CommandCamera>;
}) {
  const size = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);
  const framing = useMemo(() => frameTop(bounds, size), [bounds, size]);
  // Em estado, e não em ref: os controles precisam nascer com esta câmera, e não com a do modo anterior.
  const [camera, setCamera] = useState<TopCameraImpl | null>(null);
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  /** Aproximação do enquadramento já aplicado, para manter a da pessoa ao redimensionar. */
  const framedZoom = useRef<number | null>(null);

  useLayoutEffect(() => {
    const orbit = controls.current;
    if (!orbit) return;
    const view = orbit.object as TopCameraImpl;
    const [x, y, z] = framing.position;
    const seen = {
      x: orbit.target.x,
      z: orbit.target.z,
      zoom: view.zoom,
      framed: framedZoom.current,
    };

    view.position.set(x, y, z);
    orbit.target.set(x, 0, z);
    view.zoom = framing.zoom;
    // Só aqui o início do modo está completo: é para ele que se restaura (FR-115).
    orbit.saveState();
    framedZoom.current = framing.zoom;

    if (seen.framed !== null) {
      view.position.set(seen.x, y, seen.z);
      orbit.target.set(seen.x, 0, seen.z);
      view.zoom = (framing.zoom * seen.zoom) / seen.framed;
    }
    view.updateProjectionMatrix();
    invalidate();
  }, [camera, framing, invalidate]);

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
        case "restore":
          orbit.reset();
          return;
        case "turn":
          return;
      }
      orbit.update();
    },
    [keepOverHouse],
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
