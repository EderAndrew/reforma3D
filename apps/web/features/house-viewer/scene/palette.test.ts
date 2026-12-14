import { integratedRooms } from "@repo/geometry/fixtures/integrated";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { describe, expect, it } from "vitest";

import {
  BACKGROUND,
  FLOORS,
  LABEL,
  NO_WALL_PAINT,
  ROLE_COLORS,
  SWATCHES,
  colorOfMark,
  colorOfPart,
  floorColorsOf,
  floorColorsWith,
  wallPaintOf,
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

/** As doze cores de research.md R-10, escritas à mão com o contraste calculado lá contra o topo `#41645c`. */
const R10 = [
  ["Branco", "#ffffff", 6.6],
  ["Gelo", "#eef0ec", 5.7],
  ["Areia", "#e6dccb", 4.8],
  ["Palha", "#f0e3b8", 5.1],
  ["Pêssego", "#f2cdb4", 4.4],
  ["Rosa claro", "#eecaca", 4.3],
  ["Lilás", "#d8cfe6", 4.4],
  ["Azul claro", "#c3d9e8", 4.5],
  ["Verde-água", "#bfe0d8", 4.6],
  ["Verde-sálvia", "#bccdb9", 3.9],
  ["Cinza claro", "#cfd3d0", 4.3],
  ["Madeira clara", "#dcbf9c", 3.7],
] as const;

describe("amostras de cor (R-10, FR-091)", () => {
  it("são as doze da R-10, com nome e código, na mesma ordem", () => {
    expect(SWATCHES.map(({ name, color }) => [name, color])).toEqual(
      R10.map(([name, color]) => [name, color]),
    );
  });

  it("todas têm ao menos 3:1 sobre o topo, e o contraste calculado confere com a pesquisa", () => {
    for (const [, color, expected] of R10) {
      const ratio = contrast(ROLE_COLORS.top, color);
      expect(ratio).toBeGreaterThanOrEqual(3);
      expect(ratio).toBeCloseTo(expected, 0);
    }
  });

  it("os nomes na cena têm ao menos 4,5:1 sobre qualquer amostra pintada no piso", () => {
    for (const { color } of SWATCHES)
      expect(contrast(LABEL, color)).toBeGreaterThanOrEqual(4.5);
  });

  it("os códigos são `#rrggbb` minúsculos, sem repetição, e os nomes também não repetem", () => {
    expect(SWATCHES.every(({ color }) => /^#[0-9a-f]{6}$/.test(color))).toBe(
      true,
    );
    expect(new Set(SWATCHES.map(({ color }) => color)).size).toBe(12);
    expect(new Set(SWATCHES.map(({ name }) => name)).size).toBe(12);
  });
});

describe("cor escolhida por trecho e por piso (FR-090, FR-092, FR-094)", () => {
  const face = (
    space:
      | { kind: "room"; roomId: string }
      | { kind: "exterior" }
      | { kind: "unassigned" },
    side: "left" | "right" = "left",
  ) =>
    ({
      role: "face",
      origin: {
        wallId: "middle",
        side,
        space,
        start: { x: 0, y: 0 },
        end: { x: 1, y: 0 },
      },
    }) as const;
  const paint = wallPaintOf([
    { wallId: "middle", side: "left", roomId: "living", color: "#f2cdb4" },
    { wallId: "middle", side: "right", roomId: "bedroom", color: "#c3d9e8" },
    { wallId: "south", side: "right", roomId: null, color: "#202020" },
  ]);
  const floors = new Map([["living", FLOORS[0]]]);

  it("cada lado de uma parede tem a sua cor, e o resto fica no padrão", () => {
    expect(
      colorOfPart(face({ kind: "room", roomId: "living" }), floors, paint),
    ).toBe("#f2cdb4");
    expect(
      colorOfPart(
        face({ kind: "room", roomId: "bedroom" }, "right"),
        floors,
        paint,
      ),
    ).toBe("#c3d9e8");
    // O lado da cozinha, da mesma parede e do mesmo lado que a sala, não foi pintado.
    expect(
      colorOfPart(face({ kind: "room", roomId: "kitchen" }), floors, paint),
    ).toBe(ROLE_COLORS.face);
  });

  it("o lado de fora usa o trecho sem ambiente, e só o da parede e do lado pintados", () => {
    const outside = (wallId: string, side: "left" | "right") => ({
      role: "face" as const,
      origin: { ...face({ kind: "exterior" }, side).origin, wallId },
    });
    expect(colorOfPart(outside("south", "right"), floors, paint)).toBe(
      "#202020",
    );
    expect(colorOfPart(outside("south", "left"), floors, paint)).toBe(
      ROLE_COLORS.face,
    );
    expect(colorOfPart(outside("north", "right"), floors, paint)).toBe(
      ROLE_COLORS.face,
    );
  });

  it("sem pintura, tudo fica como antes", () => {
    expect(
      colorOfPart(
        face({ kind: "room", roomId: "living" }),
        floors,
        NO_WALL_PAINT,
      ),
    ).toBe(ROLE_COLORS.face);
    expect(colorOfPart(face({ kind: "room", roomId: "living" }), floors)).toBe(
      ROLE_COLORS.face,
    );
  });

  it("topos, pontas livres, vãos, molduras, soleiras e espaços sem ambiente ficam no padrão (FR-094, EC-10)", () => {
    const wallId = "middle";
    const opening = { wallId, openingId: "door", openingType: "door" } as const;
    const parts = [
      { role: "top", origin: { wallId } },
      { role: "bottom", origin: { wallId } },
      { role: "contact", origin: { wallId, neighborId: "south" } },
      {
        role: "free-end",
        origin: { wallId, space: { kind: "room", roomId: "living" } },
      },
      { role: "jamb", origin: opening },
      { role: "head", origin: opening },
      { role: "sill", origin: opening },
      { role: "frame", origin: opening },
      { role: "glass", origin: opening },
      { role: "threshold", origin: opening },
      face({ kind: "unassigned" }),
    ] as const;
    for (const part of parts)
      expect(colorOfPart(part, floors, paint)).toBe(
        colorOfPart(part, floors, NO_WALL_PAINT),
      );
  });

  it("o piso escolhido vale no lugar do automático, e só nesse ambiente (FR-092)", () => {
    const defaults = new Map([
      ["living", FLOORS[0]],
      ["kitchen", FLOORS[1]],
    ]);
    const chosen = floorColorsWith(defaults, [
      { roomId: "living", color: "#dcbf9c" },
    ]);
    expect(chosen.get("living")).toBe("#dcbf9c");
    expect(chosen.get("kitchen")).toBe(FLOORS[1]);
    expect(defaults.get("living")).toBe(FLOORS[0]);
    // Sem escolha, devolve o mesmo mapa: nada a refazer na cena.
    expect(floorColorsWith(defaults, [])).toBe(defaults);
    expect(
      colorOfPart({ role: "floor", origin: { roomId: "living" } }, chosen),
    ).toBe("#dcbf9c");
  });

  it("a soleira não muda com a cor dos pisos vizinhos (FR-094)", () => {
    const opening = {
      wallId: "middle",
      openingId: "door",
      openingType: "door",
    } as const;
    const chosen = new Map([["living", "#000000"]]);
    expect(
      colorOfPart({ role: "threshold", origin: opening }, chosen, paint),
    ).toBe(ROLE_COLORS.threshold);
  });
});
