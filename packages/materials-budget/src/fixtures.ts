import { dimensionedRoom } from "@repo/geometry/fixtures/dimensions";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { partitionedRoom } from "@repo/geometry/fixtures/integrated";
import { lShapedRoom, rectangularRoom } from "@repo/geometry/fixtures/rooms";
import type { Project } from "@repo/geometry/project";
import type { Paint, StretchRef } from "./budget.ts";

/**
 * Casos de contracts/fixtures.md, congelados em 2026-12-26. Os valores esperados vêm do contrato, feitos à mão:
 * nunca os copie do código, nem os mude para combinar com ele.
 */

/* Materiais */

/** 10 m²/L por demão, 2 demãos, 10%, lata de 3,6 L, R$ 95,00. */
export const paintA: Paint = {
  id: "material-1",
  type: "paint",
  name: "Tinta A",
  yieldMm2: 10_000_000,
  yieldPer: "liter",
  yieldBasis: "coat",
  coats: 2,
  contentMl: 3_600,
  marginPerMille: 100,
  priceCents: 9_500,
};

/** A4: acabada, 35 m² por lata, 10%, sem volume. */
export const paintByPackage: Paint = {
  id: "material-2",
  type: "paint",
  name: "Tinta acabada",
  yieldMm2: 35_000_000,
  yieldPer: "package",
  yieldBasis: "finished",
  marginPerMille: 100,
  priceCents: 9_500,
};

/* Casas */

const stretch = (
  wallId: string,
  side: "left" | "right",
  roomId: string | null,
): StretchRef => ({ wallId, side, roomId });

/** Os trechos internos da sala e da cozinha da Casa F. */
export const LIVING_STRETCHES: readonly StretchRef[] = [
  stretch("south", "left", "living"),
  stretch("west", "left", "living"),
  stretch("middle", "left", "living"),
  stretch("partition", "left", "living"),
  stretch("partition", "right", "living"),
];
export const KITCHEN_STRETCHES: readonly StretchRef[] = [
  stretch("north", "left", "kitchen"),
  stretch("west", "left", "kitchen"),
  stretch("middle", "left", "kitchen"),
];

/** Medidas da Casa F, paredes com 2,70 m. */
export const HOUSE_F_AREAS = {
  southLiving: { gross: 15_660_000, openings: 4_290_000, net: 11_370_000 },
  westLiving: { gross: 10_260_000, openings: 0, net: 10_260_000 },
  middleLiving: { gross: 10_260_000, openings: 1_680_000, net: 8_580_000 },
  partitionFace: 3_240_000,
  partitionEnd: 270_000,
  living: { gross: 42_930_000, openings: 5_970_000, net: 36_960_000 },
  kitchen: { gross: 28_350_000, openings: 3_090_000, net: 25_260_000 },
} as const;

/** A1 e A2 pedem 32 m²: a Fixture A com 4,00 × 4,00 m e paredes de 2,00 m. */
export const squareRoom: Project = {
  ...rectangularRoom.project,
  walls: rectangularRoom.project.walls.map((wall) => ({
    ...wall,
    start: {
      ...wall.start,
      value: {
        x: wall.start.value.x,
        y: Math.min(wall.start.value.y, 4_075),
      },
    },
    end: {
      ...wall.end,
      value: { x: wall.end.value.x, y: Math.min(wall.end.value.y, 4_075) },
    },
    height: { ...wall.height, value: 2_000 },
  })),
};

/** B11: a Fixture A com a parede norte a 3,50 m. */
export const tallNorthWall: Project = {
  ...rectangularRoom.project,
  walls: rectangularRoom.project.walls.map((wall) =>
    wall.id === "north"
      ? { ...wall, height: { ...wall.height, value: 3_500 } }
      : wall,
  ),
};

/** B9: divisória de 1,15 m seguida de um limite virtual, entre dois ambientes. */
export const splitByPartition: Project = (() => {
  const confirmed = <Value>(value: Value) =>
    ({ value, source: "user", status: "confirmed" }) as const;
  const face = (side: "left" | "right", wallId: string) => ({ wallId, side });
  const { project } = partitionedRoom;
  return {
    ...project,
    walls: project.walls.map((wall) =>
      wall.id === "partition"
        ? { ...wall, end: confirmed({ x: 2_500, y: 1_150 }) }
        : wall,
    ),
    rooms: [
      {
        id: "west-room",
        name: "Sala",
        walls: [
          face("left", "south"),
          face("left", "north"),
          face("left", "west"),
          face("left", "partition"),
        ],
      },
      {
        id: "east-room",
        name: "Quarto",
        walls: [
          face("left", "south"),
          face("left", "east"),
          face("left", "north"),
          face("right", "partition"),
        ],
      },
    ],
    virtualBoundaries: [
      {
        id: "west-east",
        start: confirmed({ x: 2_500, y: 1_150 }),
        end: confirmed({ x: 2_500, y: 4_075 }),
        roomIds: ["west-room", "east-room"],
      },
    ],
  };
})();

export const HOUSES = {
  houseF: referenceHouse.project,
  square: squareRoom,
  lShaped: lShapedRoom.project,
  rectangular: rectangularRoom.project,
  tallNorthWall,
  splitByPartition,
  dimensioned: dimensionedRoom.project,
} as const;

/* A — Pintura simples. `liters` são os necessários, já com a margem. */

export const CASE_A = {
  a1: {
    areaMm2: 32_000_000,
    consumedLiters: 6.4,
    liters: 7.04,
    packages: 2,
    purchasedLiters: 7.2,
    leftoverLiters: 0.16,
    costCents: 19_000,
  },
  a2: { areaMm2: 32_000_000, packages: 2, leftoverLiters: 0.8 },
  a3: {
    areaMm2: 25_260_000,
    consumedLiters: 2.526,
    liters: 2.7786,
    packages: 1,
    leftoverLiters: 0.8214,
    costCents: 9_500,
  },
  a4: { areaMm2: 62_220_000, packages: 2 },
  a5: { areaMm2: 62_220_000, packages: 4 },
} as const;

/* B — Pintura com aberturas e lados, com a Tinta A. */

export interface PaintCase {
  readonly house: keyof typeof HOUSES;
  readonly stretches: readonly StretchRef[];
  readonly areaMm2: number;
  readonly liters?: number;
  readonly packages?: number;
  readonly leftoverLiters?: number;
  readonly costCents?: number;
  /** Área das pontas livres ditas como não contadas. */
  readonly leftOutMm2: number;
}

const roomStretches = (
  roomId: string,
  ...wallIds: readonly string[]
): StretchRef[] => wallIds.map((wallId) => stretch(wallId, "left", roomId));

const RECTANGLE = roomStretches("room", "south", "east", "north", "west");

export const CASE_B = {
  b1: {
    house: "houseF",
    stretches: LIVING_STRETCHES,
    areaMm2: 36_960_000,
    liters: 8.1312,
    packages: 3,
    leftoverLiters: 2.6688,
    costCents: 28_500,
    leftOutMm2: 0,
  },
  b2: {
    house: "houseF",
    stretches: [stretch("south", "left", "living")],
    areaMm2: 11_370_000,
    liters: 2.5014,
    packages: 1,
    leftOutMm2: 0,
  },
  b3: {
    house: "houseF",
    stretches: [stretch("middle", "left", "living")],
    areaMm2: 8_580_000,
    liters: 1.8876,
    packages: 1,
    leftOutMm2: 0,
  },
  b4: {
    house: "houseF",
    stretches: [stretch("middle", "right", "bedroom")],
    areaMm2: 7_770_000,
    liters: 1.7094,
    packages: 1,
    leftOutMm2: 0,
  },
  b5: {
    house: "houseF",
    stretches: [
      stretch("partition", "left", "living"),
      stretch("partition", "right", "living"),
    ],
    areaMm2: 6_750_000,
    leftOutMm2: 0,
  },
  b6: {
    house: "houseF",
    stretches: [stretch("partition", "left", "living")],
    areaMm2: 3_240_000,
    leftOutMm2: 270_000,
  },
  b8: {
    house: "houseF",
    stretches: [stretch("south", "right", null)],
    areaMm2: 23_520_000,
    liters: 5.1744,
    packages: 2,
    leftOutMm2: 0,
  },
  b9: {
    house: "splitByPartition",
    stretches: [
      stretch("partition", "left", "west-room"),
      stretch("partition", "right", "east-room"),
    ],
    areaMm2: 6_480_000,
    leftOutMm2: 0,
  },
  b10: {
    house: "lShaped",
    stretches: roomStretches(
      "room",
      "south",
      "east",
      "inner-north",
      "inner-east",
      "north",
      "west",
    ),
    areaMm2: 48_600_000,
    liters: 10.692,
    packages: 3,
    leftoverLiters: 0.108,
    costCents: 28_500,
    leftOutMm2: 0,
  },
  b11: {
    house: "tallNorthWall",
    stretches: RECTANGLE,
    areaMm2: 51_800_000,
    liters: 11.396,
    packages: 4,
    leftoverLiters: 3.004,
    costCents: 38_000,
    leftOutMm2: 0,
  },
} as const satisfies Record<string, PaintCase>;

/** B9: a parte de cada ambiente, a face e a metade da ponta. */
export const CASE_B9_PER_ROOM = { face: 3_105_000, halfEnd: 135_000 } as const;

/* E — Consolidação e divisão. */

export const CASE_E = {
  e1: {
    liters: 13.6884,
    packages: 4,
    leftoverLiters: 0.7116,
    costCents: 38_000,
    split: { living: 22_573, kitchen: 15_427 },
  },
  e2: { living: 3, kitchen: 2 },
  e3: { totalCents: 10_000, split: [3_334, 3_333, 3_333] },
  e4: { packages: 1, split: [6_333, 3_167] },
  e5: {
    areaMm2: 60_480_000,
    liters: 13.3056,
    packages: 4,
    costCents: 38_000,
    split: { living: 23_222, outside: 14_778 },
  },
  e6: { costCents: 153_000, split: { living: 95_118, kitchen: 57_882 } },
} as const;

/* J — Precisão. Bases em mm² ou mm. */

export const CASE_J = {
  /** C2: quarto de 14 m², caixa de 2,2 m², 10%: 7 caixas. */
  roomBase: 14_000_000,
  j1: { extraMm2: 1, packages: 7 },
  j2: { extraMm2: 2, packages: 8 },
  j3: { extraMm2: -2, packages: 7 },
  j5: { totalCents: 1_000_019_989_999_800 },
  j6: { packages: 100_001 },
  j8: { base: 4_000_000 / 3, times: 3, packages: 2 },
  j9: { baseMm: 4_800, pieceMm: 2_400, packages: [2, 2, 3] },
  j10: {
    baseMm2: 1.2e12,
    coverageMm2: 1e9,
    packages: [1_200, 1_200, 1_201],
  },
  j11: { baseMm2: 1e11, coverageMm2: 1e6, packages: 100_000 },
  j12: { bases: [1, 2], packages: 1 },
  j14: { totalCents: 10_001, split: { room: 5_001, outside: 5_000 } },
  j16: { split: [0, 0] },
} as const;
