import { describe, expect, it } from "vitest";
import { referenceHouse } from "../fixtures/reference-house.ts";
import type { MeasurementRef, Project } from "../project/types.ts";
import {
  deserializeProject,
  serializeProject,
} from "../serialization/serialize.ts";
import { moveWall, type WallMoveRequest } from "./move-wall.ts";
import { pendingPositionsOf } from "./pending-positions.ts";

/** Listas feitas à mão em specs/004-interactive-residential-editor/contracts/fixtures.md, E9. */

const { project: house } = referenceHouse;

function moved(
  project: Project,
  wallId: string,
  side: WallMoveRequest["side"],
): Project {
  const result = moveWall(project, { wallId, side, distanceMm: 100 });
  if (!result.ok) throw new Error(result.reason);
  return result.project;
}

/** Confirma uma medida, como fará o editor. */
function confirmed(
  project: Project,
  { entity, id, field }: MeasurementRef,
): Project {
  const collection = {
    wall: "walls",
    opening: "openings",
    virtualBoundary: "virtualBoundaries",
  } as const;
  return {
    ...project,
    [collection[entity]]: project[collection[entity]].map((item) =>
      item.id === id
        ? {
            ...item,
            [field]: {
              ...(item as unknown as Record<string, object>)[field],
              status: "confirmed",
            },
          }
        : item,
    ),
  };
}

const namesOf = (project: Project, wallId: string) =>
  pendingPositionsOf(project, wallId).map(
    ({ ref: { id, field } }) => `${id}.${field}`,
  );

const oneMove = moved(house, "middle", "right");
const twoMoves = moved(oneMove, "bedroom-north", "left");

describe("uma parede deslocada", () => {
  it("a lista de `middle`, com valor, origem e a outra parede", () => {
    expect(pendingPositionsOf(oneMove, "middle")).toEqual([
      {
        ref: { entity: "wall", id: "middle", field: "start" },
        value: { x: 6050, y: -75 },
        source: "user",
        sharedWith: ["south"],
        othersPending: false,
      },
      {
        ref: { entity: "wall", id: "middle", field: "end" },
        value: { x: 6050, y: 6175 },
        source: "user",
        sharedWith: ["north"],
        othersPending: false,
      },
      {
        ref: { entity: "wall", id: "bedroom-north", field: "start" },
        value: { x: 6050, y: 3550 },
        source: "derived",
        sharedWith: ["middle"],
        othersPending: false,
      },
      {
        ref: { entity: "virtualBoundary", id: "living-kitchen", field: "end" },
        value: { x: 6050, y: 3800 },
        source: "derived",
        sharedWith: [],
        othersPending: false,
      },
      {
        ref: { entity: "opening", id: "bath-door", field: "offset" },
        value: 2450,
        source: "derived",
        sharedWith: [],
        othersPending: false,
      },
    ]);
  });

  it("casa toda confirmada: nada pendente", () => {
    for (const { id } of house.walls)
      expect(pendingPositionsOf(house, id)).toEqual([]);
  });

  it("ponta já confirmada: a posição da porta continua na lista", () => {
    const project = confirmed(oneMove, {
      entity: "wall",
      id: "bedroom-north",
      field: "start",
    });
    expect(namesOf(project, "middle")).toEqual([
      "middle.start",
      "middle.end",
      "living-kitchen.end",
      "bath-door.offset",
    ]);
  });
});

describe("duas paredes ligadas deslocadas", () => {
  it("a ponta comum mostra o valor atual e avisa que a outra parede tem outra ponta pendente", () => {
    const common = pendingPositionsOf(twoMoves, "middle").find(
      ({ ref }) => ref.id === "bedroom-north",
    );
    expect(common).toMatchObject({
      value: { x: 6050, y: 3650 },
      sharedWith: ["middle"],
      othersPending: true,
    });
    expect(namesOf(twoMoves, "middle")).toEqual(namesOf(oneMove, "middle"));
  });

  it("confirmar tudo de `middle` deixa só o que é da outra parede", () => {
    const project = pendingPositionsOf(twoMoves, "middle").reduce(
      (current, { ref }) => confirmed(current, ref),
      twoMoves,
    );
    expect(namesOf(project, "middle")).toEqual([]);
    expect(namesOf(project, "bedroom-north")).toEqual([
      "bedroom-north.end",
      "bath-west.start",
    ]);
  });

  it("a lista é a mesma depois de gravar e ler, e com as listas em outra ordem", () => {
    const text = serializeProject(twoMoves);
    const read = deserializeProject(text.ok ? text.value : "");
    if (!read.ok) throw new Error("O projeto gravado não foi lido.");
    const reversed: Project = {
      ...twoMoves,
      walls: twoMoves.walls.toReversed(),
      openings: twoMoves.openings.toReversed(),
    };
    for (const { id } of house.walls) {
      const expected = pendingPositionsOf(twoMoves, id);
      expect(pendingPositionsOf(read.value, id)).toEqual(expected);
      expect(pendingPositionsOf(reversed, id)).toEqual(expected);
    }
  });
});

it("inclui pendências anteriores e as aberturas da própria parede, e parede inexistente não tem lista", () => {
  const unconfirmed: Project = {
    ...house,
    openings: house.openings.map((opening) =>
      opening.id === "bedroom-door"
        ? { ...opening, offset: { ...opening.offset, status: "unconfirmed" } }
        : opening,
    ),
  };
  expect(namesOf(unconfirmed, "middle")).toEqual(["bedroom-door.offset"]);
  // O início de `middle` se apoia em `south`.
  expect(namesOf(unconfirmed, "south")).toEqual(["bedroom-door.offset"]);
  expect(namesOf(unconfirmed, "north")).toEqual([]);
  expect(pendingPositionsOf(house, "nowhere")).toEqual([]);
});
