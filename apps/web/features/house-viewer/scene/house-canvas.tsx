"use client";

import { Canvas } from "@react-three/fiber";
import type { Analysis } from "@repo/geometry/analysis";
import type { Project } from "@repo/geometry/project";
import { buildHouseScene, type HouseScene } from "@repo/renderer/house-scene";
import { useMemo, type ReactNode } from "react";
import { Color } from "three";

import {
  ContextLossWatcher,
  type ContextLossHandlers,
} from "@/components/scene/context-loss-watcher";

type PartMesh = HouseScene["floors"];
type PartRole = PartMesh["parts"][number]["role"];

/** Paleta da R-07 (SPEC-003), com um só piso até a etapa 003.6. */
const BACKGROUND = "#f2f4f1";
const FACE = "#faf9f5";
const TOP = "#41645c";
const COLORS: Record<PartRole, string> = {
  face: FACE,
  "free-end": FACE,
  jamb: FACE,
  head: FACE,
  sill: FACE,
  contact: FACE,
  bottom: FACE,
  top: TOP,
  footprint: TOP,
  floor: "#cfdcd5",
  threshold: "#b9b2a6",
  frame: "#505a52",
  glass: "#9fc3cf",
};

const FOV_DEGREES = 35;
/** Entre a direita e a frente da planta, a 55° do chão (R-06). */
const AZIMUTH = Math.PI / 4;
const ELEVATION = (55 * Math.PI) / 180;
/** Folga para a casa caber também numa tela mais alta do que larga. */
const MARGIN = 1.4;

/**
 * Cena provisória da etapa 003.5: a casa inteira, com luz e câmera fixas. A aparência definitiva e o enquadramento
 * calculado chegam na 003.6, e as câmeras e a ocultação, na 003.7. Uma falha na geração sobe para o
 * `SceneErrorBoundary`: nunca aparece só parte da casa (EC-26).
 */
export function HouseCanvas({
  project,
  analysis,
  ...contextLoss
}: ContextLossHandlers & { project: Project; analysis: Analysis }) {
  const scene = useMemo(() => {
    const result = buildHouseScene(project, analysis);
    if (!result.ok) throw new Error(result.reason);
    return result.scene;
  }, [project, analysis]);

  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 2]}
      flat
      camera={provisionalCamera(scene)}
    >
      <color attach="background" args={[BACKGROUND]} />
      <ambientLight intensity={1.2} />
      <directionalLight position={[5, 8, 4]} intensity={2.4} />
      <HouseModel scene={scene} />
      <ContextLossWatcher {...contextLoss} />
    </Canvas>
  );
}

/** Um objeto por parede para o que é opaco, um para as molduras e um para os vidros (R-08). */
export function HouseModel({ scene }: { scene: HouseScene }) {
  return (
    <>
      <Part mesh={scene.floors} />
      <Part mesh={scene.thresholds} />
      {scene.walls.map(({ wallId, solid, frames, glass }) => (
        <group key={wallId}>
          <Part mesh={solid} />
          {frames && <Part mesh={frames} />}
          {glass && (
            <Part mesh={glass}>
              <meshBasicMaterial
                vertexColors
                transparent
                opacity={0.35}
                depthWrite={false}
              />
            </Part>
          )}
        </group>
      ))}
    </>
  );
}

/**
 * Geometria e material são filhos declarados, e por isso o R3F os descarta junto com o objeto (R-10). Sem nenhum
 * trecho, como nos pisos de um projeto sem ambientes, não há objeto.
 */
function Part({
  mesh,
  children = <meshStandardMaterial vertexColors roughness={1} />,
}: {
  mesh: PartMesh;
  children?: ReactNode;
}) {
  const colors = useMemo(() => colorsOf(mesh), [mesh]);
  if (mesh.parts.length === 0) return null;
  return (
    <mesh>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[mesh.positions, 3]}
        />
        <bufferAttribute attach="attributes-normal" args={[mesh.normals, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
      </bufferGeometry>
      {children}
    </mesh>
  );
}

/** Uma cor por vértice, pelo papel de cada trecho. */
function colorsOf({ positions, parts }: PartMesh): Float32Array {
  const colors = new Float32Array(positions.length);
  for (const { role, start, count } of parts) {
    const color = new Color(COLORS[role]).toArray();
    for (let vertex = start; vertex < start + count; vertex += 1)
      colors.set(color, vertex * 3);
  }
  return colors;
}

/** A esfera que contém a casa cabe na tela, qualquer que seja o tamanho dela. */
function provisionalCamera({ bounds: { min, max } }: HouseScene) {
  const radius =
    Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / 2;
  const distance = (MARGIN * radius) / Math.sin((FOV_DEGREES * Math.PI) / 360);
  const onPlan = distance * Math.cos(ELEVATION);
  return {
    position: [
      onPlan * Math.sin(AZIMUTH),
      distance * Math.sin(ELEVATION),
      onPlan * Math.cos(AZIMUTH),
    ] as const,
    fov: FOV_DEGREES,
    near: (distance - radius) / 2,
    far: (distance + radius) * 2,
  };
}
