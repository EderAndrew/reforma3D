import { describe, expect, it } from "vitest";

import { directionsNote, moveOfKey } from "./move-texts";

const key = (name: string, extra: object = {}) => ({
  key: name,
  shiftKey: false,
  ctrlKey: false,
  altKey: false,
  metaKey: false,
  ...extra,
});

/** Os textos de mover e as setas do grupo "Mover" (SPEC-005, FR-080, P-09, P-28). */
describe("moveOfKey", () => {
  it("cada seta é uma direção do objeto, no passo escolhido", () => {
    expect(moveOfKey(key("ArrowUp"), 100)).toEqual({
      direction: "front",
      distanceMm: 100,
    });
    expect(moveOfKey(key("ArrowDown"), 100)?.direction).toBe("back");
    expect(moveOfKey(key("ArrowLeft"), 10)).toEqual({
      direction: "left",
      distanceMm: 10,
    });
    expect(moveOfKey(key("ArrowRight"), 100)?.direction).toBe("right");
  });

  it("Shift dá o passo fino, qualquer que seja a escolha", () => {
    expect(moveOfKey(key("ArrowUp", { shiftKey: true }), 100)?.distanceMm).toBe(
      10,
    );
  });

  it("outras teclas e setas com Ctrl, Alt ou Meta não movem", () => {
    expect(moveOfKey(key("a"), 100)).toBeNull();
    expect(moveOfKey(key("Enter"), 100)).toBeNull();
    for (const modifier of ["ctrlKey", "altKey", "metaKey"])
      expect(moveOfKey(key("ArrowUp", { [modifier]: true }), 100)).toBeNull();
  });
});

describe("a nota das direções", () => {
  it("diz qual é a frente do tipo, sem eixo nem coordenada", () => {
    const note = directionsNote({
      type: "sofa",
    } as Parameters<typeof directionsNote>[0]);
    expect(note).toBe(
      "As direções são as de quem olha o objeto de frente. Frente: assento.",
    );
    expect(note).not.toMatch(/eixo|offset|x:|y:/i);
  });
});
