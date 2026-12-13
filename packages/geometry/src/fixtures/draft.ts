import type { Draft } from "../project/types.ts";
import {
  buildDimension,
  buildOpening,
  buildProject,
  buildRoom,
  buildWall,
} from "./build.ts";

/**
 * Fixture L: rascunho fictício com um problema de cada tipo (FR-134). São três blocos separados, para um não
 * afetar o outro. Todos medem 4,00 × 5,00 m por dentro, com paredes de 150 mm:
 *
 * - `living`, sem nenhum problema: 4,00 × 5,00 = 20,00 m², e 2 × (4,00 + 5,00) = 18,00 m;
 * - `studio`, com um pilar isolado dentro e uma janela que passa do fim da parede: 3.500 + 1.200 = 4.700 mm,
 *   e o eixo tem 4.150 mm;
 * - `porch`, sem a parede norte, com a altura da leste desconhecida e uma cota que não pode ser conferida.
 *
 * Uma porta cita `demolished`, uma parede que não existe. Os valores esperados são feitos à mão: não os
 * copie do código.
 */

export interface DraftFixture {
  readonly draft: Draft;
  readonly expected: {
    /** Um erro por problema: código e entidade, em ordem alfabética. */
    readonly problems: readonly (readonly [code: string, entityId: string])[];
    /** O único ambiente com medidas. */
    readonly measuredRoom: {
      readonly id: string;
      readonly areaMm2: number;
      readonly perimeterMm: number;
    };
    readonly unmeasuredRoomIds: readonly string[];
  };
}

/** Paredes em volta de um vão interno de 4,00 × 5,00 m que começa em `x`. */
const block = (prefix: string, x: number) => [
  buildWall(`${prefix}-south`, [x - 75, -75], [x + 4075, -75], 150),
  buildWall(`${prefix}-east`, [x + 4075, -75], [x + 4075, 5075], 150),
  buildWall(`${prefix}-north`, [x + 4075, 5075], [x - 75, 5075], 150),
  buildWall(`${prefix}-west`, [x - 75, 5075], [x - 75, -75], 150),
];

const { walls, ...rest } = buildProject(
  "fixture-l",
  "Rascunho com problemas",
  [
    ...block("living", 0),
    ...block("studio", 6000),
    buildWall("pillar", [7900, 2500], [8100, 2500], 200),
    ...block("porch", 12_000).filter(({ id }) => id !== "porch-north"),
  ],
  [
    buildRoom("living", "Sala", {
      left: ["living-south", "living-east", "living-north", "living-west"],
    }),
    buildRoom("studio", "Ateliê", {
      left: ["studio-south", "studio-east", "studio-north", "studio-west"],
    }),
    buildRoom("porch", "Varanda", {
      left: ["porch-south", "porch-east", "porch-west"],
    }),
  ],
  [],
  [
    buildOpening("wide-window", "window", "studio-south", {
      offsetMm: 3500,
      widthMm: 1200,
      heightMm: 1000,
      elevationMm: 1000,
    }),
    buildOpening("lost-door", "door", "demolished", {
      offsetMm: 500,
      widthMm: 800,
      heightMm: 2100,
    }),
  ],
);

export const unfinishedHouse: DraftFixture = {
  draft: {
    ...rest,
    kind: "draft",
    walls: walls.map((wall) =>
      wall.id === "porch-east"
        ? { ...wall, height: { value: null, source: null, status: "unknown" } }
        : wall,
    ),
    dimensions: [
      buildDimension("porch-width", "left:porch-west", "left:porch-east", 4000),
    ],
  },
  expected: {
    problems: [
      ["measurement.unknown", "porch-east"],
      ["opening.out_of_bounds", "wide-window"],
      ["reference.not_found", "lost-door"],
      ["room.boundary_open", "porch"],
      ["room.hole_unsupported", "studio"],
    ],
    measuredRoom: {
      id: "living",
      areaMm2: 20_000_000,
      perimeterMm: 18_000,
    },
    unmeasuredRoomIds: ["studio", "porch"],
  },
};
