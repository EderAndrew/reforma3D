import type { Project, WallSide } from "../project/types.ts";
import { buildOpening, buildProject, buildRoom, buildWall } from "./build.ts";

/**
 * Fixtures E e K, com plantas fictícias (FR-133). As duas usam o ambiente de 4,00 × 5,00 m da Fixture A e
 * põem as aberturas na parede `south`, cuja face interna mede 4,00 × 2,70 m. O eixo começa 75 mm antes da
 * face, por isso a face interna vai de 75 a 4.075 mm ao longo do eixo. As posições são escolha da
 * fixture. Os valores esperados vêm das contas feitas à mão no FR-130 da spec: não os copie do código.
 */

export interface ExpectedOpeningFace {
  /** A face medida. */
  readonly wallId: string;
  readonly side: WallSide;
  readonly grossAreaMm2: number;
  /** Por abertura. */
  readonly openingAreasMm2: Readonly<Record<string, number>>;
  readonly netAreaMm2: number;
  readonly doorCount: number;
}

export interface OpeningsFixture {
  readonly project: Project;
  readonly expected: ExpectedOpeningFace;
}

const walls = [
  buildWall("south", [-75, -75], [4075, -75], 150),
  buildWall("east", [4075, -75], [4075, 5075], 150),
  buildWall("north", [4075, 5075], [-75, 5075], 150),
  buildWall("west", [-75, 5075], [-75, -75], 150),
];

const rooms = [
  buildRoom("room", "Sala", { left: ["south", "east", "north", "west"] }),
];

/** Fixture E: porta de 0,80 × 2,10 m e janela de 1,20 × 1,00 m na mesma face. */
export const doorAndWindow: OpeningsFixture = {
  project: buildProject(
    "fixture-e",
    "Porta e janela",
    walls,
    rooms,
    [],
    [
      buildOpening("door", "door", "south", {
        offsetMm: 575,
        widthMm: 800,
        heightMm: 2100,
      }),
      buildOpening("window", "window", "south", {
        offsetMm: 2275,
        widthMm: 1200,
        heightMm: 1000,
        elevationMm: 1000,
      }),
    ],
  ),
  expected: {
    wallId: "south",
    side: "left",
    grossAreaMm2: 10_800_000,
    openingAreasMm2: { door: 1_680_000, window: 1_200_000 },
    netAreaMm2: 7_920_000,
    doorCount: 1,
  },
};

/** Fixture K: passagem de 0,90 × 2,10 m. Não é porta. */
export const passage: OpeningsFixture = {
  project: buildProject(
    "fixture-k",
    "Passagem",
    walls,
    rooms,
    [],
    [
      buildOpening("passage", "passage", "south", {
        offsetMm: 1675,
        widthMm: 900,
        heightMm: 2100,
      }),
    ],
  ),
  expected: {
    wallId: "south",
    side: "left",
    grossAreaMm2: 10_800_000,
    openingAreasMm2: { passage: 1_890_000 },
    netAreaMm2: 8_910_000,
    doorCount: 0,
  },
};
