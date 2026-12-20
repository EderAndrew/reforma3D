import { typeOf } from "@repo/furniture/catalog";
import { furnishedHouse } from "@repo/furniture/fixtures";
import { frameOf } from "@repo/furniture/frame";
import { MAX_OBJECT_TRIANGLES } from "@repo/furniture/limits";
import type { FurnitureObject } from "@repo/furniture/object";
import { shapeOf } from "@repo/furniture/shapes";
import { Object3D, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { toProject } from "./coordinates.ts";
import {
  buildFurnitureMesh,
  type FurnitureMesh,
  placementOf,
} from "./furniture-mesh.ts";
import { buildShapeMesh } from "./mesh/furniture-shape.ts";

/** contracts/renderer-furniture.md (FR-032, SC-004). */

const objects = furnishedHouse.objects.map(({ object }) => object);
const byType = (type: string): FurnitureObject => {
  const found = objects.find((object) => object.type === type);
  if (!found) throw new Error(type);
  return found;
};

const meshOf = (object: FurnitureObject): FurnitureMesh => {
  const built = buildFurnitureMesh(object);
  if (!built.ok) throw new Error(built.reason);
  return built.mesh;
};

const TRIANGLES = { box: 12, ellipticCylinder: 60 } as const;

type V3 = readonly [number, number, number];

const vertex = (array: Float32Array, index: number): V3 => [
  array[index * 3] ?? Number.NaN,
  array[index * 3 + 1] ?? Number.NaN,
  array[index * 3 + 2] ?? Number.NaN,
];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (u: V3, w: V3): V3 => [
  u[1] * w[2] - u[2] * w[1],
  u[2] * w[0] - u[0] * w[2],
  u[0] * w[1] - u[1] * w[0],
];
const dot = (u: V3, w: V3): number => u[0] * w[0] + u[1] * w[1] + u[2] * w[2];

describe("buildFurnitureMesh", () => {
  it.each(objects.map((object) => [object.type, object] as const))(
    "%s: um trecho por primitiva, com a pintura dela, e 12 ou 60 triângulos cada",
    (_type, object) => {
      const shape = shapeOf(object);
      const mesh = meshOf(object);
      expect(mesh.parts).toHaveLength(shape.length);
      let next = 0;
      mesh.parts.forEach((part, index) => {
        const primitive = shape[index];
        if (!primitive) throw new Error("primitiva");
        expect(part.role).toBe("object");
        expect(part.origin).toEqual({
          objectId: object.id,
          paint: primitive.paint,
        });
        expect(part.start).toBe(next);
        expect(part.count).toBe(TRIANGLES[primitive.kind] * 3);
        next += part.count;
      });
      expect(mesh.positions).toHaveLength(next * 3);
      expect(mesh.normals).toHaveLength(next * 3);
      expect(mesh.positions.every(Number.isFinite)).toBe(true);
    },
  );

  it("cada triângulo tem a normal para fora, unitária e de acordo com a ordem dos vértices", () => {
    for (const object of objects) {
      const mesh = meshOf(object);
      const shape = shapeOf(object);
      mesh.parts.forEach((part, index) => {
        const primitive = shape[index];
        if (!primitive) throw new Error("primitiva");
        const [cx, cy, cz] = [
          (primitive.min[0] + primitive.max[0]) / 2000,
          (primitive.min[2] + primitive.max[2]) / 2000,
          -(primitive.min[1] + primitive.max[1]) / 2000,
        ];
        for (let v = part.start; v < part.start + part.count; v += 3) {
          const [a, b, c] = [v, v + 1, v + 2].map((i) =>
            vertex(mesh.positions, i),
          );
          if (!a || !b || !c) throw new Error("vértice");
          const n = vertex(mesh.normals, v);
          expect(Math.hypot(...n)).toBeCloseTo(1, 5);
          expect(dot(cross(sub(b, a), sub(c, a)), n)).toBeGreaterThan(0);
          const centroid: V3 = [
            (a[0] + b[0] + c[0]) / 3,
            (a[1] + b[1] + c[1]) / 3,
            (a[2] + b[2] + c[2]) / 3,
          ];
          const out = dot(sub(centroid, [cx, cy, cz]), n);
          expect(out).toBeGreaterThan(0);
        }
      });
    }
  });

  it("toda caixa tem seis faces; a de baixo do tapete olha para −Y da cena (Q13)", () => {
    const rug = byType("rug");
    const mesh = meshOf(rug);
    const [part] = mesh.parts;
    if (!part) throw new Error("trecho");
    const faces = new Set<string>();
    for (let v = part.start; v < part.start + part.count; v += 3)
      faces.add(
        vertex(mesh.normals, v)
          .map((value) => Math.round(value))
          .join(","),
      );
    expect(faces).toEqual(
      new Set(["1,0,0", "-1,0,0", "0,1,0", "0,-1,0", "0,0,1", "0,0,-1"]),
    );
    expect(faces.has("0,-1,0")).toBe(true);
  });

  it("a malha fica no espaço local, em metros: a frente (y = −P/2) vai para +Z", () => {
    const sofa = byType("sofa");
    const mesh = meshOf(sofa);
    const zs = [...mesh.positions].filter((_, index) => index % 3 === 2);
    const xs = [...mesh.positions].filter((_, index) => index % 3 === 0);
    const ys = [...mesh.positions].filter((_, index) => index % 3 === 1);
    expect(Math.max(...zs)).toBeCloseTo(sofa.depthMm / 2000, 6);
    expect(Math.min(...zs)).toBeCloseTo(-sofa.depthMm / 2000, 6);
    expect(Math.max(...xs)).toBeCloseTo(sofa.widthMm / 2000, 6);
    expect(Math.min(...ys)).toBe(0);
    expect(Math.max(...ys)).toBeCloseTo(sofa.heightMm / 1000, 6);
  });

  it("acima do teto: too-complex, conferido antes de alocar", () => {
    const shape = shapeOf(byType("stove"));
    const count = shape.reduce((sum, { kind }) => sum + TRIANGLES[kind], 0);
    expect(buildShapeMesh(shape, "objeto-1", count).ok).toBe(true);
    expect(buildShapeMesh(shape, "objeto-1", count - 1)).toEqual({
      ok: false,
      reason: "too-complex",
    });
    expect(count).toBeLessThanOrEqual(MAX_OBJECT_TRIANGLES);
  });

  it("nada é guardado: a mesma entrada dá outra malha igual", () => {
    const sofa = byType("sofa");
    const [a, b] = [meshOf(sofa), meshOf(sofa)];
    expect(a).not.toBe(b);
    expect(a).toEqual(b);
  });
});

describe("placementOf (SC-004)", () => {
  const origin = { xMm: 5000, yMm: 3050 };
  const type = typeOf("sofa");
  const sofa = (rotationDeg: number): FurnitureObject => ({
    id: "objeto-1",
    type: "sofa",
    typeVersion: type.version,
    name: "Sofá",
    widthMm: 2000,
    depthMm: 900,
    heightMm: 850,
    sizeOrigin: { width: "catalog", depth: "catalog", height: "catalog" },
    position: { xMm: 2000, yMm: 2500 },
    rotationDeg,
    elevationMm: 120,
  });

  it("posição por toScene com a elevação, e giro em radianos sem troca de sinal", () => {
    expect(placementOf(sofa(90), origin)).toEqual({
      position: [(2000 - 5000) / 1000, 0.12, -(2500 - 3050) / 1000],
      rotationY: Math.PI / 2,
    });
  });

  it.each([0, 90, 45, 359])(
    "a %s°, os cantos da malha posta na cena e convertidos por toProject são os de frameOf, com até 1 mm",
    (rotationDeg) => {
      const object = sofa(rotationDeg);
      const mesh = meshOf(object);
      const placement = placementOf(object, origin);
      const node = new Object3D();
      node.position.set(...placement.position);
      node.rotation.y = placement.rotationY;
      node.updateMatrixWorld(true);
      const xs = [...mesh.positions].filter((_, index) => index % 3 === 0);
      const zs = [...mesh.positions].filter((_, index) => index % 3 === 2);
      const [minX, maxX, minZ, maxZ] = [
        Math.min(...xs),
        Math.max(...xs),
        Math.min(...zs),
        Math.max(...zs),
      ];
      // Frente-esquerda, frente-direita, trás-direita, trás-esquerda: a frente é +Z local.
      const local = [
        [minX, maxZ],
        [maxX, maxZ],
        [maxX, minZ],
        [minX, minZ],
      ] as const;
      const corners = local.map(([x, z]) => {
        const world = new Vector3(x, 0, z).applyMatrix4(node.matrixWorld);
        const {
          x: px,
          y: py,
          z: pz,
        } = toProject([world.x, world.y, world.z], origin);
        return [px, py, pz] as const;
      });
      frameOf(object).corners.forEach(([x, y], index) => {
        const corner = corners[index];
        if (!corner) throw new Error("canto");
        expect(Math.abs(corner[0] - x)).toBeLessThanOrEqual(1);
        expect(Math.abs(corner[1] - y)).toBeLessThanOrEqual(1);
        expect(corner[2]).toBeCloseTo(120, 3);
      });
    },
  );
});
