import {
  buildFurnitureMesh,
  type FurniturePart,
} from "@repo/renderer/furniture-mesh";
import type { FurnitureObject } from "@repo/furniture/object";
import { BufferAttribute, BufferGeometry } from "three";

/**
 * A forma dos objetos para a cena (SPEC-005, FR-036, FR-089, R-08). A malha de um objeto depende só do tipo, da versão e
 * das três medidas: por isso é feita uma vez por combinação, e mover, girar, elevar ou pintar não a refazem. A posição e a
 * normal são atributos compartilhados. A cor por vértice é de cada objeto, porque dois objetos iguais podem ter cores
 * diferentes.
 */

/** A forma pronta: atributos compartilhados e a tabela de trechos de quem a gerou. */
export interface FurnitureShape {
  readonly positions: BufferAttribute;
  readonly normals: BufferAttribute;
  /** A origem de cada trecho cita o objeto que gerou a forma: use `partsFor` para citar o que a usa. */
  readonly parts: readonly FurniturePart[];
}

/** O que identifica a forma de um objeto. */
export const shapeKeyOf = ({
  type,
  typeVersion,
  widthMm,
  depthMm,
  heightMm,
}: FurnitureObject): string =>
  `${type}:${String(typeVersion)}:${String(widthMm)}:${String(depthMm)}:${String(heightMm)}`;

export interface ShapeCache {
  /** `null` quando a forma passa do teto de triângulos (SEC-004): o domínio já a recusa, e a cena a ignora. */
  of: (object: FurnitureObject) => FurnitureShape | null;
  /** Esquece as formas que nenhum dos objetos usa. */
  keep: (objects: readonly FurnitureObject[]) => void;
  readonly size: number;
}

export function createShapeCache(): ShapeCache {
  const shapes = new Map<string, FurnitureShape | null>();
  return {
    of: (object) => {
      const key = shapeKeyOf(object);
      if (shapes.has(key)) return shapes.get(key) ?? null;
      const built = buildFurnitureMesh(object);
      const shape = built.ok
        ? {
            positions: new BufferAttribute(built.mesh.positions, 3),
            normals: new BufferAttribute(built.mesh.normals, 3),
            parts: built.mesh.parts,
          }
        : null;
      shapes.set(key, shape);
      return shape;
    },
    keep: (objects) => {
      const used = new Set(objects.map(shapeKeyOf));
      for (const key of [...shapes.keys()])
        if (!used.has(key)) shapes.delete(key);
    },
    get size() {
      return shapes.size;
    },
  };
}

/**
 * A geometria de um objeto: os atributos da forma, que são de todos, e uma cor só dele. A cor nasce zerada, e quem a
 * desenha a escreve antes do primeiro quadro (`updateColorAttribute`).
 */
export function geometryFor({ positions, normals }: FurnitureShape): {
  readonly geometry: BufferGeometry;
  readonly color: BufferAttribute;
} {
  const color = new BufferAttribute(
    new Float32Array(positions.array.length),
    3,
  );
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", positions);
  geometry.setAttribute("normal", normals);
  geometry.setAttribute("color", color);
  return { geometry, color };
}

/** A tabela de trechos que o ponteiro lê, citando o objeto que usa a forma (SPEC-004, R-07). */
export const partsFor = (
  { parts }: FurnitureShape,
  objectId: string,
): readonly FurniturePart[] =>
  parts.map((part) => ({ ...part, origin: { ...part.origin, objectId } }));

/** Rente ao piso: a elevação é zero, e a face de cima pode brigar com o piso (R-08). Mudar a elevação troca o material. */
export const isFlushWithFloor = ({ elevationMm }: FurnitureObject): boolean =>
  elevationMm === 0;
