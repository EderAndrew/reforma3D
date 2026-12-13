import type { OpeningType, Project } from "../project/types.ts";
import {
  buildDimension,
  buildOpening,
  buildProject,
  buildRoom,
  buildVirtualBoundary,
  buildWall,
} from "./build.ts";

/**
 * Fixture F: casa fictícia de um pavimento (FR-131, FR-133), com 10,00 × 6,10 m por dentro das paredes
 * externas. Serve de referência para outros módulos. Os eixos ficam meia espessura para fora das medidas
 * internas, e as paredes externas têm o interior à esquerda.
 *
 * Planta, tabela e contas: specs/002-geometry-core/contracts/fixtures.md. Os valores esperados vêm de lá,
 * feitos à mão: não os copie do código.
 */

export interface ExpectedHouseRoom {
  readonly areaMm2: number;
  /** Total, com parede e virtual. */
  readonly perimeterMm: number;
  readonly virtualPerimeterMm: number;
  /** Das paredes voltadas para o ambiente, com as faces e a ponta livre da divisória. */
  readonly grossAreaMm2: number;
  /** Aberturas descontadas do ambiente. Uma abertura interna é descontada nos dois que ela liga. */
  readonly openingIds: readonly string[];
  readonly openingAreaMm2: number;
  readonly netAreaMm2: number;
}

export interface ReferenceHouse {
  readonly project: Project;
  readonly expected: {
    /** Por ambiente. */
    readonly rooms: Readonly<Record<string, ExpectedHouseRoom>>;
    readonly totalUsableAreaMm2: number;
    /** Por abertura. A área é a do vão, contada uma vez. */
    readonly openings: Readonly<
      Record<string, { readonly type: OpeningType; readonly areaMm2: number }>
    >;
    /** Divisória parcial, já incluída na área bruta do ambiente dela. */
    readonly partition: {
      readonly wallId: string;
      readonly roomId: string;
      /** De cada uma das duas faces. */
      readonly faceAreaMm2: number;
      readonly freeEndAreaMm2: number;
    };
    readonly dimension: { readonly id: string; readonly calculatedMm: number };
  };
}

export const referenceHouse: ReferenceHouse = {
  project: {
    ...buildProject(
      "fixture-f",
      "Residência de referência",
      [
        buildWall("south", [-75, -75], [10_075, -75], 150),
        buildWall("east", [10_075, -75], [10_075, 6175], 150),
        buildWall("north", [10_075, 6175], [-75, 6175], 150),
        buildWall("west", [-75, 6175], [-75, -75], 150),
        buildWall("middle", [5950, -75], [5950, 6175], 100),
        buildWall("bedroom-north", [5950, 3550], [10_075, 3550], 100),
        buildWall("bath-west", [7950, 3550], [7950, 6175], 100),
        buildWall("partition", [1550, -75], [1550, 1200], 100),
      ],
      [
        buildRoom("living", "Sala de estar", {
          left: ["south", "middle", "west", "partition"],
          right: ["partition"],
        }),
        buildRoom("kitchen", "Cozinha", { left: ["middle", "north", "west"] }),
        buildRoom("bedroom", "Quarto", {
          left: ["south", "east"],
          right: ["bedroom-north", "middle"],
        }),
        buildRoom("bathroom", "Banheiro", {
          left: ["bedroom-north", "east", "north"],
          right: ["bath-west"],
        }),
        buildRoom("laundry", "Lavanderia", {
          left: ["bedroom-north", "bath-west", "north"],
          right: ["middle"],
        }),
      ],
      [
        buildVirtualBoundary(
          "living-kitchen",
          [-75, 3800],
          [5950, 3800],
          ["living", "kitchen"],
        ),
      ],
      [
        buildOpening("front-door", "door", "south", {
          offsetMm: 375,
          widthMm: 900,
          heightMm: 2100,
        }),
        buildOpening("living-window", "window", "south", {
          offsetMm: 3075,
          widthMm: 2000,
          heightMm: 1200,
          elevationMm: 900,
        }),
        buildOpening("bedroom-door", "door", "middle", {
          offsetMm: 575,
          widthMm: 800,
          heightMm: 2100,
        }),
        buildOpening("laundry-passage", "passage", "middle", {
          offsetMm: 4075,
          widthMm: 900,
          heightMm: 2100,
        }),
        buildOpening("kitchen-window", "window", "west", {
          offsetMm: 475,
          widthMm: 1200,
          heightMm: 1000,
          elevationMm: 1100,
        }),
        buildOpening("bath-door", "door", "bedroom-north", {
          offsetMm: 2550,
          widthMm: 700,
          heightMm: 2100,
        }),
        buildOpening("service-door", "door", "north", {
          offsetMm: 2775,
          widthMm: 800,
          heightMm: 2100,
        }),
        buildOpening("bedroom-window", "window", "east", {
          offsetMm: 1075,
          widthMm: 1500,
          heightMm: 1200,
          elevationMm: 900,
        }),
        buildOpening("bath-window", "window", "east", {
          offsetMm: 4575,
          widthMm: 600,
          heightMm: 600,
          elevationMm: 1500,
        }),
      ],
    ),
    dimensions: [
      buildDimension("bedroom-width", "right:middle", "left:east", 4000),
    ],
  },
  expected: {
    rooms: {
      living: {
        areaMm2: 22_300_000,
        perimeterMm: 21_800,
        virtualPerimeterMm: 5900,
        grossAreaMm2: 42_930_000,
        openingIds: ["front-door", "living-window", "bedroom-door"],
        openingAreaMm2: 5_970_000,
        netAreaMm2: 36_960_000,
      },
      kitchen: {
        areaMm2: 13_570_000,
        perimeterMm: 16_400,
        virtualPerimeterMm: 5900,
        grossAreaMm2: 28_350_000,
        openingIds: ["kitchen-window", "laundry-passage"],
        openingAreaMm2: 3_090_000,
        netAreaMm2: 25_260_000,
      },
      bedroom: {
        areaMm2: 14_000_000,
        perimeterMm: 15_000,
        virtualPerimeterMm: 0,
        grossAreaMm2: 40_500_000,
        openingIds: ["bedroom-door", "bath-door", "bedroom-window"],
        openingAreaMm2: 4_950_000,
        netAreaMm2: 35_550_000,
      },
      bathroom: {
        areaMm2: 5_000_000,
        perimeterMm: 9000,
        virtualPerimeterMm: 0,
        grossAreaMm2: 24_300_000,
        openingIds: ["bath-door", "bath-window"],
        openingAreaMm2: 1_830_000,
        netAreaMm2: 22_470_000,
      },
      laundry: {
        areaMm2: 4_750_000,
        perimeterMm: 8800,
        virtualPerimeterMm: 0,
        grossAreaMm2: 23_760_000,
        openingIds: ["laundry-passage", "service-door"],
        openingAreaMm2: 3_570_000,
        netAreaMm2: 20_190_000,
      },
    },
    totalUsableAreaMm2: 59_620_000,
    openings: {
      "front-door": { type: "door", areaMm2: 1_890_000 },
      "living-window": { type: "window", areaMm2: 2_400_000 },
      "bedroom-door": { type: "door", areaMm2: 1_680_000 },
      "laundry-passage": { type: "passage", areaMm2: 1_890_000 },
      "kitchen-window": { type: "window", areaMm2: 1_200_000 },
      "bath-door": { type: "door", areaMm2: 1_470_000 },
      "service-door": { type: "door", areaMm2: 1_680_000 },
      "bedroom-window": { type: "window", areaMm2: 1_800_000 },
      "bath-window": { type: "window", areaMm2: 360_000 },
    },
    partition: {
      wallId: "partition",
      roomId: "living",
      faceAreaMm2: 3_240_000,
      freeEndAreaMm2: 270_000,
    },
    dimension: { id: "bedroom-width", calculatedMm: 4000 },
  },
};
