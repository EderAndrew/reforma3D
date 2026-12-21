"use client";

import { useThree } from "@react-three/fiber";
import type { FurnitureObject } from "@repo/furniture/object";
import type { SceneOrigin } from "@repo/renderer/coordinates";
import { placementOf } from "@repo/renderer/furniture-mesh";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { BufferAttribute } from "three";

import {
  createShapeCache,
  geometryFor,
  isFlushWithFloor,
  partsFor,
  type FurnitureShape,
} from "./furniture-geometry";
import {
  furnitureColorsOf,
  mainColorOf,
  updateFurnitureColors,
} from "./furniture-paint";
import type { SceneMaterials } from "./scene-materials";

/**
 * Os objetos de mobília, fora de `HouseModel` (SPEC-005, R-08, SC-013). Uma alteração de objeto troca esta camada e nunca
 * a casa. Cada objeto é um `<group>` com o lugar de `placementOf` e uma `<mesh>` filha: mover e girar mudam só o grupo, e
 * a forma é a mesma enquanto tipo, versão e medidas são as mesmos (FR-089).
 *
 * Só dois materiais servem a todos, e chegam por propriedade: o R3F não descarta o que chega assim, então retirar um
 * objeto nunca libera um material (NFR-006). A geometria é de cada objeto e é descartada aqui, quando ele sai ou muda
 * de forma. Os atributos de posição e normal são da forma, compartilhados, e a GPU os recria ao primeiro desenho.
 */
export function FurnitureLayer({
  objects,
  origin,
  materials,
}: {
  objects: readonly FurnitureObject[];
  origin: SceneOrigin;
  materials: Pick<SceneMaterials, "opaque" | "flush">;
}) {
  const [shapes] = useState(createShapeCache);
  // As formas que nenhum objeto usa mais saem da memória depois do desenho.
  useEffect(() => {
    shapes.keep(objects);
  }, [shapes, objects]);
  return (
    <>
      {objects.map((object) => {
        const shape = shapes.of(object);
        return shape === null ? null : (
          <FurnitureItem
            key={object.id}
            object={object}
            shape={shape}
            origin={origin}
            materials={materials}
          />
        );
      })}
    </>
  );
}

function FurnitureItem({
  object,
  shape,
  origin,
  materials,
}: {
  object: FurnitureObject;
  shape: FurnitureShape;
  origin: SceneOrigin;
  materials: Pick<SceneMaterials, "opaque" | "flush">;
}) {
  const { geometry, color } = useMemo(() => geometryFor(shape), [shape]);
  useEffect(
    () => () => {
      geometry.dispose();
    },
    [geometry],
  );
  const { position, rotationY } = placementOf(object, origin);
  // A tabela de trechos, para o ponteiro achar o objeto atingido (SPEC-004, R-07).
  const userData = useMemo(
    () => ({ parts: partsFor(shape, object.id) }),
    [shape, object.id],
  );
  const invalidate = useThree((state) => state.invalidate);
  const mainColor = mainColorOf(object);
  const applied = useRef<{
    readonly of: BufferAttribute;
    readonly colors: readonly string[];
  } | null>(null);

  // Antes de qualquer desenho: o vetor nunca é visto zerado. Pintar reescreve só o que mudou.
  useLayoutEffect(() => {
    const next = furnitureColorsOf(shape.parts, mainColor);
    const previous =
      applied.current?.of === color ? applied.current.colors : null;
    if (updateFurnitureColors(color, shape.parts, previous, next)) invalidate();
    applied.current = { of: color, colors: next };
  }, [color, shape, mainColor, invalidate]);

  return (
    <group
      position={[...position]}
      rotation={[0, rotationY, 0]}
      userData={{ objectId: object.id }}
    >
      <mesh
        geometry={geometry}
        material={isFlushWithFloor(object) ? materials.flush : materials.opaque}
        castShadow
        receiveShadow
        userData={userData}
      />
    </group>
  );
}
