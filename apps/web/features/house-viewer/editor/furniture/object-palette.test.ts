import { CATALOG } from "@repo/furniture/catalog";
import { describe, expect, it } from "vitest";

import { LABEL } from "../../scene/palette";

import {
  luminanceOf,
  needsLightMark,
  OBJECT_SWATCHES,
  swatchNameOf,
} from "./object-palette";

describe("paleta de objetos", () => {
  it("nomeia toda cor inicial do catálogo", () => {
    const colors = new Set(OBJECT_SWATCHES.map(({ color }) => color));
    for (const type of CATALOG) expect(colors).toContain(type.defaultColor);
  });

  it("não repete cor nem nome, e só usa #rrggbb minúsculo", () => {
    const colors = OBJECT_SWATCHES.map(({ color }) => color);
    const names = OBJECT_SWATCHES.map(({ name }) => name);
    expect(new Set(colors).size).toBe(colors.length);
    expect(new Set(names).size).toBe(names.length);
    for (const color of colors) expect(color).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("a marca da amostra em uso tem ao menos 3:1 sobre a cor", () => {
    for (const { color } of OBJECT_SWATCHES) {
      const mark = luminanceOf(needsLightMark(color) ? "#ffffff" : LABEL);
      const under = luminanceOf(color);
      const ratio =
        (Math.max(mark, under) + 0.05) / (Math.min(mark, under) + 0.05);
      expect(ratio, color).toBeGreaterThanOrEqual(3);
    }
  });

  it("diz o código quando a cor não está na paleta", () => {
    expect(swatchNameOf("#112233")).toBe("#112233");
    expect(swatchNameOf("#ffffff")).toBe("Branco");
  });
});
