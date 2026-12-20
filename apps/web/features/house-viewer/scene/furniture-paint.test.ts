import { furnishedHouse } from "@repo/furniture/fixtures";
import type { FurnitureObject } from "@repo/furniture/object";
import { TONES } from "@repo/furniture/shapes";
import { typeOf } from "@repo/furniture/catalog";
import { BufferAttribute, Color } from "three";
import { describe, expect, it } from "vitest";

import { createShapeCache } from "./furniture-geometry";
import {
  furnitureColorsOf,
  mainColorOf,
  updateFurnitureColors,
} from "./furniture-paint";

/** A cor dos objetos é por vértice: `main` pela cor do objeto ou do tipo, e `fixed` pelo tom (FR-036, FR-089). */

const objects = furnishedHouse.objects.map(({ object }) => object);
const withFixedPart = (() => {
  const cache = createShapeCache();
  const found = objects.find((object) =>
    cache.of(object)?.parts.some(({ origin }) => origin.paint.role === "fixed"),
  );
  if (!found) throw new Error("nenhum tipo com parte de tom fixo");
  return found;
})();

const shapeOf = (object: FurnitureObject) => {
  const shape = createShapeCache().of(object);
  if (!shape) throw new Error("sem forma");
  return shape;
};

describe("mainColorOf", () => {
  it("é a cor do objeto, ou a do tipo quando ele não tem", () => {
    const plain: FurnitureObject = { ...withFixedPart };
    delete (plain as { color?: string }).color;
    expect(mainColorOf(plain)).toBe(typeOf(plain.type).defaultColor);
    expect(mainColorOf({ ...plain, color: "#123456" })).toBe("#123456");
  });
});

describe("furnitureColorsOf", () => {
  it("dá a cor principal aos trechos `main` e o tom aos `fixed`, na ordem da tabela", () => {
    const shape = shapeOf(withFixedPart);
    const colors = furnitureColorsOf(shape.parts, "#abcdef");
    expect(colors).toHaveLength(shape.parts.length);
    for (const [index, part] of shape.parts.entries())
      expect(colors[index]).toBe(
        part.origin.paint.role === "main"
          ? "#abcdef"
          : TONES[part.origin.paint.tone],
      );
  });
});

describe("updateFurnitureColors", () => {
  const shape = shapeOf(withFixedPart);
  const attribute = () =>
    new BufferAttribute(new Float32Array(shape.positions.array.length), 3);
  const first = shape.parts[0];
  if (!first) throw new Error("sem trecho");

  it("escreve a cor de cada vértice, e só a dos trechos que mudaram", () => {
    const target = attribute();
    const before = furnitureColorsOf(shape.parts, "#112233");
    expect(updateFurnitureColors(target, shape.parts, null, before)).toBe(true);
    expect([
      ...target.array.subarray(first.start * 3, first.start * 3 + 3),
    ]).toEqual([...new Float32Array(new Color(before[0]).toArray())]);

    const after = furnitureColorsOf(shape.parts, "#445566");
    const array = target.array as Float32Array;
    const written = array.slice();
    expect(updateFurnitureColors(target, shape.parts, before, after)).toBe(
      true,
    );
    // O tom fixo não mudou: os vértices dele ficam como estavam.
    shape.parts.forEach((part, index) => {
      if (part.origin.paint.role !== "fixed") return;
      expect([
        ...array.subarray(part.start * 3, (part.start + part.count) * 3),
      ]).toEqual([
        ...written.subarray(part.start * 3, (part.start + part.count) * 3),
      ]);
      expect(after[index]).toBe(before[index]);
    });
  });

  it("sem diferença, não escreve nem pede envio à GPU", () => {
    const target = attribute();
    const colors = furnitureColorsOf(shape.parts, "#112233");
    updateFurnitureColors(target, shape.parts, null, colors);
    const version = target.version;
    expect(
      updateFurnitureColors(target, shape.parts, colors, [...colors]),
    ).toBe(false);
    expect(target.version).toBe(version);
  });
});
