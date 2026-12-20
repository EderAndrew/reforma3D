"use client";

import { useThree } from "@react-three/fiber";
import type { FurnitureObject } from "@repo/furniture/object";
import type { HouseScene } from "@repo/renderer/house-scene";
import { useLayoutEffect } from "react";

/**
 * Luz parada em relação à casa (FR-090, R-07). A principal, com sombra, vem do alto, da frente e da esquerda da planta.
 * As faces voltadas para a frente ficam mais claras que o piso, e as voltadas para os lados, mais escuras: é o que
 * separa face de piso, que têm cores próximas (FR-082).
 *
 * Numa superfície virada para cima, as intensidades somam π, porque a difusa do Three.js é dividida por π: o topo e os
 * pisos saem com a cor exata da paleta.
 */
const AMBIENT = 0.65;
const SKY = 1.2;
/**
 * Luz horizontal, sem sombra, que dá um tom a cada um dos quatro lados. Sem ela, duas paredes na sombra teriam a mesma
 * cor, e o canto entre elas sumiria.
 */
const SIDE = 0.5;
const TOWARD_SIDE = [0.2, 0, 0.98] as const;
const TOWARD_LIGHT = [-0.35, 0.75, 0.56] as const;
const DIRECTIONAL = (Math.PI - AMBIENT - SKY - SIDE / 2) / TOWARD_LIGHT[1];
/** Luz que sobe do chão, mais fraca que a do céu. */
const GROUND_COLOR = "#9e9c96";

const SHADOW_MAP_SIZE = 2048;

export function SceneLights({
  scene,
  objects,
  shadows,
}: {
  scene: HouseScene;
  /** Os objetos projetam sombra: o mapa é refeito a cada alteração confirmada deles (SPEC-005, R-08). */
  objects: readonly FurnitureObject[];
  /** A pessoa pode desligá-las. A luz continua a mesma (FR-091). */
  shadows: boolean;
}) {
  const { min, max } = scene.bounds;
  // A cena é centrada na origem em planta: esta esfera contém a casa, de qualquer direção.
  const radius = Math.hypot(max[0], Math.max(max[1], -min[1]), max[2]);
  const [x, y, z] = TOWARD_LIGHT;
  return (
    <>
      <ambientLight intensity={AMBIENT} />
      <hemisphereLight args={["#ffffff", GROUND_COLOR, SKY]} />
      <hemisphereLight
        args={["#ffffff", "#000000", SIDE]}
        position={[...TOWARD_SIDE]}
      />
      <directionalLight
        key={radius}
        position={[x * radius * 2, y * radius * 2, z * radius * 2]}
        intensity={DIRECTIONAL}
        castShadow={shadows}
        shadow-mapSize={[SHADOW_MAP_SIZE, SHADOW_MAP_SIZE]}
        shadow-normalBias={0.02}
      >
        <orthographicCamera
          attach="shadow-camera"
          args={[-radius, radius, radius, -radius, radius * 0.9, radius * 3.1]}
        />
      </directionalLight>
      <StillShadows scene={scene} objects={objects} shadows={shadows} />
    </>
  );
}

/**
 * O mapa de sombras só é refeito quando a casa ou um objeto muda, ou as sombras são religadas, porque nada se move durante
 * o desenho (R-07, NFR-005; SPEC-005, R-08). A
 * ocultação de paredes também o pede. Uma perda de contexto apaga o mapa, e por isso a volta dele também o refaz.
 */
function StillShadows({
  scene,
  objects,
  shadows,
}: {
  scene: HouseScene;
  objects: readonly FurnitureObject[];
  shadows: boolean;
}) {
  const get = useThree((state) => state.get);

  useLayoutEffect(() => {
    const { gl, invalidate } = get();
    const redraw = () => {
      // O Three.js troca este objeto ao restaurar o contexto: é lido de novo a cada vez.
      gl.shadowMap.autoUpdate = false;
      gl.shadowMap.needsUpdate = true;
      invalidate();
    };
    redraw();
    gl.domElement.addEventListener("webglcontextrestored", redraw);
    return () => {
      gl.domElement.removeEventListener("webglcontextrestored", redraw);
    };
    // `objects` é outra referência a cada alteração confirmada de objeto, e a mesma enquanto nada nele muda.
  }, [get, scene, objects, shadows]);

  return null;
}
