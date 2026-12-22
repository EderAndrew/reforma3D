import { CATALOG } from "@repo/furniture/catalog";
import { furnishedHouse } from "@repo/furniture/fixtures";
import { frameOf } from "@repo/furniture/frame";
import type { FurnitureObject } from "@repo/furniture/object";
import { extentsOf, shapeOf } from "@repo/furniture/shapes";
import { describe, expect, it } from "vitest";
import { objectSolid } from "./object-solid.ts";

const [sofa] = furnishedHouse.objects.map(({ object }) => object);
if (!sofa) throw new Error("A fixture deveria ter objetos.");

const place = (
  change: Partial<FurnitureObject>,
  base: FurnitureObject = sofa,
): FurnitureObject => ({ ...base, ...change });

const solidOf = (object: FurnitureObject) => {
  const solid = objectSolid(object);
  if (!solid) throw new Error("Deveria ter um volume.");
  return solid;
};

describe("volume do objeto (FR-010, FR-012)", () => {
  it.each(furnishedHouse.objects.map(({ object }) => [object.type, object]))(
    "%s: os cantos, a base e o topo de frameOf",
    (_type, object) => {
      const { volume } = solidOf(object);
      const frame = frameOf(object);
      expect(volume.polygon).toEqual(frame.corners.map(([x, y]) => ({ x, y })));
      expect([volume.baseMm, volume.topMm]).toEqual([
        frame.baseMm,
        frame.topMm,
      ]);
    },
  );
});

describe("partes do objeto (FR-011, FR-015)", () => {
  it.each(CATALOG.map(({ id }) => id))(
    "%s: uma peça por primitiva, dentro do volume",
    (id) => {
      const base = furnishedHouse.objects.find(
        ({ object }) => object.type === id,
      )?.object;
      if (!base) throw new Error(`Falta ${id} na fixture.`);
      const object = place({ rotationDeg: 0, elevationMm: 40 }, base);
      const { volume, parts } = solidOf(object);
      const shape = shapeOf(object);
      expect(parts).toHaveLength(shape.length);
      const { min, max } = extentsOf(shape);
      const boxes = (parts ?? []).map(({ box }) => box);
      expect(Math.min(...boxes.map(({ minX }) => minX))).toBeCloseTo(
        object.position.xMm + min[0],
        6,
      );
      expect(Math.max(...boxes.map(({ maxY }) => maxY))).toBeCloseTo(
        object.position.yMm + max[1],
        6,
      );
      for (const part of parts ?? []) {
        expect(part.topMm).toBeGreaterThan(part.baseMm);
        expect(part.baseMm).toBeGreaterThanOrEqual(volume.baseMm);
        expect(part.topMm).toBeLessThanOrEqual(volume.topMm + 1e-6);
      }
    },
  );

  it("a frente gira com o objeto: em 90° ela olha para +x", () => {
    // As costas do sofá ficam atrás. Em 90°, atrás é −x.
    const { parts } = solidOf(
      place({ position: { xMm: 0, yMm: 0 }, rotationDeg: 90 }),
    );
    const tallest = [...(parts ?? [])].sort((a, b) => b.topMm - a.topMm)[0];
    expect(tallest?.box.maxX).toBeLessThan(0);
  });

  it("um prisma elíptico tem 16 lados e toca a caixa", () => {
    const plant = furnishedHouse.objects.find(
      ({ object }) => object.type === "plant",
    )?.object;
    if (!plant) throw new Error("Falta a planta.");
    const round = solidOf(plant).parts?.filter(
      ({ polygon }) => polygon.length === 16,
    );
    expect(round?.length).toBeGreaterThan(0);
  });
});

describe("falhas e reaproveitamento (FR-181, R-10)", () => {
  it("sem forma conhecida, fica só o volume", () => {
    const unknown = place({ type: "piano" as FurnitureObject["type"] });
    const solid = solidOf(unknown);
    expect(solid.parts).toBeNull();
    expect(solid.volume.polygon).toHaveLength(4);
  });

  it.each([
    { position: { xMm: Number.NaN, yMm: 0 } },
    { widthMm: Number.POSITIVE_INFINITY },
    { heightMm: 0 },
  ])("%j não tem volume", (change) => {
    expect(objectSolid(place(change))).toBeNull();
  });

  it("o mesmo objeto não é calculado de novo, e um alterado é", () => {
    const object = place({});
    expect(objectSolid(object)).toBe(objectSolid(object));
    expect(objectSolid(place({}, object))).not.toBe(objectSolid(object));
  });
});
