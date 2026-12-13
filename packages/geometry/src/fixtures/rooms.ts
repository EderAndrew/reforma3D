import type { Project } from "../project/types.ts";
import { buildProject, buildRoom, buildWall } from "./build.ts";

/**
 * Fixtures A a D, com plantas fictícias (FR-133). Os eixos ficam meia espessura para fora das medidas
 * internas, e as paredes externas têm o interior à esquerda. Os valores esperados vêm das contas feitas
 * à mão no FR-130 da spec: não os copie do código.
 */

export interface ExpectedRoom {
  readonly areaMm2: number;
  readonly perimeterMm: number;
}

export interface RoomsFixture {
  readonly project: Project;
  /** Por ambiente. */
  readonly expected: Readonly<Record<string, ExpectedRoom>>;
}

/** Fixture A: 4,00 × 5,00 m, paredes de 150 mm. */
export const rectangularRoom: RoomsFixture = {
  project: buildProject(
    "fixture-a",
    "Ambiente retangular",
    [
      buildWall("south", [-75, -75], [4075, -75], 150),
      buildWall("east", [4075, -75], [4075, 5075], 150),
      buildWall("north", [4075, 5075], [-75, 5075], 150),
      buildWall("west", [-75, 5075], [-75, -75], 150),
    ],
    [buildRoom("room", "Sala", { left: ["south", "east", "north", "west"] })],
  ),
  expected: { room: { areaMm2: 20_000_000, perimeterMm: 18_000 } },
};

/** Fixture B: 3,00 × 4,00 m e 2,50 × 4,00 m, com uma parede de 100 mm entre eles. */
export const adjacentRooms: RoomsFixture = {
  project: buildProject(
    "fixture-b",
    "Ambientes adjacentes",
    [
      buildWall("south", [-75, -75], [5675, -75], 150),
      buildWall("east", [5675, -75], [5675, 4075], 150),
      buildWall("north", [5675, 4075], [-75, 4075], 150),
      buildWall("west", [-75, 4075], [-75, -75], 150),
      buildWall("shared", [3050, -75], [3050, 4075], 100),
    ],
    [
      buildRoom("larger", "Sala", {
        left: ["south", "shared", "north", "west"],
      }),
      buildRoom("smaller", "Quarto", {
        left: ["south", "east", "north"],
        right: ["shared"],
      }),
    ],
  ),
  expected: {
    larger: { areaMm2: 12_000_000, perimeterMm: 14_000 },
    smaller: { areaMm2: 10_000_000, perimeterMm: 13_000 },
  },
};

/** Fixture C: L de 5,00 × 4,00 m sem um canto de 2,00 × 2,00 m, paredes de 150 mm. */
export const lShapedRoom: RoomsFixture = {
  project: buildProject(
    "fixture-c",
    "Ambiente em L",
    [
      buildWall("south", [-75, -75], [5075, -75], 150),
      buildWall("east", [5075, -75], [5075, 2075], 150),
      buildWall("inner-north", [5075, 2075], [3075, 2075], 150),
      buildWall("inner-east", [3075, 2075], [3075, 4075], 150),
      buildWall("north", [3075, 4075], [-75, 4075], 150),
      buildWall("west", [-75, 4075], [-75, -75], 150),
    ],
    [
      buildRoom("room", "Sala", {
        left: ["south", "east", "inner-north", "inner-east", "north", "west"],
      }),
    ],
  ),
  expected: { room: { areaMm2: 16_000_000, perimeterMm: 18_000 } },
};

/**
 * Fixture D: 5,00 × 6,00 m com um canto cortado por uma diagonal de catetos 3,00 e 4,00 m, paredes de
 * 150 mm. A face interna da diagonal é 4x + 3y = 26000. O eixo, 75 mm para fora, é 4x + 3y = 26375, que
 * encontra x = 5075 em y = 2025 e y = 6075 em x = 2037,5.
 */
export const diagonalRoom: RoomsFixture = {
  project: buildProject(
    "fixture-d",
    "Ambiente com parede diagonal",
    [
      buildWall("south", [-75, -75], [5075, -75], 150),
      buildWall("east", [5075, -75], [5075, 2025], 150),
      buildWall("diagonal", [5075, 2025], [2037.5, 6075], 150),
      buildWall("north", [2037.5, 6075], [-75, 6075], 150),
      buildWall("west", [-75, 6075], [-75, -75], 150),
    ],
    [
      buildRoom("room", "Sala", {
        left: ["south", "east", "diagonal", "north", "west"],
      }),
    ],
  ),
  expected: { room: { areaMm2: 24_000_000, perimeterMm: 20_000 } },
};
