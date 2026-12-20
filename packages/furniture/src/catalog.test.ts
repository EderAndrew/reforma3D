import { describe, expect, it } from "vitest";
import { CATALOG, CATEGORIES, isFurnitureTypeId, typeOf } from "./catalog.ts";

/** Tabela do contrato (furniture-api.md § Catálogo), digitada à mão: id, nome, categoria, L, P, A, elevação, cor. */
const EXPECTED: readonly (readonly [
  string,
  string,
  string,
  number[],
  number[],
  number[],
  number,
  string,
])[] = [
  [
    "sofa",
    "Sofá",
    "living",
    [800, 2000, 4000],
    [500, 900, 2000],
    [400, 850, 1200],
    0,
    "#6b6f72",
  ],
  [
    "armchair",
    "Poltrona",
    "living",
    [500, 800, 1500],
    [500, 800, 1500],
    [500, 900, 1300],
    0,
    "#c49a45",
  ],
  [
    "tv-stand",
    "Rack",
    "living",
    [600, 1800, 3000],
    [250, 450, 700],
    [200, 550, 1000],
    0,
    "#a0785a",
  ],
  [
    "coffee-table",
    "Mesa de centro",
    "living",
    [400, 1000, 2000],
    [300, 600, 1200],
    [200, 400, 600],
    0,
    "#a0785a",
  ],
  [
    "television",
    "Televisão",
    "living",
    [400, 1230, 2500],
    [20, 80, 200],
    [250, 720, 1500],
    550,
    "#2b2b2b",
  ],
  [
    "bed",
    "Cama",
    "bedroom",
    [700, 1450, 2200],
    [1500, 2000, 2300],
    [300, 1000, 1500],
    0,
    "#e8dfd0",
  ],
  [
    "wardrobe",
    "Guarda-roupa",
    "bedroom",
    [600, 2000, 4000],
    [400, 550, 800],
    [1500, 2200, 2800],
    0,
    "#eef0ec",
  ],
  [
    "nightstand",
    "Criado-mudo",
    "bedroom",
    [250, 450, 800],
    [250, 350, 600],
    [300, 550, 800],
    0,
    "#dcbf9c",
  ],
  [
    "dresser",
    "Cômoda",
    "bedroom",
    [500, 1000, 2000],
    [300, 450, 700],
    [500, 850, 1300],
    0,
    "#dcbf9c",
  ],
  [
    "refrigerator",
    "Geladeira",
    "kitchen",
    [500, 700, 1000],
    [550, 720, 900],
    [800, 1850, 2100],
    0,
    "#c9ccce",
  ],
  [
    "stove",
    "Fogão",
    "kitchen",
    [450, 550, 1000],
    [500, 620, 750],
    [750, 850, 1100],
    0,
    "#c9ccce",
  ],
  [
    "cabinet",
    "Armário",
    "kitchen",
    [300, 800, 3000],
    [300, 550, 700],
    [400, 850, 2300],
    0,
    "#eef0ec",
  ],
  [
    "table",
    "Mesa",
    "kitchen",
    [600, 1200, 3000],
    [600, 800, 1500],
    [600, 750, 1100],
    0,
    "#a0785a",
  ],
  [
    "chair",
    "Cadeira",
    "kitchen",
    [350, 450, 700],
    [350, 500, 700],
    [700, 900, 1200],
    0,
    "#a0785a",
  ],
  [
    "toilet",
    "Vaso sanitário",
    "bath-laundry",
    [300, 370, 500],
    [450, 650, 800],
    [350, 780, 900],
    0,
    "#f4f4f2",
  ],
  [
    "vanity",
    "Gabinete com pia",
    "bath-laundry",
    [400, 600, 2000],
    [300, 450, 600],
    [600, 850, 1000],
    0,
    "#eef0ec",
  ],
  [
    "washing-machine",
    "Máquina de lavar",
    "bath-laundry",
    [500, 600, 800],
    [500, 650, 800],
    [800, 1000, 1200],
    0,
    "#f4f4f2",
  ],
  [
    "rug",
    "Tapete",
    "decoration",
    [400, 2000, 5000],
    [400, 1400, 5000],
    [5, 10, 50],
    0,
    "#b86b4b",
  ],
  [
    "plant",
    "Planta",
    "decoration",
    [100, 400, 1500],
    [100, 400, 1500],
    [100, 1200, 2500],
    0,
    "#5f8a4e",
  ],
  [
    "picture",
    "Quadro",
    "decoration",
    [100, 600, 3000],
    [10, 30, 100],
    [100, 400, 2000],
    1200,
    "#3f6e7a",
  ],
];

const range = (r: {
  minMm: number;
  defaultMm: number;
  maxMm: number;
}): number[] => [r.minMm, r.defaultMm, r.maxMm];

describe("catálogo", () => {
  it("tem os 20 tipos, na ordem da tabela, sem tipo a mais nem a menos", () => {
    expect(CATALOG.map((t) => t.id)).toEqual(EXPECTED.map((row) => row[0]));
  });

  it.each(EXPECTED)(
    "%s tem os valores aprovados",
    (id, name, category, w, d, h, elevation, color) => {
      const type = CATALOG.find((t) => t.id === id);
      if (type === undefined) throw new Error(`tipo ausente: ${id}`);
      expect(type.name).toBe(name);
      expect(type.category).toBe(category);
      expect(range(type.width)).toEqual(w);
      expect(range(type.depth)).toEqual(d);
      expect(range(type.height)).toEqual(h);
      expect(type.defaultElevationMm).toBe(elevation);
      expect(type.defaultColor).toBe(color);
      expect(type.version).toBe(1);
    },
  );

  it("marca como simétricos só mesa de centro, mesa, tapete e planta", () => {
    expect(CATALOG.filter((t) => t.isSymmetric).map((t) => t.id)).toEqual([
      "coffee-table",
      "table",
      "rug",
      "plant",
    ]);
  });

  it("nomeia as cinco categorias em português", () => {
    expect(CATEGORIES).toEqual({
      living: "Sala",
      bedroom: "Quarto",
      kitchen: "Cozinha",
      "bath-laundry": "Banheiro e lavanderia",
      decoration: "Decoração",
    });
  });

  it("não guarda marca, preço, loja nem endereço (FR-015)", () => {
    const keys = new Set(CATALOG.flatMap((t) => Object.keys(t)));
    for (const forbidden of [
      "brand",
      "marca",
      "price",
      "preco",
      "store",
      "loja",
      "url",
    ]) {
      expect(keys.has(forbidden)).toBe(false);
    }
  });

  it("é congelado, e as faixas são coerentes (mín ≤ padrão ≤ máx)", () => {
    expect(Object.isFrozen(CATALOG)).toBe(true);
    for (const t of CATALOG) {
      expect(Object.isFrozen(t)).toBe(true);
      for (const r of [t.width, t.depth, t.height]) {
        expect(r.minMm <= r.defaultMm && r.defaultMm <= r.maxMm).toBe(true);
      }
    }
  });

  it("acha o tipo e reconhece só identificadores do catálogo", () => {
    expect(typeOf("sofa").name).toBe("Sofá");
    expect(isFurnitureTypeId("sofa")).toBe(true);
    expect(isFurnitureTypeId("__proto__")).toBe(false);
    expect(isFurnitureTypeId("toString")).toBe(false);
    expect(isFurnitureTypeId(3)).toBe(false);
  });
});
