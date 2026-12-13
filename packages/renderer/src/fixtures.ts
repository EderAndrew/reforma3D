import { rectangularRoom } from "@repo/geometry/fixtures/rooms";
import type {
  Opening,
  OpeningType,
  Project,
  Wall,
} from "@repo/geometry/project";

/**
 * Fixtures gráficas M a Q (FR-171). Os valores esperados são os de
 * specs/003-procedural-3d-rendering/contracts/fixtures.md, feitos à mão: não os copie do código. Plantas
 * fictícias, em mm, com os pontos no eixo. Altura de 2.700 mm e base zero, salvo indicação.
 */

export interface GraphicFixture<Expected> {
  readonly project: Project;
  readonly expected: Expected;
}

const confirmed = <Value>(value: Value) =>
  ({ value, source: "user", status: "confirmed" }) as const;

interface WallInput {
  readonly start: readonly [x: number, y: number];
  readonly end: readonly [x: number, y: number];
  readonly thicknessMm: number;
  readonly heightMm?: number;
  readonly baseElevationMm?: number;
}

const wall = (
  id: string,
  { start, end, thicknessMm, heightMm = 2700, baseElevationMm = 0 }: WallInput,
): Wall => ({
  id,
  start: confirmed({ x: start[0], y: start[1] }),
  end: confirmed({ x: end[0], y: end[1] }),
  thickness: confirmed(thicknessMm),
  height: confirmed(heightMm),
  baseElevation: confirmed(baseElevationMm),
});

interface OpeningInput {
  readonly offsetMm: number;
  readonly widthMm: number;
  readonly heightMm: number;
  readonly elevationMm: number;
}

const opening = (
  id: string,
  type: OpeningType,
  wallId: string,
  { offsetMm, widthMm, heightMm, elevationMm }: OpeningInput,
): Opening => ({
  id,
  type,
  wallId,
  offset: confirmed(offsetMm),
  width: confirmed(widthMm),
  height: confirmed(heightMm),
  elevation: confirmed(elevationMm),
});

const project = (
  id: string,
  name: string,
  walls: readonly Wall[],
  openings: readonly Opening[] = [],
): Project => ({
  schemaVersion: 1,
  kind: "project",
  id,
  name,
  unit: "mm",
  walls,
  rooms: [],
  openings,
  virtualBoundaries: [],
  dimensions: [],
});

/** M: junção em cruz. `a` é mais grossa e fica com o miolo. */
export const crossingWalls: GraphicFixture<{
  readonly bodiesByWall: Readonly<Record<string, number>>;
  readonly bodyAreasM2: Readonly<Record<string, readonly number[]>>;
  readonly planAreaM2: number;
  readonly volumeM3: number;
  /** Faces 2 × 3,90 + 2 × 3,85 e pontas 2 × 0,15 + 2 × 0,10, somando 16,00 m, vezes 2,70 m. */
  readonly surfaceAreaM2: number;
}> = {
  project: project("fixture-m", "Junção em cruz", [
    wall("a", { start: [-2000, 0], end: [2000, 0], thicknessMm: 150 }),
    wall("b", { start: [0, -2000], end: [0, 2000], thicknessMm: 100 }),
  ]),
  expected: {
    bodiesByWall: { a: 1, b: 2 },
    bodyAreasM2: { a: [0.6], b: [0.1925, 0.1925] },
    planAreaM2: 0.985,
    volumeM3: 2.6595,
    surfaceAreaM2: 43.2,
  },
};

/** N: um T com o ramo de 2,000 − 0,075 = 1,925 m. A parede mais alta fica exposta acima da outra. */
export interface HeightsExpected {
  /** Parede com a parte exposta acima da vizinha. */
  readonly exposedWallId: string;
  readonly exposedAreaM2: number;
  readonly volumeM3: number;
}

const tee = (id: string, hostHeightMm: number, branchHeightMm: number) =>
  project(id, "Alturas diferentes em um T", [
    wall("host", {
      start: [0, 0],
      end: [4000, 0],
      thicknessMm: 150,
      heightMm: hostHeightMm,
    }),
    wall("branch", {
      start: [2000, 0],
      end: [2000, 2000],
      thicknessMm: 100,
      heightMm: branchHeightMm,
    }),
  ]);

/** 0,10 × (2,70 − 1,00) = 0,17 m² no ramo. 0,60 × 1,00 + 0,1925 × 2,70 = 1,11975 m³. */
export const lowHostTallBranch: GraphicFixture<HeightsExpected> = {
  project: tee("fixture-n-low-host", 1000, 2700),
  expected: { exposedWallId: "branch", exposedAreaM2: 0.17, volumeM3: 1.11975 },
};

/** 0,10 × 1,70 = 0,17 m² no passante. 0,60 × 2,70 + 0,1925 × 1,00 = 1,8125 m³. */
export const tallHostLowBranch: GraphicFixture<HeightsExpected> = {
  project: tee("fixture-n-tall-host", 2700, 1000),
  expected: { exposedWallId: "host", exposedAreaM2: 0.17, volumeM3: 1.8125 },
};

/** O: parede com base elevada e uma janela. */
export const raisedWall: GraphicFixture<{
  readonly wallElevationsM: readonly [bottom: number, top: number];
  readonly windowElevationsM: readonly [bottom: number, top: number];
  /** 3,00 × 0,15, desenhada. */
  readonly bottomAreaM2: number;
  /** 0,45 × 1,00 − 0,60 × 0,40 × 0,15. */
  readonly volumeM3: number;
}> = {
  project: project(
    "fixture-o",
    "Base elevada",
    [
      wall("raised", {
        start: [0, 0],
        end: [3000, 0],
        thicknessMm: 150,
        heightMm: 1000,
        baseElevationMm: 500,
      }),
    ],
    [
      opening("window", "window", "raised", {
        offsetMm: 1000,
        widthMm: 600,
        heightMm: 400,
        elevationMm: 300,
      }),
    ],
  ),
  expected: {
    wallElevationsM: [0.5, 1.5],
    windowElevationsM: [0.8, 1.2],
    bottomAreaM2: 0.45,
    volumeM3: 0.414,
  },
};

const { project: fixtureA } = rectangularRoom;

/** P: a Fixture A com a espessura da parede leste inferida e não confirmada, com o mesmo valor. */
export const unconfirmedRoom: GraphicFixture<{
  readonly kind: "ready";
  readonly hasUnconfirmed: boolean;
  readonly hasInconsistency: boolean;
  readonly roomId: string;
  readonly areaM2: number;
  readonly isConfirmed: boolean;
}> = {
  project: {
    ...fixtureA,
    id: "fixture-p",
    name: "Medida não confirmada",
    walls: fixtureA.walls.map((item) =>
      item.id === "east"
        ? {
            ...item,
            thickness: {
              value: item.thickness.value,
              source: "inferred",
              status: "unconfirmed",
            },
          }
        : item,
    ),
  },
  expected: {
    kind: "ready",
    hasUnconfirmed: true,
    hasInconsistency: false,
    roomId: "room",
    areaM2: 20,
    isConfirmed: false,
  },
};

/** Q: duas janelas empilhadas e uma passagem da altura total. */
export const stackedOpenings: GraphicFixture<{
  /** De 0,20 + 0,80 a 1,60. */
  readonly stripBetweenWindowsM: readonly [bottom: number, top: number];
  /** 10,80 − 0,80 − 0,60 − 2,16. */
  readonly netAreaPerFaceM2: number;
  /** 7,24 × 0,15. */
  readonly volumeM3: number;
  /** (4,00 − 0,80) × 0,15. */
  readonly topAreaM2: number;
  readonly topParts: number;
}> = {
  project: project(
    "fixture-q",
    "Aberturas empilhadas",
    [wall("stacked", { start: [0, 0], end: [4000, 0], thicknessMm: 150 })],
    [
      opening("lower", "window", "stacked", {
        offsetMm: 1000,
        widthMm: 1000,
        heightMm: 800,
        elevationMm: 200,
      }),
      opening("upper", "window", "stacked", {
        offsetMm: 1000,
        widthMm: 1000,
        heightMm: 600,
        elevationMm: 1600,
      }),
      opening("full", "passage", "stacked", {
        offsetMm: 2500,
        widthMm: 800,
        heightMm: 2700,
        elevationMm: 0,
      }),
    ],
  ),
  expected: {
    stripBetweenWindowsM: [1, 1.6],
    netAreaPerFaceM2: 7.24,
    volumeM3: 1.086,
    topAreaM2: 0.48,
    topParts: 2,
  },
};
