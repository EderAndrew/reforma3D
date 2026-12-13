"use client";

import { useFrame, useThree } from "@react-three/fiber";
import type { HouseScene } from "@repo/renderer/house-scene";
import { hiddenWalls } from "@repo/renderer/wall-hiding";
import {
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  type ReactNode,
  type Ref,
} from "react";
import type { Group } from "three";

/** Esquece as paredes ocultas até aqui, para o próximo quadro decidir só pela câmera, como ao abrir (FR-116). */
export type RestartHiding = () => void;

const NONE: ReadonlySet<string> = new Set();

/** Quando um objeto aparece, pelas paredes ocultas. */
type Rule = (hidden: ReadonlySet<string>) => boolean;

/** Parte da casa que aparece ou some com a ocultação. Precisa estar dentro de `WallHiding`. */
export function ShownWhen({
  rule,
  children,
}: {
  rule: Rule;
  children: ReactNode;
}) {
  return <group userData={{ rule }}>{children}</group>;
}

/**
 * Oculta as paredes da frente, acompanhando a câmera (FR-120, R-06). A cada quadro desenhado, só muda a visibilidade
 * dos objetos: não passa pelo estado da interface nem refaz geometria (FR-131, FR-134). O que fica invisível também não
 * faz sombra, e por isso uma mudança pede o mapa de sombras de novo.
 */
export function WallHiding({
  walls,
  isOn,
  ref,
  children,
}: {
  walls: HouseScene["walls"];
  isOn: boolean;
  ref: Ref<RestartHiding>;
  children: ReactNode;
}) {
  const model = useRef<Group>(null);
  const previous = useRef<ReadonlySet<string> | null>(null);
  const applied = useRef<ReadonlySet<string> | null>(null);
  const invalidate = useThree((state) => state.invalidate);

  useImperativeHandle(
    ref,
    (): RestartHiding => () => {
      previous.current = null;
      invalidate();
    },
    [invalidate],
  );

  // Ligar e desligar não muda nenhum objeto por si: é o próximo quadro que aplica.
  useLayoutEffect(() => {
    previous.current = null;
    invalidate();
  }, [isOn, invalidate]);

  useFrame(({ camera, gl }) => {
    const { x, y, z } = camera.position;
    const next = isOn ? hiddenWalls(walls, [x, y, z], previous.current) : NONE;
    previous.current = next;
    if (next === applied.current) return;
    applied.current = next;
    model.current?.traverse((object) => {
      const { rule } = object.userData as { rule?: Rule };
      if (rule) object.visible = rule(next);
    });
    gl.shadowMap.needsUpdate = true;
  });

  return <group ref={model}>{children}</group>;
}
