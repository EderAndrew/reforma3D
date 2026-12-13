"use client";

import { Canvas } from "@react-three/fiber";
import type { Analysis } from "@repo/geometry/analysis";
import { sceneOriginOf, toScene } from "@repo/renderer/coordinates";
import { useMemo } from "react";

import {
  ContextLossWatcher,
  type ContextLossHandlers,
} from "@/components/scene/context-loss-watcher";

/** Paleta da R-07 (SPEC-003). */
const SCENE = {
  background: "#f2f4f1",
  floor: "#cfdcd5",
  cameraPosition: [7, 8.4, 9.8] as const,
};

/**
 * Cena mínima provisória da etapa 003.2: só o piso, com luz e câmera fixas. Prova a transformação do
 * `@repo/renderer` no navegador. Paredes, câmeras e controles chegam nas etapas seguintes.
 */
export function HouseCanvas({
  analysis,
  ...contextLoss
}: ContextLossHandlers & { analysis: Analysis }) {
  const floor = useMemo(() => provisionalFloor(analysis), [analysis]);

  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 2]}
      flat
      camera={{ position: SCENE.cameraPosition, fov: 35, near: 0.1, far: 100 }}
    >
      <color attach="background" args={[SCENE.background]} />
      <ambientLight intensity={1.2} />
      <directionalLight position={[5, 8, 4]} intensity={2.4} />
      <mesh>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[floor.positions, 3]}
          />
          <bufferAttribute
            attach="attributes-normal"
            args={[floor.normals, 3]}
          />
        </bufferGeometry>
        <meshStandardMaterial color={SCENE.floor} roughness={1} />
      </mesh>
      <ContextLossWatcher {...contextLoss} />
    </Canvas>
  );
}

/**
 * Liga o primeiro vértice aos demais, o que só vale para ambiente convexo, como o retângulo da Fixture A.
 * Será trocado pelo piso gerado no `@repo/renderer` ao desenhar a casa inteira, na etapa 003.5 (T050).
 */
function provisionalFloor({ bounds, rooms }: Analysis) {
  const origin = sceneOriginOf(bounds);
  const points = rooms.flatMap((room) => {
    if (!room.available) return [];
    const [first, ...others] = room.polygon.map(({ x, y }) =>
      toScene({ x, y, z: 0 }, origin),
    );
    return others.flatMap((point, index) => {
      const next = others[index + 1];
      return first && next ? [first, point, next] : [];
    });
  });
  return {
    positions: new Float32Array(points.flat()),
    normals: new Float32Array(points.flatMap(() => [0, 1, 0])),
  };
}
