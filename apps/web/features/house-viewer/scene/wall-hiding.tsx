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
  type RefObject,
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
 *
 * O conjunto de paredes ocultas é de quem chama (`hiddenRef`), e não do modelo: uma alteração troca o modelo inteiro e o
 * conjunto continua, para a ocultação não piscar (FR-081, R-06). Quem chama também o esquece ao ligar e desligar.
 */
export function WallHiding({
  walls,
  isOn,
  hiddenRef,
  ref,
  children,
}: {
  walls: HouseScene["walls"];
  isOn: boolean;
  /** As paredes ocultas até o último quadro, ou `null` para decidir só pela câmera. */
  hiddenRef: RefObject<ReadonlySet<string> | null>;
  ref: Ref<RestartHiding>;
  children: ReactNode;
}) {
  const model = useRef<Group>(null);
  const applied = useRef<ReadonlySet<string> | null>(null);
  const invalidate = useThree((state) => state.invalidate);

  useImperativeHandle(
    ref,
    (): RestartHiding => () => {
      hiddenRef.current = null;
      invalidate();
    },
    [hiddenRef, invalidate],
  );

  // Ligar e desligar não muda nenhum objeto por si: é o próximo quadro que aplica.
  useLayoutEffect(() => {
    invalidate();
  }, [isOn, invalidate]);

  useFrame(({ camera, gl }) => {
    const { x, y, z } = camera.position;
    const next = isOn ? hiddenWalls(walls, [x, y, z], hiddenRef.current) : NONE;
    hiddenRef.current = next;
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
