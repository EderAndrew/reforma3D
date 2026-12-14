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
import { Vector3, type PerspectiveCamera as OverviewCameraImpl } from "three";

import type { CommandCamera } from "./camera-commands";
import { overviewLimits } from "./camera-keeping";

/**
 * Visão 3D: a casa inteira, de entre a direita e a frente da planta (FR-100, FR-111, R-06). Gira em torno do centro da
 * casa e se aproxima dentro dos limites, sem inércia e sem deslocar. Redimensionar mantém a direção e a aproximação
 * (FR-101). Para começar outra casa do início, use uma `key` por casa. Quando só a casa muda, a câmera fica onde está:
 * mudam o alcance, os limites e o início para onde "Restaurar" volta (FR-081, FR-082).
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
  // Só as medidas: rolar a página troca o objeto `size` inteiro, e não pede outro desenho.
  const width = useThree((state) => state.size.width);
  const height = useThree((state) => state.size.height);
  const invalidate = useThree((state) => state.invalidate);
  const framing = useMemo(
    () => frameOverview(bounds, { width, height }),
    [bounds, width, height],
  );
  // Em estado, e não em ref: os controles precisam nascer com esta câmera, e não com a do modo anterior.
  const [camera, setCamera] = useState<OverviewCameraImpl | null>(null);
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  /** A tela e a distância do enquadramento já aplicado, para manter a aproximação ao redimensionar. */
  const applied = useRef<{
    width: number;
    height: number;
    distance: number;
  } | null>(null);

  useLayoutEffect(() => {
    const orbit = controls.current;
    if (!orbit) return;
    const view = orbit.object as OverviewCameraImpl;
    const previous = applied.current;
    const distance = new Vector3(...framing.position).distanceTo(
      new Vector3(...framing.target),
    );
    applied.current = { width, height, distance };

    if (previous === null) {
      orbit.target.set(...framing.target);
      view.position.set(...framing.position);
      onStart();
    } else if (previous.width !== width || previous.height !== height) {
      const seen = view.position.clone().sub(orbit.target);
      view.position
        .copy(orbit.target)
        .addScaledVector(seen, distance / previous.distance);
    }
    // Se só a casa mudou, a câmera não se move (FR-081).
    const { near, far, ...limits } = overviewLimits(framing, {
      target: orbit.target.toArray(),
      distance: orbit.target.distanceTo(view.position),
    });
    Object.assign(orbit, limits);
    Object.assign(view, { near, far });
    view.updateProjectionMatrix();
    orbit.update();
    invalidate();
  }, [camera, framing, width, height, invalidate, onStart]);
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
        case "restore": {
          // O início é calculado com a casa de agora, e não com a de quando o modo começou (FR-081, FR-115).
          const { near, far, minDistance, maxDistance } = framing;
          const view = orbit.object as OverviewCameraImpl;
          Object.assign(orbit, { minDistance, maxDistance });
          Object.assign(view, { near, far });
          orbit.target0.set(...framing.target);
          orbit.position0.set(...framing.position);
          orbit.reset();
          onStart();
          break;
        }
      }
    },
    [framing, onStart],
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
