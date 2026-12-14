"use client";

import type { HouseScene } from "@repo/renderer/house-scene";
import { useMemo, type Ref, type RefObject } from "react";
import { BufferAttribute, Color, type Material } from "three";

import { colorOfMark, colorOfPart } from "./palette";
import type { SceneMaterials } from "./scene-materials";
import { ShownWhen, WallHiding, type RestartHiding } from "./wall-hiding";

type PartMesh = HouseScene["floors"];
type FloorColors = ReadonlyMap<string, string>;

/**
 * A casa: um objeto por parede para o que é opaco, um para as molduras e um para os vidros dela. Pisos e soleiras são
 * um objeto cada (R-08).
 *
 * Uma parede oculta some inteira e deixa a marca no chão. Cada vizinha visível mostra então o contato que ela cobria, e
 * termina no corte diagonal da ADR-0008, sem buraco (FR-122).
 */
export function HouseModel({
  scene: { floors, thresholds, walls },
  openingMarks,
  showOpeningMarks,
  hidesWalls,
  hiding,
  hiddenRef,
  floorColors,
  materials: { opaque, glass: transparent },
}: {
  scene: HouseScene;
  openingMarks: PartMesh;
  /** Só na vista superior. A marca existe desde o início, e o modo só a mostra (FR-134). */
  showOpeningMarks: boolean;
  /** Só na visão 3D, e quando a pessoa quer (FR-123, FR-125). */
  hidesWalls: boolean;
  hiding: Ref<RestartHiding>;
  /** Das paredes ocultas, que sobrevive à troca do modelo. */
  hiddenRef: RefObject<ReadonlySet<string> | null>;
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
      <WallHiding
        walls={walls}
        isOn={hidesWalls}
        hiddenRef={hiddenRef}
        ref={hiding}
      >
        {walls.map((wall) => (
          <group key={wall.wallId}>
            <ShownWhen rule={(ids) => !ids.has(wall.wallId)}>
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
              {wall.contacts.map((contact) => (
                <ShownWhen
                  key={contact.neighborId}
                  rule={(ids) => ids.has(contact.neighborId)}
                >
                  <Part {...solid} mesh={contact} />
                </ShownWhen>
              ))}
            </ShownWhen>
            <ShownWhen rule={(ids) => ids.has(wall.wallId)}>
              <Part {...solid} mesh={wall.footprint} castShadow={false} />
            </ShownWhen>
          </group>
        ))}
      </WallHiding>
    </>
  );
}

/**
 * A geometria é filha declarada, e por isso o R3F a descarta junto com o objeto (R-10). Os atributos chegam a ela por
 * propriedade: como filhos, o R3F os soltaria antes do descarte, e o Three.js não acharia os buffers para apagar
 * (SC-016). Sem nenhum trecho, como nos pisos de um projeto sem ambientes, não há objeto.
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
  const attributes = useMemo(
    () => ({
      position: new BufferAttribute(mesh.positions, 3),
      normal: new BufferAttribute(mesh.normals, 3),
      color: new BufferAttribute(vertexColorsOf(mesh, floorColors, colorOf), 3),
    }),
    [mesh, floorColors, colorOf],
  );
  // O mesmo objeto enquanto a malha é a mesma: um novo a cada render pediria outro desenho.
  const userData = useMemo(() => ({ parts: mesh.parts }), [mesh]);
  if (mesh.parts.length === 0) return null;
  return (
    <mesh
      material={material}
      castShadow={castShadow}
      receiveShadow
      // A tabela de trechos, para o ponteiro achar a origem do triângulo atingido (SPEC-004, R-07).
      userData={userData}
    >
      <bufferGeometry attributes={attributes} />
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
