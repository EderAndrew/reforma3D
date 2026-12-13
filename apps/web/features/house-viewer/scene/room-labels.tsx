"use client";

import { useFrame } from "@react-three/fiber";
import type { RefObject } from "react";
import { Vector3 } from "three";

import type { RoomLabel } from "./label-point";

/**
 * Nomes dos ambientes sobre os pisos (FR-043, P-10), numa camada por cima do canvas. São texto do React, nunca HTML
 * montado com dados do projeto (SEC-005), e ficam ocultos de leitores de tela, porque a lista de ambientes já os traz.
 * `hidden` é para a visão interna, onde o piso quase não aparece e o ambiente é informado fora da cena.
 *
 * Não usa o `Html` do Drei: ele cria uma raiz React por nome e, no React 19.3, deixava o primeiro vazio.
 */
export function RoomLabelLayer({
  labels,
  hidden,
  ref,
}: {
  labels: readonly RoomLabel[];
  hidden: boolean;
  ref: RefObject<HTMLDivElement | null>;
}) {
  return (
    <div
      ref={ref}
      hidden={hidden}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {labels.map(({ roomId, name }) => (
        <span
          key={roomId}
          // Invisível até o primeiro quadro, quando ganha a posição.
          className="invisible absolute top-0 left-0 max-w-32 truncate rounded-sm bg-card/85 px-1.5 py-0.5 text-[0.8125rem] leading-tight font-medium text-foreground"
        >
          {name}
        </span>
      ))}
    </div>
  );
}

const projected = new Vector3();

/**
 * Vai dentro do `<Canvas>`. A cada quadro desenhado, leva cada nome ao seu ponto na tela, sem passar pelo estado da
 * interface (FR-131).
 */
export function RoomLabelTracker({
  labels,
  layer,
}: {
  labels: readonly RoomLabel[];
  layer: RefObject<HTMLDivElement | null>;
}) {
  useFrame(({ camera, size }) => {
    camera.updateMatrixWorld();
    labels.forEach(({ position }, index) => {
      const label = layer.current?.children[index];
      if (!(label instanceof HTMLElement)) return;
      const { x, y, z } = projected.set(...position).project(camera);
      const left = ((x + 1) / 2) * size.width;
      const top = ((1 - y) / 2) * size.height;
      label.style.transform = `translate(${String(left)}px, ${String(top)}px) translate(-50%, -50%)`;
      // Fora do alcance da câmera, inclusive atrás dela, o ponto não tem lugar na tela.
      label.style.visibility = Math.abs(z) <= 1 ? "visible" : "hidden";
    });
  });
  return null;
}
