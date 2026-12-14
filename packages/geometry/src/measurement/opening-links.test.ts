import { describe, expect, it } from "vitest";
import { integratedRooms } from "../fixtures/integrated.ts";
import { buildOpening } from "../fixtures/build.ts";
import { referenceHouse } from "../fixtures/reference-house.ts";
import type { Project } from "../project/types.ts";
import { validateProject } from "../serialization/validate.ts";
import { analyzeProject } from "./analyze.ts";
import { changedOpeningLinks } from "./opening-links.ts";

/** Segunda conferência da intenção (SPEC-004, contrato G2). Casos de E4 e E5. */

const { project: house } = referenceHouse;

const changes = (after: Project, before: Project = house) =>
  changedOpeningLinks(analyzeProject(before), analyzeProject(after));

type Point = readonly [x: number, y: number];

/** Muda pontos e posições à mão, sem passar pelas regras do deslocamento. */
function edited(
  points: Readonly<Record<string, { start?: Point; end?: Point }>>,
  offsets: Readonly<Record<string, number>> = {},
  boundaryEnd?: Point,
): Project {
  const at = ([x, y]: Point) => ({ x, y });
  return {
    ...house,
    walls: house.walls.map((wall) => {
      const { start, end } = points[wall.id] ?? {};
      return {
        ...wall,
        ...(start && { start: { ...wall.start, value: at(start) } }),
        ...(end && { end: { ...wall.end, value: at(end) } }),
      };
    }),
    openings: house.openings.map((opening) => ({
      ...opening,
      offset: {
        ...opening.offset,
        value: offsets[opening.id] ?? opening.offset.value,
      },
    })),
    virtualBoundaries: house.virtualBoundaries.map((boundary) => ({
      ...boundary,
      ...(boundaryEnd && {
        end: { ...boundary.end, value: at(boundaryEnd) },
      }),
    })),
  };
}

describe("os quatro casos de E4: a validação aceita, e as ligações acusam", () => {
  it.each([
    [
      "bath-west, 1,50 m para o banheiro",
      edited({ "bath-west": { start: [9450, 3550], end: [9450, 6175] } }),
      ["bath-door"],
    ],
    [
      "bath-west, 1,60 m para a lavanderia",
      edited({ "bath-west": { start: [6350, 3550], end: [6350, 6175] } }),
      ["service-door"],
    ],
    [
      "middle, 1,60 m para o quarto",
      edited(
        {
          middle: { start: [7550, -75], end: [7550, 6175] },
          "bedroom-north": { start: [7550, 3550] },
        },
        // 2.550 − 1.600: a porta do banheiro fica parada na casa.
        { "bath-door": 950 },
        [7550, 3800],
      ),
      ["service-door"],
    ],
    [
      "bedroom-north, 3,20 m para o quarto",
      edited({
        "bedroom-north": { start: [5950, 350], end: [10_075, 350] },
        "bath-west": { start: [7950, 350] },
      }),
      ["bedroom-door", "bedroom-window"],
    ],
  ])("%s", (_, project, expected) => {
    expect(validateProject(project).ok).toBe(true);
    expect(changes(project)).toEqual(expected);
  });
});

describe("changedOpeningLinks", () => {
  it("vazio quando nada mudou, ou só medidas mudaram", () => {
    expect(changes(house)).toEqual([]);
    expect(changes(edited({}, { "living-window": 3200 }))).toEqual([]);
  });

  it("porta levada a outro trecho da mesma parede (E5, P-26)", () => {
    const project = edited({}, { "bedroom-door": 5100 });
    expect(validateProject(project).ok).toBe(true);
    expect(changes(project)).toEqual(["bedroom-door"]);
  });

  it("compara cada lado: a porta do banheiro liga os mesmos ambientes, com os lados trocados", () => {
    const names: Readonly<Record<string, string>> = {
      bathroom: "bedroom",
      bedroom: "bathroom",
    };
    const swapped: Project = {
      ...house,
      rooms: house.rooms.map((room) => ({
        ...room,
        id: names[room.id] ?? room.id,
      })),
    };
    expect(changes(swapped)).toEqual([
      "bath-door",
      "bath-window",
      "bedroom-door",
      "bedroom-window",
    ]);
  });

  it("vão diante de um limite virtual: compara o conjunto de espaços", () => {
    const withWindow = (offsetMm: number): Project => ({
      ...integratedRooms.project,
      openings: [
        buildOpening("wide", "window", "south", {
          offsetMm,
          widthMm: 1000,
          heightMm: 1000,
          elevationMm: 900,
        }),
      ],
    });
    // O limite encosta em X = 3.500, a 3.575 do início do eixo.
    const across = withWindow(3000);
    expect(changes(withWindow(3200), across)).toEqual([]);
    expect(changes(withWindow(1000), across)).toEqual(["wide"]);
  });

  it("abertura que sumiu ou ficou sem medida é mudança", () => {
    const without = {
      ...house,
      openings: house.openings.filter(({ id }) => id !== "bath-door"),
    };
    expect(changes(without)).toEqual(["bath-door"]);
    expect(changes(edited({}, { "bath-door": -5 }))).toContain("bath-door");
  });
});
