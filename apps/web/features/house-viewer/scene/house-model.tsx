"use client";

import type { HouseScene } from "@repo/renderer/house-scene";
import { useMemo } from "react";
import { Color, type Material } from "three";

import { colorOfMark, colorOfPart } from "./palette";
import type { SceneMaterials } from "./scene-materials";

type PartMesh = HouseScene["floors"];
type FloorColors = ReadonlyMap<string, string>;

/**
 * A casa: um objeto por parede para o que é opaco, um para as molduras e um para os vidros dela. Pisos e soleiras são
 * um objeto cada (R-08). Os contatos e as marcas no chão só existem com uma parede oculta, e chegam na etapa 003.7.
 */
export function HouseModel({
  scene: { floors, thresholds, walls },
  openingMarks,
  showOpeningMarks,
  floorColors,
  materials: { opaque, glass: transparent },
}: {
  scene: HouseScene;
  openingMarks: PartMesh;
  /** Só na vista superior. A marca existe desde o início, e o modo só a mostra (FR-134). */
  showOpeningMarks: boolean;
  floorColors: FloorColors;
  materials: SceneMaterials;
}) {
  const solid = { floorColors, material: opaque, castShadow: true };
  return (
    <>
      <Part {...solid} mesh={floors} castShadow={false} />
      <Part {...solid} mesh={thresholds} castShadow={false} />
      <group visible={showOpeningMarks}>
        <Part
          {...solid}
          mesh={openingMarks}
          colorOf={colorOfMark}
          castShadow={false}
        />
      </group>
      {walls.map((wall) => (
        <group key={wall.wallId}>
          <Part {...solid} mesh={wall.solid} />
          {wall.frames && <Part {...solid} mesh={wall.frames} />}
          {wall.glass && (
            <Part
              {...solid}
              mesh={wall.glass}
              material={transparent}
              castShadow={false}
            />
          )}
        </group>
      ))}
    </>
  );
}

/**
 * A geometria é filha declarada, e por isso o R3F a descarta junto com o objeto (R-10). Sem nenhum trecho, como nos
 * pisos de um projeto sem ambientes, não há objeto.
 */
function Part({
  mesh,
  floorColors,
  material,
  castShadow,
  colorOf = colorOfPart,
}: {
  mesh: PartMesh;
  floorColors: FloorColors;
  material: Material;
  castShadow: boolean;
  colorOf?: typeof colorOfPart;
}) {
  const colors = useMemo(
    () => vertexColorsOf(mesh, floorColors, colorOf),
    [mesh, floorColors, colorOf],
  );
  if (mesh.parts.length === 0) return null;
  return (
    <mesh material={material} castShadow={castShadow} receiveShadow>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[mesh.positions, 3]}
        />
        <bufferAttribute attach="attributes-normal" args={[mesh.normals, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
      </bufferGeometry>
    </mesh>
  );
}

/** Uma cor por vértice, trecho a trecho: trocar a cor de uma face não refaz a geometria (FR-081). */
function vertexColorsOf(
  { positions, parts }: PartMesh,
  floorColors: FloorColors,
  colorOf: typeof colorOfPart,
): Float32Array {
  const colors = new Float32Array(positions.length);
  for (const part of parts) {
    const color = new Color(colorOf(part, floorColors)).toArray();
    for (let vertex = part.start; vertex < part.start + part.count; vertex += 1)
      colors.set(color, vertex * 3);
  }
  return colors;
}
