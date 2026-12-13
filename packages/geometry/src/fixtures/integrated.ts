import type { Project } from "../project/types.ts";
import {
  buildProject,
  buildRoom,
  buildVirtualBoundary,
  buildWall,
} from "./build.ts";

/**
 * Fixtures H e J, com plantas fictícias (FR-133). Os eixos ficam meia espessura para fora das medidas
 * internas, e as paredes externas têm o interior à esquerda. Os valores esperados vêm das contas feitas
 * à mão no FR-130 da spec: não os copie do código.
 */

export interface ExpectedIntegratedRoom {
  readonly areaMm2: number;
  /** Total, com parede e virtual. */
  readonly perimeterMm: number;
  readonly virtualPerimeterMm: number;
}

export interface IntegratedFixture {
  readonly project: Project;
  /** Por ambiente. */
  readonly expected: Readonly<Record<string, ExpectedIntegratedRoom>>;
}

/** Fixture H: 6,00 × 4,00 m, com sala de 3,50 m e cozinha de 2,50 m separadas por um limite virtual. */
export const integratedRooms: IntegratedFixture = {
  project: buildProject(
    "fixture-h",
    "Sala e cozinha integradas",
    [
      buildWall("south", [-75, -75], [6075, -75], 150),
      buildWall("east", [6075, -75], [6075, 4075], 150),
      buildWall("north", [6075, 4075], [-75, 4075], 150),
      buildWall("west", [-75, 4075], [-75, -75], 150),
    ],
    [
      buildRoom("living", "Sala", { left: ["south", "north", "west"] }),
      buildRoom("kitchen", "Cozinha", { left: ["south", "east", "north"] }),
    ],
    [
      buildVirtualBoundary(
        "living-kitchen",
        [3500, -75],
        [3500, 4075],
        ["living", "kitchen"],
      ),
    ],
  ),
  expected: {
    living: {
      areaMm2: 14_000_000,
      perimeterMm: 15_000,
      virtualPerimeterMm: 4000,
    },
    kitchen: {
      areaMm2: 10_000_000,
      perimeterMm: 13_000,
      virtualPerimeterMm: 4000,
    },
  },
};

/** Fixture J: 5,00 × 4,00 m, com uma divisória de 100 mm que avança 2,00 m a partir do meio da parede sul. */
export const partitionedRoom: IntegratedFixture = {
  project: buildProject(
    "fixture-j",
    "Ambiente com divisória",
    [
      buildWall("south", [-75, -75], [5075, -75], 150),
      buildWall("east", [5075, -75], [5075, 4075], 150),
      buildWall("north", [5075, 4075], [-75, 4075], 150),
      buildWall("west", [-75, 4075], [-75, -75], 150),
      buildWall("partition", [2500, -75], [2500, 2000], 100),
    ],
    [
      buildRoom("room", "Sala", {
        left: ["south", "east", "north", "west", "partition"],
        right: ["partition"],
      }),
    ],
  ),
  expected: {
    room: { areaMm2: 19_800_000, perimeterMm: 22_000, virtualPerimeterMm: 0 },
  },
};
