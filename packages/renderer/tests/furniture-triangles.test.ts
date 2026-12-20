import { typeOf } from "@repo/furniture/catalog";
import { dimensionCases } from "@repo/furniture/fixtures";
import {
  MAX_ALL_OBJECT_TRIANGLES,
  MAX_OBJECTS,
  MAX_OBJECT_TRIANGLES,
} from "@repo/furniture/limits";
import type { FurnitureObject } from "@repo/furniture/object";
import { buildFurnitureMesh } from "@repo/renderer/furniture-mesh";
import { expect, it } from "vitest";

/**
 * O teto de triângulos é propriedade do catálogo (data-model.md § Limites; R-07, A-08, FR-035): em todas as combinações
 * extremas e pontos de corte de `dimensionCases`, nenhum objeto passa de `MAX_OBJECT_TRIANGLES`, e `MAX_OBJECTS` vezes o
 * pior caso cabe em `MAX_ALL_OBJECT_TRIANGLES`. O pior caso de cada tipo vai para a evidência da etapa, sem virar valor
 * esperado.
 */

const objectOf = (item: (typeof dimensionCases)[number]): FurnitureObject => {
  const type = typeOf(item.type);
  return {
    id: "objeto-1",
    type: item.type,
    typeVersion: type.version,
    name: type.name,
    widthMm: item.widthMm,
    depthMm: item.depthMm,
    heightMm: item.heightMm,
    sizeOrigin: { width: "user", depth: "user", height: "user" },
    position: { xMm: 0, yMm: 0 },
    rotationDeg: 0,
    elevationMm: 0,
  };
};

const trianglesOf = (object: FurnitureObject): number => {
  const built = buildFurnitureMesh(object);
  if (!built.ok) throw new Error(`${object.type}: ${built.reason}`);
  return built.mesh.positions.length / 9;
};

it("nenhum caso passa do teto por objeto, e 200 vezes o pior caso cabe na cena (pior caso ≤ 500)", () => {
  const worst = new Map<string, number>();
  for (const item of dimensionCases) {
    const count = trianglesOf(objectOf(item));
    expect(
      count,
      `${item.type} ${String(item.widthMm)}×${String(item.depthMm)}×${String(item.heightMm)}`,
    ).toBeLessThanOrEqual(MAX_OBJECT_TRIANGLES);
    worst.set(item.type, Math.max(worst.get(item.type) ?? 0, count));
  }
  expect(worst.size).toBe(20);
  const highest = Math.max(...worst.values());
  expect(highest).toBeLessThanOrEqual(500);
  expect(MAX_OBJECTS * highest).toBeLessThanOrEqual(MAX_ALL_OBJECT_TRIANGLES);
});
