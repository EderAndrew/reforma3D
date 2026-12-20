/**
 * Catálogo de 20 tipos de objetos, com medidas reais em mm (SPEC-005, FR-010, FR-011, FR-016). Constante no código:
 * nada além de `type` e `typeVersion` é gravado com a casa. Sem marca, preço, loja ou endereço (FR-015).
 */

export type Category =
  "living" | "bedroom" | "kitchen" | "bath-laundry" | "decoration";

export interface Range {
  readonly minMm: number;
  readonly defaultMm: number;
  readonly maxMm: number;
}

export type FurnitureTypeId =
  | "sofa"
  | "armchair"
  | "tv-stand"
  | "coffee-table"
  | "television"
  | "bed"
  | "wardrobe"
  | "nightstand"
  | "dresser"
  | "refrigerator"
  | "stove"
  | "cabinet"
  | "table"
  | "chair"
  | "toilet"
  | "vanity"
  | "washing-machine"
  | "rug"
  | "plant"
  | "picture";

export interface FurnitureType {
  readonly id: FurnitureTypeId;
  readonly version: number;
  readonly name: string;
  readonly category: Category;
  readonly width: Range;
  readonly depth: Range;
  readonly height: Range;
  readonly defaultElevationMm: number;
  /** `#rrggbb` minúsculo. */
  readonly defaultColor: string;
  /** O que é a frente, dito no painel. */
  readonly frontLabel: string;
  /** Frente convencional: o tipo parece igual por todos os lados. */
  readonly isSymmetric: boolean;
}

export const CATEGORIES: Readonly<Record<Category, string>> = Object.freeze({
  living: "Sala",
  bedroom: "Quarto",
  kitchen: "Cozinha",
  "bath-laundry": "Banheiro e lavanderia",
  decoration: "Decoração",
});

const r = (minMm: number, defaultMm: number, maxMm: number): Range =>
  Object.freeze({ minMm, defaultMm, maxMm });

function entry(
  id: FurnitureTypeId,
  name: string,
  category: Category,
  width: Range,
  depth: Range,
  height: Range,
  defaultElevationMm: number,
  defaultColor: string,
  frontLabel: string,
  isSymmetric = false,
): FurnitureType {
  return Object.freeze({
    id,
    version: 1,
    name,
    category,
    width,
    depth,
    height,
    defaultElevationMm,
    defaultColor,
    frontLabel,
    isSymmetric,
  });
}

const SEAT = "assento";
const DRAWER = "gaveta";
const DOORS = "portas";
const DRAWERS = "gavetas";
const FIXED = "fixa, ao longo da largura";

export const CATALOG: readonly FurnitureType[] = Object.freeze([
  entry(
    "sofa",
    "Sofá",
    "living",
    r(800, 2000, 4000),
    r(500, 900, 2000),
    r(400, 850, 1200),
    0,
    "#6b6f72",
    SEAT,
  ),
  entry(
    "armchair",
    "Poltrona",
    "living",
    r(500, 800, 1500),
    r(500, 800, 1500),
    r(500, 900, 1300),
    0,
    "#c49a45",
    SEAT,
  ),
  entry(
    "tv-stand",
    "Rack",
    "living",
    r(600, 1800, 3000),
    r(250, 450, 700),
    r(200, 550, 1000),
    0,
    "#a0785a",
    DOORS,
  ),
  entry(
    "coffee-table",
    "Mesa de centro",
    "living",
    r(400, 1000, 2000),
    r(300, 600, 1200),
    r(200, 400, 600),
    0,
    "#a0785a",
    FIXED,
    true,
  ),
  entry(
    "television",
    "Televisão",
    "living",
    r(400, 1230, 2500),
    r(20, 80, 200),
    r(250, 720, 1500),
    550,
    "#2b2b2b",
    "tela",
  ),
  entry(
    "bed",
    "Cama",
    "bedroom",
    r(700, 1450, 2200),
    r(1500, 2000, 2300),
    r(300, 1000, 1500),
    0,
    "#e8dfd0",
    "pés da cama (cabeceira atrás)",
  ),
  entry(
    "wardrobe",
    "Guarda-roupa",
    "bedroom",
    r(600, 2000, 4000),
    r(400, 550, 800),
    r(1500, 2200, 2800),
    0,
    "#eef0ec",
    DOORS,
  ),
  entry(
    "nightstand",
    "Criado-mudo",
    "bedroom",
    r(250, 450, 800),
    r(250, 350, 600),
    r(300, 550, 800),
    0,
    "#dcbf9c",
    DRAWER,
  ),
  entry(
    "dresser",
    "Cômoda",
    "bedroom",
    r(500, 1000, 2000),
    r(300, 450, 700),
    r(500, 850, 1300),
    0,
    "#dcbf9c",
    DRAWERS,
  ),
  entry(
    "refrigerator",
    "Geladeira",
    "kitchen",
    r(500, 700, 1000),
    r(550, 720, 900),
    r(800, 1850, 2100),
    0,
    "#c9ccce",
    DOORS,
  ),
  entry(
    "stove",
    "Fogão",
    "kitchen",
    r(450, 550, 1000),
    r(500, 620, 750),
    r(750, 850, 1100),
    0,
    "#c9ccce",
    "forno",
  ),
  entry(
    "cabinet",
    "Armário",
    "kitchen",
    r(300, 800, 3000),
    r(300, 550, 700),
    r(400, 850, 2300),
    0,
    "#eef0ec",
    DOORS,
  ),
  entry(
    "table",
    "Mesa",
    "kitchen",
    r(600, 1200, 3000),
    r(600, 800, 1500),
    r(600, 750, 1100),
    0,
    "#a0785a",
    FIXED,
    true,
  ),
  entry(
    "chair",
    "Cadeira",
    "kitchen",
    r(350, 450, 700),
    r(350, 500, 700),
    r(700, 900, 1200),
    0,
    "#a0785a",
    "assento (encosto atrás)",
  ),
  entry(
    "toilet",
    "Vaso sanitário",
    "bath-laundry",
    r(300, 370, 500),
    r(450, 650, 800),
    r(350, 780, 900),
    0,
    "#f4f4f2",
    "bacia (caixa atrás)",
  ),
  entry(
    "vanity",
    "Gabinete com pia",
    "bath-laundry",
    r(400, 600, 2000),
    r(300, 450, 600),
    r(600, 850, 1000),
    0,
    "#eef0ec",
    DOORS,
  ),
  entry(
    "washing-machine",
    "Máquina de lavar",
    "bath-laundry",
    r(500, 600, 800),
    r(500, 650, 800),
    r(800, 1000, 1200),
    0,
    "#f4f4f2",
    "lado oposto ao painel de comandos",
  ),
  entry(
    "rug",
    "Tapete",
    "decoration",
    r(400, 2000, 5000),
    r(400, 1400, 5000),
    r(5, 10, 50),
    0,
    "#b86b4b",
    FIXED,
    true,
  ),
  entry(
    "plant",
    "Planta",
    "decoration",
    r(100, 400, 1500),
    r(100, 400, 1500),
    r(100, 1200, 2500),
    0,
    "#5f8a4e",
    FIXED,
    true,
  ),
  entry(
    "picture",
    "Quadro",
    "decoration",
    r(100, 600, 3000),
    r(10, 30, 100),
    r(100, 400, 2000),
    1200,
    "#3f6e7a",
    "imagem",
  ),
]);

const BY_ID = new Map<string, FurnitureType>(CATALOG.map((t) => [t.id, t]));

export function isFurnitureTypeId(value: unknown): value is FurnitureTypeId {
  return typeof value === "string" && BY_ID.has(value);
}

export function typeOf(id: FurnitureTypeId): FurnitureType {
  const found = BY_ID.get(id);
  if (found === undefined) throw new Error("Tipo desconhecido.");
  return found;
}
