import type { FurnitureObject } from "@repo/furniture/object";
import { furnishedHouse } from "@repo/furniture/fixtures";
import { describe, expect, it } from "vitest";

import {
  createShapeCache,
  geometryFor,
  isFlushWithFloor,
  partsFor,
  shapeKeyOf,
} from "./furniture-geometry";

/** A forma depende só do tipo, da versão e das medidas: mover, girar e pintar não a refazem (FR-036, FR-089). */

const [sample] = furnishedHouse.objects.map(({ object }) => object);
if (!sample) throw new Error("a Casa F mobiliada não tem objetos");
const base: FurnitureObject = sample;
const copy = (changes: Partial<FurnitureObject>): FurnitureObject => ({
  ...base,
  ...changes,
});

describe("shapeKeyOf", () => {
  it("muda com o tipo, a versão e cada medida", () => {
    const key = shapeKeyOf(base);
    expect(shapeKeyOf(copy({ widthMm: base.widthMm + 1 }))).not.toBe(key);
    expect(shapeKeyOf(copy({ depthMm: base.depthMm + 1 }))).not.toBe(key);
    expect(shapeKeyOf(copy({ heightMm: base.heightMm + 1 }))).not.toBe(key);
    expect(shapeKeyOf(copy({ typeVersion: base.typeVersion + 1 }))).not.toBe(
      key,
    );
  });

  it("não muda com identidade, nome, posição, giro, elevação nem cor", () => {
    expect(
      shapeKeyOf(
        copy({
          id: "outro",
          name: "Outro nome",
          position: { xMm: 1, yMm: 2 },
          rotationDeg: 90,
          elevationMm: base.elevationMm + 10,
          color: "#123456",
        }),
      ),
    ).toBe(shapeKeyOf(base));
  });
});

describe("createShapeCache", () => {
  it("devolve a mesma forma enquanto tipo, versão e medidas são os mesmos", () => {
    const cache = createShapeCache();
    const first = cache.of(base);
    expect(first).not.toBeNull();
    expect(
      cache.of(copy({ id: "outro", rotationDeg: 90, color: "#010203" })),
    ).toBe(first);
    expect(cache.size).toBe(1);
  });

  it("refaz a forma só quando uma medida muda", () => {
    const cache = createShapeCache();
    const first = cache.of(base);
    const wider = cache.of(copy({ widthMm: base.widthMm + 10 }));
    expect(wider).not.toBe(first);
    expect(cache.size).toBe(2);
  });

  it("guarda a malha em metros: a posição de cada vértice e a tabela de trechos", () => {
    const shape = createShapeCache().of(base);
    if (!shape) throw new Error("sem forma");
    expect(shape.positions.itemSize).toBe(3);
    expect(shape.normals.count).toBe(shape.positions.count);
    const covered = shape.parts.reduce((sum, { count }) => sum + count, 0);
    expect(covered).toBe(shape.positions.count);
  });

  it("esquece as formas que nenhum objeto usa mais, e mantém as que ainda usa", () => {
    const cache = createShapeCache();
    const kept = cache.of(base);
    cache.of(copy({ widthMm: base.widthMm + 10 }));
    cache.keep([base]);
    expect(cache.size).toBe(1);
    expect(cache.of(base)).toBe(kept);
  });
});

describe("geometryFor", () => {
  const cache = createShapeCache();
  const shape = cache.of(base);
  if (!shape) throw new Error("sem forma");

  it("compartilha posição e normal, e dá a cada objeto a sua cor", () => {
    const a = geometryFor(shape);
    const b = geometryFor(shape);
    expect(a.geometry).not.toBe(b.geometry);
    expect(a.geometry.getAttribute("position")).toBe(shape.positions);
    expect(b.geometry.getAttribute("normal")).toBe(shape.normals);
    expect(a.color).not.toBe(b.color);
    expect(a.color.count).toBe(shape.positions.count);
    expect(a.geometry.getAttribute("color")).toBe(a.color);
  });
});

describe("partsFor", () => {
  const shape = createShapeCache().of(base);
  if (!shape) throw new Error("sem forma");

  it("cita o objeto que usa a forma, e não o que a gerou primeiro", () => {
    const parts = partsFor(shape, "objeto-99");
    expect(parts).toHaveLength(shape.parts.length);
    for (const [index, part] of parts.entries()) {
      expect(part.role).toBe("object");
      expect(part.origin.objectId).toBe("objeto-99");
      expect(part.start).toBe(shape.parts[index]?.start);
      expect(part.count).toBe(shape.parts[index]?.count);
      expect(part.origin.paint).toBe(shape.parts[index]?.origin.paint);
    }
  });
});

describe("isFlushWithFloor", () => {
  it("só o objeto sem elevação usa o material com `polygonOffset` (R-08)", () => {
    expect(isFlushWithFloor(copy({ elevationMm: 0 }))).toBe(true);
    expect(isFlushWithFloor(copy({ elevationMm: 1 }))).toBe(false);
    expect(isFlushWithFloor(copy({ elevationMm: 1500 }))).toBe(false);
  });
});
