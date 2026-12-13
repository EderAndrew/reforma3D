import { dimensionedRoom } from "@repo/geometry/fixtures/dimensions";
import { unfinishedHouse } from "@repo/geometry/fixtures/draft";
import {
  integratedRooms,
  partitionedRoom,
} from "@repo/geometry/fixtures/integrated";
import { invalidCases } from "@repo/geometry/fixtures/invalid";
import { doorAndWindow, passage } from "@repo/geometry/fixtures/openings";
import {
  adjacentRooms,
  diagonalRoom,
  lShapedRoom,
  rectangularRoom,
} from "@repo/geometry/fixtures/rooms";
import {
  crossingWalls,
  lowHostTallBranch,
  raisedWall,
  stackedOpenings,
  tallHostLowBranch,
  unconfirmedRoom,
} from "@repo/renderer/fixtures";

import { defaultProject, type VerificationProject } from "./default-project";

/** TEMPORÁRIO: casas de teste da região "Verificação" (FR-162, P-07). Nada fora desta pasta depende delas (FR-165). */

const named = (
  id: string,
  { project }: { readonly project: { readonly name: string } },
  name = project.name,
): VerificationProject => ({ id, label: `${id}: ${name}`, project });

/** A Fixture P com as cotas da I e mais uma, certa, que contradiz a de 5,05 m: os dois avisos de uma vez. */
const bothProblems = {
  ...unconfirmedRoom.project,
  id: "verification-both-problems",
  name: "Os dois problemas",
  dimensions: [
    ...dimensionedRoom.project.dimensions,
    ...dimensionedRoom.project.dimensions
      .filter(({ id }) => id === "length")
      .map((dimension) => ({ ...dimension, id: "length-again", value: 5000 })),
  ],
};

const room = rectangularRoom.project;

const emptyHouse = {
  ...room,
  id: "verification-empty",
  name: "Casa sem paredes",
  walls: [],
  rooms: [],
};

/** Nenhuma altura é conhecida. */
const missingHeights = {
  ...room,
  id: "verification-incomplete",
  name: "Casa sem as alturas",
  walls: room.walls.map((wall) => ({
    ...wall,
    height: { value: null, source: null, status: "unknown" },
  })),
};

/** As 20 entradas da Fixture G que são projetos. O polígono solto não é um. */
const invalidProjects = invalidCases
  .flatMap((item) =>
    item.kind === "polygon"
      ? []
      : {
          name: item.name,
          // `unknown`: o texto com `1e999` vira infinito, como em um arquivo aberto de fora.
          project: (item.kind === "json"
            ? JSON.parse(item.text)
            : item.input) as unknown,
        },
  )
  .map(({ name, project }, index) => {
    const id = `G${String(index + 1)}`;
    return { id, label: `${id}: ${name}`, project };
  });

export const VERIFICATION_GROUPS: readonly {
  readonly label: string;
  readonly projects: readonly VerificationProject[];
}[] = [
  {
    label: "Aparecem em 3D",
    projects: [
      defaultProject,
      named("A", rectangularRoom),
      named("B", adjacentRooms),
      named("C", lShapedRoom),
      named("D", diagonalRoom),
      named("E", doorAndWindow),
      named("H", integratedRooms),
      named("I", dimensionedRoom, "Medida diferente do desenho"),
      named("J", partitionedRoom),
      named("K", passage),
      named("M", crossingWalls),
      named("N1", lowHostTallBranch),
      named("N2", tallHostLowBranch),
      named("O", raisedWall),
      named("P", unconfirmedRoom),
      named("Q", stackedOpenings),
      named("I e P", { project: bothProblems }),
    ],
  },
  {
    label: "Ainda sem casa para mostrar",
    projects: [
      named("Vazia", { project: emptyHouse }),
      named("Incompleta", { project: missingHeights }),
      {
        id: "L",
        label: "L: Rascunho com problemas",
        project: unfinishedHouse.draft,
      },
    ],
  },
  { label: "Com problemas", projects: invalidProjects },
];
