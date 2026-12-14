"use client";

import { PerspectiveCamera } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import type { SceneOrigin } from "@repo/renderer/coordinates";
import type { HouseScene } from "@repo/renderer/house-scene";
import type { Polygon } from "@repo/geometry/shapes";
import type { Viewpoint } from "@repo/renderer/viewpoint";
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type Ref,
} from "react";
import { MathUtils, type PerspectiveCamera as InteriorCameraImpl } from "three";

import type { CommandCamera } from "./camera-commands";
import { interiorPosition } from "./camera-keeping";
import { lookToward, turnLook, verticalFovOf, type Look } from "./look";

/** O ponto fica a 30 cm ou mais das paredes: nada que se veja dele está mais perto do que isto. */
const NEAR_M = 0.05;

/**
 * Visão interna: parada no ponto de observação, só o olhar muda (FR-114, FR-118). Arrastar leva junto o que está sob o
 * ponteiro, como nas outras visões. Para começar outro ambiente do olhar inicial, use uma `key` por ambiente. Quando só a
 * casa muda, a câmera fica onde está, a menos que o ponto deixe de ter 300 mm de folga até as paredes (EC-72).
 */
export function InteriorCamera({
  viewpoint: { position, direction },
  room,
  origin,
  bounds: { min, max },
  ref,
}: {
  viewpoint: Extract<Viewpoint, { available: true }>;
  /** O ambiente da visão, com o polígono de agora. */
  room: { readonly polygon: Polygon };
  origin: SceneOrigin;
  bounds: HouseScene["bounds"];
  ref: Ref<CommandCamera>;
}) {
  // Onde a câmera está. Só muda quando a casa tira a folga do ponto, ou ao restaurar.
  const [placed, setPlaced] = useState(position);
  const kept = interiorPosition(placed, position, room, origin);
  if (kept !== placed) setPlaced(kept);
  const { width, height } = useThree((state) => state.size);
  const get = useThree((state) => state.get);
  const invalidate = useThree((state) => state.invalidate);
  const camera = useRef<InteriorCameraImpl>(null);
  const look = useRef(lookToward(direction));
  const fov = verticalFovOf(width, height);

  const lookAlong = useCallback(
    (next: Look) => {
      look.current = next;
      camera.current?.rotation.set(next.pitch, next.yaw, 0, "YXZ");
      invalidate();
    },
    [invalidate],
  );

  useLayoutEffect(() => {
    lookAlong(look.current);
  }, [lookAlong]);

  // Restaurar volta ao ponto de observação e ao olhar iniciais da casa de agora (FR-115).
  useImperativeHandle(
    ref,
    (): CommandCamera => (command) => {
      if (command.type === "turn")
        lookAlong(turnLook(look.current, command.left, command.up));
      else if (command.type === "restore") {
        setPlaced(position);
        lookAlong(lookToward(direction));
      }
    },
    [direction, lookAlong, position],
  );

  useEffect(() => {
    const canvas = get().gl.domElement;
    let last: { id: number; x: number; y: number } | null = null;
    const start = (event: PointerEvent) => {
      if (!event.isPrimary || event.button !== 0) return;
      last = { id: event.pointerId, x: event.clientX, y: event.clientY };
      canvas.setPointerCapture(event.pointerId);
    };
    const move = (event: PointerEvent) => {
      if (last?.id !== event.pointerId || !camera.current) return;
      // Lidos a cada movimento: a tela pode mudar de tamanho durante o arraste (EC-34).
      const perPixel =
        MathUtils.degToRad(camera.current.fov) / canvas.clientHeight;
      lookAlong(
        turnLook(
          look.current,
          (event.clientX - last.x) * perPixel,
          (event.clientY - last.y) * perPixel,
        ),
      );
      last = { id: last.id, x: event.clientX, y: event.clientY };
    };
    const end = (event: PointerEvent) => {
      if (last?.id === event.pointerId) last = null;
    };

    // Sem isto, o navegador interrompe o arraste por toque para rolar a página.
    const { touchAction } = canvas.style;
    canvas.style.touchAction = "none";
    canvas.addEventListener("pointerdown", start);
    canvas.addEventListener("pointermove", move);
    // Vem também depois de soltar e de um cancelamento do navegador.
    canvas.addEventListener("lostpointercapture", end);
    return () => {
      canvas.style.touchAction = touchAction;
      canvas.removeEventListener("pointerdown", start);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("lostpointercapture", end);
    };
  }, [get, lookAlong]);

  return (
    <PerspectiveCamera
      ref={camera}
      makeDefault
      position={[...placed]}
      fov={MathUtils.radToDeg(fov)}
      near={NEAR_M}
      far={Math.hypot(max[0] - min[0], max[1] + position[1], max[2] - min[2])}
    />
  );
}
