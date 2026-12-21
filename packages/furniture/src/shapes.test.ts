import { describe, expect, it } from "vitest";
import { CATALOG, typeOf, type FurnitureTypeId } from "./catalog.ts";
import type { FurnitureObject } from "./object.ts";
import {
  extentsOf,
  shapeOf,
  TONES,
  type Primitive,
  type Shape,
} from "./shapes.ts";

/** O5 do contrato de fixtures: valores feitos à mão. */
function make(
  type: FurnitureTypeId,
  w?: number,
  d?: number,
  h?: number,
): FurnitureObject {
  const t = typeOf(type);
  return {
    id: "objeto-1",
    type,
    typeVersion: t.version,
    name: t.name,
    widthMm: w ?? t.width.defaultMm,
    depthMm: d ?? t.depth.defaultMm,
    heightMm: h ?? t.height.defaultMm,
    sizeOrigin: { width: "catalog", depth: "catalog", height: "catalog" },
    position: { xMm: 0, yMm: 0 },
    rotationDeg: 0,
    elevationMm: t.defaultElevationMm,
  };
}

const toneOf = (p: Primitive): string =>
  p.paint.role === "main" ? "main" : p.paint.tone;
const withTone = (shape: Shape, tone: string): Primitive[] =>
  shape.filter((p) => toneOf(p) === tone);
const boxes = (shape: Shape): number[][] =>
  shape.map((p) => [...p.min, ...p.max]);
const handles = (shape: Shape): number => withTone(shape, "metal-dark").length;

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

describe("sofá padrão (O5)", () => {
  const shape = shapeOf(make("sofa"));
  const flat = boxes(shape);

  it("tem pés 40 × 40 de z 0 a 60 nos quatro cantos, em madeira escura", () => {
    const feet = withTone(shape, "wood-dark");
    expect(feet).toHaveLength(4);
    expect(boxes(feet)).toEqual(
      expect.arrayContaining([
        [-1000, -450, 0, -960, -410, 60],
        [960, -450, 0, 1000, -410, 60],
        [960, 410, 0, 1000, 450, 60],
        [-1000, 410, 0, -960, 450, 60],
      ]),
    );
  });

  it("tem os braços, o encosto e o assento nas medidas da tabela", () => {
    expect(flat).toContainEqual([-1000, -450, 60, -850, 450, 652.5]);
    expect(flat).toContainEqual([850, -450, 60, 1000, 450, 652.5]);
    expect(flat).toContainEqual([-850, 250, 60, 850, 450, 850]);
    expect(flat).toContainEqual([-850, -450, 60, 850, 250, 455]);
  });
});

describe("adaptações pelas medidas (O5)", () => {
  const mainParts = (shape: Shape): Primitive[] =>
    shape.filter((p) => toneOf(p) === "main");

  it("sofá: sem braços em 1099 e braços de 132 em 1100", () => {
    expect(mainParts(shapeOf(make("sofa", 1099)))).toHaveLength(2);
    const at1100 = mainParts(shapeOf(make("sofa", 1100)));
    expect(at1100).toHaveLength(4);
    expect(boxes(at1100)).toContainEqual([-550, -450, 60, -418, 450, 652.5]);
  });

  it("poltrona: sem braços em 649 e com braços em 650", () => {
    expect(mainParts(shapeOf(make("armchair", 649)))).toHaveLength(2);
    expect(mainParts(shapeOf(make("armchair", 650)))).toHaveLength(4);
  });

  it("rack: sem pés em 299 e pés de 60 em 300", () => {
    expect(
      withTone(
        shapeOf(make("tv-stand", undefined, undefined, 299)),
        "wood-dark",
      ),
    ).toHaveLength(0);
    const feet = withTone(
      shapeOf(make("tv-stand", undefined, undefined, 300)),
      "wood-dark",
    );
    expect(feet).toHaveLength(4);
    expect(feet.every((p) => p.min[2] === 0 && p.max[2] === 60)).toBe(true);
  });

  it("cama: sem cabeceira em 599 e com cabeceira em 600", () => {
    const woodTall = (a: number): number =>
      withTone(
        shapeOf(make("bed", undefined, undefined, a)),
        "wood-dark",
      ).filter((p) => p.max[2] === a).length;
    expect(woodTall(599)).toBe(0);
    expect(woodTall(600)).toBe(1);
  });

  it.each([
    [600, 1],
    [750, 2],
    [2000, 4],
    [4000, 8],
  ])("guarda-roupa de largura %d tem %d portas", (width, doors) => {
    expect(handles(shapeOf(make("wardrobe", width)))).toBe(doors);
  });

  it.each([
    [500, 2],
    [850, 4],
    [1300, 6],
  ])("cômoda de altura %d tem %d gavetas", (height, drawers) => {
    expect(
      handles(shapeOf(make("dresser", undefined, undefined, height))),
    ).toBe(drawers);
  });

  it("geladeira: uma porta em 1499 e duas em 1500", () => {
    expect(
      handles(shapeOf(make("refrigerator", undefined, undefined, 1499))),
    ).toBe(1);
    expect(
      handles(shapeOf(make("refrigerator", undefined, undefined, 1500))),
    ).toBe(2);
  });

  it("fogão: quatro bocas em 699 e cinco em 700", () => {
    const burners = (w: number): number =>
      shapeOf(make("stove", w)).filter((p) => p.kind === "ellipticCylinder")
        .length;
    expect(burners(699)).toBe(4);
    expect(burners(700)).toBe(5);
  });

  it("quadro: moldura de 30 em 600 × 400 e de 10 em 100 × 100", () => {
    const frameBars = (w: number, a: number): Primitive[] =>
      withTone(shapeOf(make("picture", w, undefined, a)), "frame");
    const big = frameBars(600, 400);
    expect(big).toHaveLength(4);
    expect(big.some((p) => p.min[0] === -300 && p.max[0] === -270)).toBe(true);
    const small = frameBars(100, 100);
    expect(small.some((p) => p.min[0] === -50 && p.max[0] === -40)).toBe(true);
  });

  it("televisão 1000 × 80 × 900 é desenhada com essas medidas (EC-58)", () => {
    const e = extentsOf(shapeOf(make("television", 1000, 80, 900)));
    expect(e).toEqual({ min: [-500, -40, 0], max: [500, 40, 900] });
  });

  it("tapete é uma caixa só, do volume inteiro, na cor principal", () => {
    const shape = shapeOf(make("rug"));
    expect(shape).toHaveLength(1);
    expect(shape[0]).toEqual({
      kind: "box",
      min: [-1000, -700, 0],
      max: [1000, 700, 10],
      paint: { role: "main" },
    });
  });

  it("a cuba é de porcelana e a torneira, de metal, na pia", () => {
    const shape = shapeOf(make("vanity"));
    expect(withTone(shape, "porcelain")).toHaveLength(1);
    expect(
      withTone(shape, "metal-dark").some(
        (p) => p.max[0] - p.min[0] === 20 && p.max[1] - p.min[1] === 20,
      ),
    ).toBe(true);
  });

  it("a planta tem vaso de argila e a televisão, tela escura", () => {
    expect(withTone(shapeOf(make("plant")), "clay")).toHaveLength(1);
    expect(withTone(shapeOf(make("television")), "screen")).toHaveLength(1);
  });
});

describe("tons fixos", () => {
  it("são os sete do contrato", () => {
    expect(TONES).toEqual({
      "wood-dark": "#4a3b30",
      "metal-dark": "#3a3d40",
      screen: "#1c1f22",
      porcelain: "#f4f4f2",
      clay: "#a65a3a",
      frame: "#3b3b3b",
      "door-line": "#5e6163",
    });
  });

  it("as divisões de porta e gaveta passam de 1,5:1 sobre a cor inicial do tipo (R-14, V-02)", () => {
    const withDoors = CATALOG.filter((type) =>
      shapeOf(make(type.id)).some(
        ({ paint }) => paint.role === "fixed" && paint.tone === "door-line",
      ),
    );
    expect(withDoors.length).toBeGreaterThan(0);
    for (const { name, defaultColor } of withDoors)
      expect(contrast(TONES["door-line"], defaultColor), name).toBeGreaterThan(
        1.5,
      );
  });
});

describe("a forma não muda o objeto", () => {
  it("não altera as medidas guardadas", () => {
    const object = make("sofa", 1500, 700, 900);
    const before = JSON.stringify(object);
    shapeOf(object);
    expect(JSON.stringify(object)).toBe(before);
  });
});
