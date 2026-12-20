import { typeOf, type FurnitureTypeId } from "./catalog.ts";
import type { FurnitureObject } from "./object.ts";

export { dimensionCases, type DimensionCase } from "./dimension-cases.ts";

/**
 * Objetos das fixtures da SPEC-005 (contracts/fixtures.md): só dados, sem importar o editor. As posições e os
 * ambientes esperados foram conferidos à mão contra os polígonos internos da Fixture A e da Casa F, e nunca mudam para
 * acompanhar a saída do código.
 */
export interface FixtureObject {
  readonly object: FurnitureObject;
  /** Identidade do ambiente de referência esperado, ou `null` fora dos ambientes (O2). */
  readonly expectedRoom: string | null;
}

export interface FurnishedFixture {
  /** A casa pública do Geometry Core em que os objetos ficam: a Fixture A (`"A"`) ou a Casa F (`"F"`). */
  readonly base: "A" | "F";
  readonly objects: readonly FixtureObject[];
}

interface Spec {
  readonly type: FurnitureTypeId;
  readonly x: number;
  readonly y: number;
  readonly rotation?: number;
  readonly elevation?: number;
  readonly size?: readonly [number, number, number];
  readonly room: string | null;
  readonly color?: string;
}

function build(specs: readonly Spec[]): readonly FixtureObject[] {
  const seen = new Map<FurnitureTypeId, number>();
  return specs.map((spec, index) => {
    const type = typeOf(spec.type);
    const count = (seen.get(spec.type) ?? 0) + 1;
    seen.set(spec.type, count);
    const [widthMm, depthMm, heightMm] = spec.size ?? [
      type.width.defaultMm,
      type.depth.defaultMm,
      type.height.defaultMm,
    ];
    const origin = spec.size === undefined ? "catalog" : "user";
    const object: FurnitureObject = {
      id: `objeto-${String(index + 1)}`,
      type: type.id,
      typeVersion: type.version,
      name: count === 1 ? type.name : `${type.name} ${String(count)}`,
      widthMm,
      depthMm,
      heightMm,
      sizeOrigin: { width: origin, depth: origin, height: origin },
      position: { xMm: spec.x, yMm: spec.y },
      rotationDeg: spec.rotation ?? 0,
      elevationMm: spec.elevation ?? type.defaultElevationMm,
      ...(spec.color === undefined ? {} : { color: spec.color }),
    };
    return Object.freeze({
      object: Object.freeze(object),
      expectedRoom: spec.room,
    });
  });
}

const fixture = (base: "A" | "F", specs: readonly Spec[]): FurnishedFixture =>
  Object.freeze({ base, objects: Object.freeze(build(specs)) });

/** Um objeto de cada tipo, medidas padrão, sem cruzamento de volumes nem parede atravessada. */
export const furnishedHouse = fixture("F", [
  { type: "sofa", x: 3000, y: 3300, room: "living" },
  { type: "armchair", x: 1000, y: 2500, rotation: 90, room: "living" },
  { type: "tv-stand", x: 3000, y: 300, rotation: 180, room: "living" },
  {
    type: "television",
    x: 3000,
    y: 300,
    rotation: 180,
    elevation: 550,
    room: "living",
  },
  { type: "coffee-table", x: 3000, y: 1800, room: "living" },
  { type: "rug", x: 4800, y: 2000, room: "living" },
  { type: "plant", x: 5600, y: 300, room: "living" },
  {
    type: "picture",
    x: 5880,
    y: 2000,
    rotation: 270,
    elevation: 1200,
    room: "living",
  },
  { type: "bed", x: 8000, y: 2450, room: "bedroom" },
  { type: "nightstand", x: 7000, y: 3200, room: "bedroom" },
  { type: "wardrobe", x: 8000, y: 300, rotation: 180, room: "bedroom" },
  { type: "dresser", x: 9700, y: 1500, rotation: 270, room: "bedroom" },
  { type: "refrigerator", x: 400, y: 5700, room: "kitchen" },
  { type: "stove", x: 1200, y: 5750, room: "kitchen" },
  { type: "cabinet", x: 2100, y: 5800, room: "kitchen" },
  { type: "table", x: 3500, y: 4700, room: "kitchen" },
  { type: "chair", x: 2600, y: 4700, rotation: 90, room: "kitchen" },
  { type: "toilet", x: 9000, y: 5750, room: "bathroom" },
  { type: "vanity", x: 8500, y: 5850, room: "bathroom" },
  { type: "washing-machine", x: 7000, y: 5750, room: "laundry" },
]);

const MIN_AND_MAX: readonly Spec[] = (["min", "max"] as const).flatMap(
  (which) =>
    (
      [
        "sofa",
        "armchair",
        "tv-stand",
        "coffee-table",
        "television",
        "bed",
        "wardrobe",
        "nightstand",
        "dresser",
        "refrigerator",
        "stove",
        "cabinet",
        "table",
        "chair",
        "toilet",
        "vanity",
        "washing-machine",
        "rug",
        "plant",
        "picture",
      ] as const
    ).map((id): Spec => {
      const t = typeOf(id);
      const pick = (r: { minMm: number; maxMm: number }): number =>
        which === "min" ? r.minMm : r.maxMm;
      return {
        type: id,
        x: 2000,
        y: 2500,
        size: [pick(t.width), pick(t.depth), pick(t.height)],
        room: "room",
      };
    }),
);

/** Um de cada tipo nas medidas mínimas e outro nas máximas, com origem "informada". Os volumes se sobrepõem. */
export const customSizes = fixture("A", MIN_AND_MAX);

/** O sofá nos seis giros: 0°, 90°, 180°, 270°, 45° e 359°. */
export const rotations = fixture(
  "A",
  [0, 90, 180, 270, 45, 359].map((rotation): Spec => ({
    type: "sofa",
    x: 2000,
    y: 2500,
    rotation,
    room: "room",
  })),
);

/** Três cadeiras em volta da mesa da cozinha. */
export const sameType = fixture("F", [
  { type: "table", x: 3500, y: 4700, room: "kitchen" },
  { type: "chair", x: 2600, y: 4700, rotation: 90, room: "kitchen" },
  { type: "chair", x: 3500, y: 4050, room: "kitchen" },
  { type: "chair", x: 4400, y: 4700, rotation: 270, room: "kitchen" },
]);

/** Armário com a face de trás em y 6100 e guarda-roupa com a de trás em y 0. */
export const againstWalls = fixture("F", [
  { type: "cabinet", x: 4500, y: 5825, room: "kitchen" },
  { type: "wardrobe", x: 8000, y: 275, rotation: 180, room: "bedroom" },
]);

/** Dois sofás no mesmo ponto e um tapete sob a mesa de centro. */
export const overlapping = fixture("F", [
  { type: "sofa", x: 3000, y: 1900, room: "living" },
  { type: "sofa", x: 3000, y: 1900, room: "living" },
  { type: "coffee-table", x: 3000, y: 1800, room: "living" },
  { type: "rug", x: 3000, y: 1800, room: "living" },
]);

/** Sofá com o centro dentro da parede do meio. */
export const throughWalls = fixture("F", [
  { type: "sofa", x: 5950, y: 2000, room: null },
]);

/** Vaso de planta sobre a mesa e quadro afastado das paredes. */
export const stacked = fixture("F", [
  { type: "table", x: 3500, y: 4700, room: "kitchen" },
  { type: "plant", x: 3500, y: 4700, elevation: 750, room: "kitchen" },
  { type: "picture", x: 3000, y: 1900, elevation: 1200, room: "living" },
]);

/** Sofá com metade fora, sofá longe da casa e sofá junto ao limite do envelope. */
export const outsideRooms = fixture("F", [
  { type: "sofa", x: 5500, y: 2000, room: "living" },
  { type: "sofa", x: -5000, y: -5000, room: null },
  { type: "sofa", x: 90_000, y: 0, room: null },
]);

const TYPES: readonly FurnitureTypeId[] = [
  "sofa",
  "armchair",
  "tv-stand",
  "coffee-table",
  "television",
  "bed",
  "wardrobe",
  "nightstand",
  "dresser",
  "refrigerator",
  "stove",
  "cabinet",
  "table",
  "chair",
  "toilet",
  "vanity",
  "washing-machine",
  "rug",
  "plant",
  "picture",
];

/**
 * Dez de cada tipo nas medidas máximas, em grade toda a mais de 10 m ao norte da casa (y de 10.000 a 86.000, e o centro
 * de nenhum objeto cai em ambiente algum): 200 objetos.
 */
function crowd(total: number): readonly Spec[] {
  return Array.from({ length: total }, (_, index): Spec => {
    const type = typeOf(TYPES[index % TYPES.length] ?? "sofa");
    const slot = Math.floor(index / TYPES.length);
    return {
      type: type.id,
      x: -40_000 + slot * 9000,
      y: 10_000 + (index % TYPES.length) * 4000,
      size: [type.width.maxMm, type.depth.maxMm, type.height.maxMm],
      room: null,
    };
  });
}

/** `MAX_OBJECTS` objetos: dez de cada tipo nas medidas máximas. */
export const atLimit = fixture("F", crowd(200));

/** Um objeto a mais que o limite. */
export const overLimit = fixture("F", crowd(201));
