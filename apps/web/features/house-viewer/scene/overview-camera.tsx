"use client";

import { OrbitControls, PerspectiveCamera } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { frameOverview } from "@repo/renderer/framing";
import type { HouseScene } from "@repo/renderer/house-scene";
import {
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type Ref,
} from "react";
import type { PerspectiveCamera as OverviewCameraImpl } from "three";

import type { CommandCamera } from "./camera-commands";

/**
 * Visão 3D: a casa inteira, de entre a direita e a frente da planta (FR-100, FR-111, R-06). Gira em torno do centro da
 * casa e se aproxima dentro dos limites, sem inércia e sem deslocar. Redimensionar mantém a direção e a aproximação
 * (FR-101). Para começar outra casa do início, use uma `key` por casa.
 */
export function OverviewCamera({
  bounds,
  onStart,
  ref,
}: {
  bounds: HouseScene["bounds"];
  /** A câmera acaba de ir ao início do modo, ao abrir ou ao restaurar. Deve ter identidade estável. */
  onStart: () => void;
  ref: Ref<CommandCamera>;
}) {
  const size = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);
  const framing = useMemo(() => frameOverview(bounds, size), [bounds, size]);
  // Em estado, e não em ref: os controles precisam nascer com esta câmera, e não com a do modo anterior.
  const [camera, setCamera] = useState<OverviewCameraImpl | null>(null);
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  /** Distância do enquadramento já aplicado, para manter a aproximação ao redimensionar. */
  const framedDistance = useRef<number | null>(null);

  useLayoutEffect(() => {
    const orbit = controls.current;
    if (!orbit) return;
    const view = orbit.object;
    const seen = view.position.clone().sub(orbit.target);
    const previous = framedDistance.current;

    orbit.target.set(...framing.target);
    view.position.set(...framing.position);
    // Só aqui o início do modo está completo: salvo antes, restaurar miraria a origem (FR-115, T083 da SPEC-001).
    orbit.saveState();
    const distance = orbit.target.distanceTo(view.position);
    framedDistance.current = distance;

    if (previous !== null)
      view.position
        .copy(orbit.target)
        .addScaledVector(seen, distance / previous);
    else onStart();
    orbit.update();
    invalidate();
  }, [camera, framing, invalidate, onStart]);

  useImperativeHandle(
    ref,
    (): CommandCamera => (command) => {
      const orbit = controls.current;
      if (!orbit) return;
      switch (command.type) {
        case "turn":
          orbit.setAzimuthalAngle(orbit.getAzimuthalAngle() - command.left);
          orbit.setPolarAngle(orbit.getPolarAngle() - command.up);
          break;
        case "zoom":
          orbit.dollyOut(command.factor);
          orbit.update();
          break;
        case "restore":
          orbit.reset();
          onStart();
          break;
      }
    },
    [onStart],
  );

  return (
    <>
      <PerspectiveCamera
        ref={setCamera}
        makeDefault
        fov={framing.fovDegrees}
        near={framing.near}
        far={framing.far}
      />
      {camera && (
        <OrbitControls
          ref={controls}
          camera={camera}
          enableDamping={false}
          enablePan={false}
          minDistance={framing.minDistance}
          maxDistance={framing.maxDistance}
          minPolarAngle={framing.minPolarAngle}
          maxPolarAngle={framing.maxPolarAngle}
        />
      )}
    </>
  );
}
