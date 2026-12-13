"use client";

import { OrbitControls, OrthographicCamera } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { frameTop } from "@repo/renderer/framing";
import type { HouseScene } from "@repo/renderer/house-scene";
import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
} from "react";
import {
  MOUSE,
  MathUtils,
  TOUCH,
  type OrthographicCamera as TopCameraImpl,
} from "three";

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
 * tela sempre sobre a casa (R-06). Redimensionar mantém o centro e a aproximação (FR-101).
 */
export function TopCamera({ bounds }: { bounds: HouseScene["bounds"] }) {
  const size = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);
  const framing = useMemo(() => frameTop(bounds, size), [bounds, size]);
  // Em estado, e não em ref: os controles precisam nascer com esta câmera, e não com a do modo anterior.
  const [camera, setCamera] = useState<TopCameraImpl | null>(null);
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const applied = useRef<{ bounds: typeof bounds; zoom: number } | null>(null);

  useLayoutEffect(() => {
    const orbit = controls.current;
    if (!orbit) return;
    const view = orbit.object as TopCameraImpl;
    const [x, y, z] = framing.position;
    const isSameHouse = applied.current?.bounds === bounds;
    const zoomIn = isSameHouse
      ? view.zoom / (applied.current?.zoom ?? view.zoom)
      : 1;
    if (!isSameHouse) {
      view.position.set(x, y, z);
      orbit.target.set(x, 0, z);
    }
    view.zoom = framing.zoom * zoomIn;
    view.updateProjectionMatrix();
    applied.current = { bounds, zoom: framing.zoom };
    invalidate();
  }, [camera, bounds, framing, invalidate]);

  const keepOverHouse = () => {
    if (!controls.current) return;
    const { target, object } = controls.current;
    const { min, max } = bounds;
    target.x = MathUtils.clamp(target.x, min[0], max[0]);
    target.z = MathUtils.clamp(target.z, min[2], max[2]);
    object.position.x = target.x;
    object.position.z = target.z;
  };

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
