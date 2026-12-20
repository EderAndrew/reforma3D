import { describe, expect, it } from "vitest";
import * as catalog from "@repo/furniture/catalog";
import * as fixtures from "@repo/furniture/fixtures";
import * as frame from "@repo/furniture/frame";
import * as limits from "@repo/furniture/limits";
import * as object from "@repo/furniture/object";
import * as shapes from "@repo/furniture/shapes";

/**
 * O que os outros módulos podem usar (FR-182). Este arquivo só importa o pacote pelo nome, como um consumidor.
 * Contrato: specs/005-parametric-furniture-decoration/contracts/furniture-api.md. Os símbolos só crescem: nenhum sai.
 */
const SUBPATHS: Readonly<
  Record<string, { module: object; symbols: readonly string[] }>
> = {
  limits: {
    module: limits,
    symbols: [
      "MAX_ALL_OBJECT_TRIANGLES",
      "MAX_OBJECTS",
      "MAX_OBJECT_ELEVATION_MM",
      "MAX_OBJECT_SIZE_MM",
      "MAX_OBJECT_TOP_MM",
      "MAX_OBJECT_TRIANGLES",
      "MIN_OBJECT_SIZE_MM",
      "MOVE_STEPS_MM",
      "OBJECT_GAP_MM",
    ],
  },
  catalog: {
    module: catalog,
    symbols: ["CATALOG", "CATEGORIES", "isFurnitureTypeId", "typeOf"],
  },
  object: {
    module: object,
    symbols: [
      "checkObject",
      "furnitureObjectSchema",
      "isObjectName",
      "normalizeRotation",
    ],
  },
  frame: {
    module: frame,
    symbols: ["copyPositionOf", "frameOf", "moveBy", "restoredSize", "resized"],
  },
  shapes: { module: shapes, symbols: ["TONES", "extentsOf", "shapeOf"] },
  fixtures: {
    module: fixtures,
    symbols: [
      "againstWalls",
      "atLimit",
      "customSizes",
      "dimensionCases",
      "furnishedHouse",
      "outsideRooms",
      "overLimit",
      "overlapping",
      "rotations",
      "sameType",
      "stacked",
      "throughWalls",
    ],
  },
};

describe("símbolos públicos de @repo/furniture", () => {
  it.each(Object.entries(SUBPATHS))(
    "%s exporta exatamente a lista do contrato",
    (_name, { module, symbols }) => {
      expect(Object.keys(module).sort()).toEqual([...symbols].sort());
    },
  );

  it("não há subcaminho fora do contrato", () => {
    expect(Object.keys(SUBPATHS).sort()).toEqual(
      ["catalog", "fixtures", "frame", "limits", "object", "shapes"].sort(),
    );
  });

  it("o contrato dos tipos vale em tempo de compilação", () => {
    const type: catalog.FurnitureType = catalog.typeOf("sofa");
    const id: catalog.FurnitureTypeId = type.id;
    const category: catalog.Category = type.category;
    const range: catalog.Range = type.width;
    const origin: object.SizeOrigin = "catalog";
    const tone: shapes.Tone = "clay";
    const paint: shapes.Paint = { role: "fixed", tone };
    const issue: object.ObjectIssue = { code: "invalid-color" };
    const placed: frame.ObjectFrame | undefined = undefined;
    const primitive: shapes.Primitive | undefined = undefined;
    const shape: shapes.Shape = [];
    expect([
      id,
      category,
      range.minMm,
      origin,
      paint.role,
      issue.code,
      placed,
      primitive,
      shape.length,
    ]).toBeDefined();
  });
});
