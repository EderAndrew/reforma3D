import type { Shape } from "@repo/furniture/shapes";
import { describe, expect, it } from "vitest";

import { frontRectsOf } from "./furniture-preview";

describe("prévia de frente", () => {
  it("vira cada caixa num retângulo com o y contado do topo", () => {
    // Uma caixa de 1000 × 200 × 800 mm e um pé de 100 × 100 × 100 mm.
    const shape: Shape = [
      {
        kind: "box",
        min: [-500, -100, 100],
        max: [500, 100, 800],
        paint: { role: "main" },
      },
      {
        kind: "box",
        min: [-450, -50, 0],
        max: [-350, 50, 100],
        paint: { role: "fixed", tone: "wood-dark" },
      },
    ];
    // O pé começa em y = −50, atrás da caixa (y = −100): é desenhado primeiro.
    expect(frontRectsOf(shape, 800, "#112233")).toEqual([
      { x: -450, y: 700, width: 100, height: 100, fill: "#4a3b30" },
      { x: -500, y: 0, width: 1000, height: 700, fill: "#112233" },
    ]);
  });

  it("põe as primitivas de trás antes das da frente", () => {
    const front: Shape[number] = {
      kind: "box",
      min: [0, -100, 0],
      max: [10, 0, 10],
      paint: { role: "main" },
    };
    const back: Shape[number] = {
      kind: "box",
      min: [0, 50, 0],
      max: [10, 100, 10],
      paint: { role: "fixed", tone: "clay" },
    };
    expect(
      frontRectsOf([front, back], 10, "#ffffff").map(({ fill }) => fill),
    ).toEqual(["#a65a3a", "#ffffff"]);
  });
});
