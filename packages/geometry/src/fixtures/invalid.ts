import type { IssueCategory, IssueCode, IssueEntity } from "../issues.ts";
import type { Polygon } from "../math/shapes.ts";
import type { Project } from "../project/types.ts";
import {
  buildDimension,
  buildOpening,
  buildRoom,
  buildVirtualBoundary,
  buildWall,
} from "./build.ts";
import { integratedRooms } from "./integrated.ts";
import { doorAndWindow, passage } from "./openings.ts";
import { rectangularRoom } from "./rooms.ts";

/**
 * Fixture G: um caso por linha da tabela de specs/002-geometry-core/contracts/fixtures.md (FR-132). Cada um
 * parte de uma fixture válida e muda só o necessário, por isso o erro esperado é o único. O `NaN` tem dois
 * casos, em memória e no texto. Os erros esperados vêm dos contratos: não os copie do código.
 */

export interface ExpectedIssue {
  readonly code: IssueCode;
  readonly category: IssueCategory;
  readonly entity: IssueEntity;
  /** Em um erro entre dois itens, o primeiro em ordem alfabética. */
  readonly entityId: string | null;
  /** Só quando o contrato exige, como em todas as ocorrências de um identificador. */
  readonly details?: Readonly<Record<string, readonly string[]>>;
}

export type InvalidCase = {
  readonly name: string;
  readonly expected: ExpectedIssue;
} & (
  | { readonly kind: "project"; readonly input: unknown }
  | { readonly kind: "json"; readonly text: string }
  | { readonly kind: "polygon"; readonly polygon: Polygon }
);

const room = rectangularRoom.project;
const integrated = integratedRooms.project;

const replaceOpening = (project: Project, id: string, changes: object) => ({
  ...project,
  openings: project.openings.map((opening) =>
    opening.id === id ? { ...opening, ...changes } : opening,
  ),
});

const raised = { value: 1000, source: "user", status: "confirmed" };

export const invalidCases: readonly InvalidCase[] = [
  {
    name: "parede de comprimento zero",
    kind: "project",
    input: {
      ...room,
      walls: [...room.walls, buildWall("point", [8000, 0], [8000, 0], 150)],
    },
    expected: {
      code: "wall.too_short",
      category: "geometric",
      entity: "wall",
      entityId: "point",
    },
  },
  {
    name: "duas paredes iguais",
    kind: "project",
    input: {
      ...room,
      walls: [...room.walls, buildWall("copy", [-75, -75], [4075, -75], 150)],
    },
    expected: {
      code: "wall.duplicate",
      category: "geometric",
      entity: "wall",
      entityId: "copy",
    },
  },
  {
    name: "polígono autointersectante, nas primitivas",
    kind: "polygon",
    polygon: [
      { x: 0, y: 0 },
      { x: 4000, y: 5000 },
      { x: 4000, y: 0 },
      { x: 0, y: 5000 },
    ],
    expected: {
      code: "polygon.self_intersecting",
      category: "geometric",
      entity: "primitive",
      entityId: null,
    },
  },
  {
    name: "dois ambientes com as mesmas faces",
    kind: "project",
    input: {
      ...room,
      rooms: [
        ...room.rooms,
        buildRoom("second", "Quarto", {
          left: ["south", "east", "north", "west"],
        }),
      ],
    },
    expected: {
      code: "room.overlap",
      category: "geometric",
      entity: "room",
      entityId: "room",
    },
  },
  {
    // O eixo tem 4.150 mm, e o vão terminaria em 4.300 mm.
    name: "abertura além da parede",
    kind: "project",
    input: {
      ...room,
      openings: [
        buildOpening("door", "door", "south", {
          offsetMm: 3500,
          widthMm: 800,
          heightMm: 2100,
        }),
      ],
    },
    expected: {
      code: "opening.out_of_bounds",
      category: "geometric",
      entity: "opening",
      entityId: "door",
    },
  },
  {
    // A porta vai de 575 a 1.375 mm, até 2.100 mm de altura.
    name: "aberturas sobrepostas",
    kind: "project",
    input: replaceOpening(doorAndWindow.project, "window", { offset: raised }),
    expected: {
      code: "opening.overlap",
      category: "geometric",
      entity: "opening",
      entityId: "door",
    },
  },
  {
    name: "identificador repetido",
    kind: "project",
    input: {
      ...room,
      walls: [
        ...room.walls,
        buildWall("south", [6000, 0], [7000, 0], 150),
        buildWall("south", [6000, 2000], [7000, 2000], 150),
      ],
    },
    expected: {
      code: "entity.duplicate_id",
      category: "structural",
      entity: "wall",
      entityId: "south",
      details: { fields: ["walls[0].id", "walls[4].id", "walls[5].id"] },
    },
  },
  {
    name: "abertura em parede inexistente",
    kind: "project",
    input: replaceOpening(doorAndWindow.project, "door", {
      wallId: "demolished",
    }),
    expected: {
      code: "reference.not_found",
      category: "referential",
      entity: "opening",
      entityId: "door",
    },
  },
  {
    name: "NaN em memória",
    kind: "project",
    input: {
      ...room,
      walls: room.walls.map((wall) =>
        wall.id === "south"
          ? { ...wall, height: { ...wall.height, value: Number.NaN } }
          : wall,
      ),
    },
    expected: {
      code: "number.not_finite",
      category: "structural",
      entity: "wall",
      entityId: "south",
    },
  },
  {
    // Só a primeira altura, a da parede `south`. `JSON.parse` a lê como infinito.
    name: "1e999 no texto",
    kind: "json",
    text: JSON.stringify(room).replace('"value":2700', '"value":1e999'),
    expected: {
      code: "number.not_finite",
      category: "structural",
      entity: "wall",
      entityId: "south",
    },
  },
  {
    name: "schemaVersion 2",
    kind: "project",
    input: { ...room, schemaVersion: 2 },
    expected: {
      code: "schema.unsupported_version",
      category: "structural",
      entity: "project",
      entityId: null,
    },
  },
  {
    // As 4 da fixture e mais 197, em linhas separadas.
    name: "201 paredes",
    kind: "project",
    input: {
      ...room,
      walls: [
        ...room.walls,
        ...Array.from({ length: 197 }, (_, index) =>
          buildWall(
            `extra-${String(index)}`,
            [10_000, index * 400],
            [11_000, index * 400],
            150,
          ),
        ),
      ],
    },
    expected: {
      code: "limit.exceeded",
      category: "limit",
      entity: "project",
      entityId: null,
    },
  },
  {
    name: "limite virtual sobre parede",
    kind: "project",
    input: {
      ...integrated,
      virtualBoundaries: [
        ...integrated.virtualBoundaries,
        buildVirtualBoundary(
          "over-south",
          [500, -75],
          [3000, -75],
          ["living", "kitchen"],
        ),
      ],
    },
    expected: {
      code: "virtual_boundary.overlaps_wall",
      category: "geometric",
      entity: "virtualBoundary",
      entityId: "over-south",
    },
  },
  {
    name: "abertura associada a limite virtual",
    kind: "project",
    input: {
      ...integrated,
      openings: [
        buildOpening("door", "door", "living-kitchen", {
          offsetMm: 1000,
          widthMm: 800,
          heightMm: 2100,
        }),
      ],
    },
    expected: {
      code: "opening.virtual_boundary_host",
      category: "semantic",
      entity: "opening",
      entityId: "door",
    },
  },
  {
    name: "ambiente aberto sem limite virtual",
    kind: "project",
    input: {
      ...room,
      walls: room.walls.filter(({ id }) => id !== "north"),
      rooms: [buildRoom("room", "Sala", { left: ["south", "east", "west"] })],
    },
    expected: {
      code: "room.boundary_open",
      category: "geometric",
      entity: "room",
      entityId: "room",
    },
  },
  {
    name: "cota com parede inexistente",
    kind: "project",
    input: {
      ...room,
      dimensions: [
        buildDimension("width", "left:west", "left:demolished", 4000),
      ],
    },
    expected: {
      code: "reference.not_found",
      category: "referential",
      entity: "dimension",
      entityId: "width",
    },
  },
  {
    name: "parede isolada dentro de ambiente",
    kind: "project",
    input: {
      ...room,
      walls: [
        ...room.walls,
        buildWall("island", [1000, 2500], [3000, 2500], 100),
      ],
    },
    expected: {
      code: "room.hole_unsupported",
      category: "unsupported",
      entity: "room",
      entityId: "room",
    },
  },
  {
    name: "pilar isolado dentro de ambiente",
    kind: "project",
    input: {
      ...room,
      walls: [
        ...room.walls,
        buildWall("pillar", [1900, 2500], [2100, 2500], 200),
      ],
    },
    expected: {
      code: "room.hole_unsupported",
      category: "unsupported",
      entity: "room",
      entityId: "room",
    },
  },
  {
    name: "abertura de tipo desconhecido",
    kind: "project",
    input: replaceOpening(doorAndWindow.project, "door", { type: "portal" }),
    expected: {
      code: "schema.invalid_value",
      category: "structural",
      entity: "opening",
      entityId: "door",
    },
  },
  {
    name: "porta com elevação de 1,00 m",
    kind: "project",
    input: replaceOpening(doorAndWindow.project, "door", { elevation: raised }),
    expected: {
      code: "opening.elevation_not_zero",
      category: "semantic",
      entity: "opening",
      entityId: "door",
    },
  },
  {
    name: "passagem com elevação de 1,00 m",
    kind: "project",
    input: replaceOpening(passage.project, "passage", { elevation: raised }),
    expected: {
      code: "opening.elevation_not_zero",
      category: "semantic",
      entity: "opening",
      entityId: "passage",
    },
  },
];
