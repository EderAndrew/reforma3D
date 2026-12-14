import type { Appearance } from "@repo/editor/appearance";
import { describe, expect, it } from "vitest";

import {
  colorsOfParts,
  paintOf,
  shownAppearance,
  writeChangedColors,
  type PaintPreview,
} from "./paint";
import { FLOORS, ROLE_COLORS, colorOfPart } from "./palette";

const appearance: Appearance = {
  walls: [
    { wallId: "middle", side: "left", roomId: "living", color: "#f2cdb4" },
  ],
  floors: [{ roomId: "living", color: "#dcbf9c" }],
};
const stretch = (wallId: string, side: "left" | "right", roomId: string) => ({
  wallId,
  side,
  roomId,
});

describe("shownAppearance: a prévia durante o arraste (EC-41)", () => {
  it("sem prévia devolve a mesma aparência, sem criar objeto", () => {
    expect(shownAppearance(appearance, null)).toBe(appearance);
  });

  it("a prévia de paredes vale sobre as escolhidas, sem mudar a original", () => {
    const preview: PaintPreview = {
      kind: "walls",
      targets: [
        stretch("middle", "left", "living"),
        stretch("south", "left", "living"),
      ],
      color: "#bfe0d8",
    };
    const shown = shownAppearance(appearance, preview);
    expect(shown.walls).toEqual([
      { ...stretch("middle", "left", "living"), color: "#bfe0d8" },
      { ...stretch("south", "left", "living"), color: "#bfe0d8" },
    ]);
    expect(appearance.walls).toHaveLength(1);
    expect(appearance.walls[0]?.color).toBe("#f2cdb4");
    expect(shown.floors).toBe(appearance.floors);
  });

  it("a prévia do piso troca só o do ambiente", () => {
    const shown = shownAppearance(appearance, {
      kind: "floor",
      roomId: "living",
      color: "#ffffff",
    });
    expect(shown.floors).toEqual([{ roomId: "living", color: "#ffffff" }]);
    expect(shown.walls).toBe(appearance.walls);
  });
});

describe("paintOf", () => {
  const defaults = new Map([
    ["living", FLOORS[0]],
    ["kitchen", FLOORS[1]],
  ]);

  it("junta o piso escolhido ao automático e indexa as paredes por trecho", () => {
    const { floorColors, wallPaint } = paintOf(defaults, appearance, null);
    expect(floorColors.get("living")).toBe("#dcbf9c");
    expect(floorColors.get("kitchen")).toBe(FLOORS[1]);
    expect(wallPaint.size).toBe(1);
  });

  it("sem nenhuma escolha, o piso é o próprio mapa automático", () => {
    expect(paintOf(defaults, { walls: [], floors: [] }, null).floorColors).toBe(
      defaults,
    );
  });
});

describe("cores por trecho de malha (SC-022)", () => {
  const face = (roomId: string, start: number) =>
    ({
      role: "face",
      origin: {
        wallId: "middle",
        side: "left",
        space: { kind: "room", roomId },
        start: { x: 0, y: 0 },
        end: { x: 1, y: 0 },
      },
      start,
      count: 3,
    }) as const;
  const parts = [
    face("living", 0),
    face("kitchen", 3),
    { role: "top", origin: { wallId: "middle" }, start: 6, count: 3 },
  ] as const;
  const paint = (colors: Appearance) => paintOf(new Map(), colors, null);

  it("uma cor por trecho, na ordem", () => {
    const { floorColors, wallPaint } = paint(appearance);
    expect(colorsOfParts(parts, floorColors, wallPaint, colorOfPart)).toEqual([
      "#f2cdb4",
      ROLE_COLORS.face,
      ROLE_COLORS.top,
    ]);
  });

  it("escreve só os vértices do trecho que mudou, e o resto da memória fica intacta", () => {
    const target = new Float32Array(9 * 3).fill(0.5);
    const before = colorsOfParts(
      parts,
      new Map(),
      paint(appearance).wallPaint,
      colorOfPart,
    );
    const next = colorsOfParts(
      parts,
      new Map(),
      paint({ walls: [], floors: [] }).wallPaint,
      colorOfPart,
    );
    const written = writeChangedColors(target, parts, before, next);
    expect(written).toBe(true);
    // O trecho 0 (vértices 0 a 2) mudou para a cor padrão. Os outros continuam com o valor sentinela.
    const defaultRgb = target.slice(0, 3);
    expect(Array.from(target.slice(0, 9))).toEqual([
      ...defaultRgb,
      ...defaultRgb,
      ...defaultRgb,
    ]);
    expect(Array.from(target.slice(9))).toEqual(
      new Array<number>(18).fill(0.5),
    );
  });

  it("sem diferença não escreve nada e avisa que não mudou", () => {
    const target = new Float32Array(9 * 3).fill(0.5);
    const same = ["#f2cdb4", ROLE_COLORS.face, ROLE_COLORS.top];
    expect(writeChangedColors(target, parts, same, [...same])).toBe(false);
    expect(Array.from(target)).toEqual(new Array<number>(27).fill(0.5));
  });

  it("a escrita inicial, sem cores anteriores, preenche tudo", () => {
    const target = new Float32Array(9 * 3);
    const next = ["#ffffff", "#ffffff", "#ffffff"];
    expect(writeChangedColors(target, parts, null, next)).toBe(true);
    expect(target.every((value) => value === 1)).toBe(true);
  });
});
