import { integratedRooms } from "@repo/geometry/fixtures/integrated";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { describe, expect, it } from "vitest";

import {
  BACKGROUND,
  FLOORS,
  LABEL,
  ROLE_COLORS,
  colorOfMark,
  colorOfPart,
  floorColorsOf,
} from "./palette";

/** Contraste do WCAG 2.2, calculado aqui para não depender do código conferido. */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => {
      const value = parseInt(hex.slice(at, at + 2), 16) / 255;
      return value <= 0.04045
        ? value / 12.92
        : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [dark = 0, light = 0] = [luminance(a), luminance(b)].sort(
    (x, y) => x - y,
  );
  return (light + 0.05) / (dark + 0.05);
}

const rooms = (...ids: string[]) => ids.map((id) => ({ id }));
const boundary = (...roomIds: readonly [string, string]) => ({ roomIds });

describe("cores da cena (R-07, FR-082)", () => {
  it("o que desenha a planta tem ao menos 3:1 com faces, pisos, soleira e fundo", () => {
    const { top, footprint, face, threshold } = ROLE_COLORS;
    expect(footprint).toBe(top);
    for (const other of [face, threshold, BACKGROUND, ...FLOORS])
      expect(contrast(top, other)).toBeGreaterThanOrEqual(3);
  });

  it("a moldura tem ao menos 3:1 com as faces e os pisos", () => {
    for (const other of [ROLE_COLORS.face, ...FLOORS])
      expect(contrast(ROLE_COLORS.frame, other)).toBeGreaterThanOrEqual(3);
  });

  it("os nomes têm ao menos 4,5:1 sobre qualquer piso", () => {
    for (const floor of FLOORS)
      expect(contrast(LABEL, floor)).toBeGreaterThanOrEqual(4.5);
  });

  it("os pisos são todos diferentes entre si", () => {
    expect(new Set(FLOORS).size).toBe(6);
  });
});

describe("floorColorsOf", () => {
  it("segue a ordem dos identificadores", () => {
    const colors = floorColorsOf({
      rooms: rooms("c", "a", "b"),
      virtualBoundaries: [],
    });
    expect(["a", "b", "c"].map((id) => colors.get(id))).toEqual(
      FLOORS.slice(0, 3),
    );
  });

  it("não depende da ordem das listas", () => {
    const { project } = referenceHouse;
    const reversed = {
      rooms: project.rooms.toReversed(),
      virtualBoundaries: project.virtualBoundaries
        .toReversed()
        .map(({ roomIds: [first, second] }) => boundary(second, first)),
    };
    const sorted = (house: Parameters<typeof floorColorsOf>[0]) =>
      [...floorColorsOf(house)].sort();
    expect(sorted(reversed)).toEqual(sorted(project));
  });

  it("dá cores diferentes aos ambientes integrados das Fixtures F e H", () => {
    for (const { project } of [referenceHouse, integratedRooms]) {
      const colors = floorColorsOf(project);
      expect(colors.get("living")).toBeDefined();
      expect(colors.get("living")).not.toBe(colors.get("kitchen"));
    }
  });

  it("troca a cor que se repetiria entre ambientes integrados", () => {
    // `a` e `g` são o 1.º e o 7.º: sem a regra, os dois teriam a primeira cor.
    const colors = floorColorsOf({
      rooms: rooms("a", "b", "c", "d", "e", "f", "g"),
      virtualBoundaries: [boundary("a", "g")],
    });
    expect(colors.get("a")).not.toBe(colors.get("g"));
  });

  it("nunca repete a cor entre ambientes integrados, mesmo com muitos vizinhos", () => {
    // Planta com 50 ambientes: um no centro, ligado a todos, e os demais em anel, cada um ligado ao seguinte.
    const ring = Array.from(
      { length: 49 },
      (_, index) => `r${String(index).padStart(2, "0")}`,
    );
    const virtualBoundaries = ring.flatMap((id, index) => [
      boundary("z-center", id),
      boundary(id, ring[(index + 1) % ring.length] ?? ""),
    ]);
    const colors = floorColorsOf({
      rooms: rooms(...ring, "z-center"),
      virtualBoundaries,
    });
    expect(colors.size).toBe(50);
    for (const { roomIds } of virtualBoundaries)
      expect(colors.get(roomIds[0])).not.toBe(colors.get(roomIds[1]));
  });
});

describe("colorOfPart", () => {
  it("usa a cor do ambiente no piso e a do papel no resto", () => {
    const colors = new Map([["living", "#123456"]]);
    expect(
      colorOfPart({ role: "floor", origin: { roomId: "living" } }, colors),
    ).toBe("#123456");
    expect(
      colorOfPart({ role: "top", origin: { wallId: "south" } }, colors),
    ).toBe(ROLE_COLORS.top);
  });
});

describe("marcas dos vãos na vista superior", () => {
  const mark = (openingType: "door" | "passage" | "window") =>
    colorOfMark({
      role: "head",
      origin: { wallId: "w", openingId: "o", openingType },
    });

  it("destacam-se do topo das paredes, e a janela é diferente da porta", () => {
    for (const type of ["door", "passage", "window"] as const)
      expect(contrast(mark(type), ROLE_COLORS.top)).toBeGreaterThanOrEqual(3);
    expect(mark("passage")).toBe(mark("door"));
    expect(mark("window")).not.toBe(mark("door"));
  });
});
