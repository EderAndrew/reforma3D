import { analyzeProject } from "@repo/geometry/analysis";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import type { Project } from "@repo/geometry/project";
import { furnishedHouse } from "@repo/furniture/fixtures";
import type { FurnitureObject } from "@repo/furniture/object";
import { describe, expect, it } from "vitest";
import { sameSpatialInput, type SpatialInput } from "./analyze.ts";

const objects = furnishedHouse.objects.map(({ object }) => object);
const house: SpatialInput = {
  project: referenceHouse.project,
  analysis: analyzeProject(referenceHouse.project),
  objects,
};

const withObject = (change: Partial<FurnitureObject>): SpatialInput => ({
  ...house,
  objects: objects.map((object, i) =>
    i === 0 ? { ...object, ...change } : object,
  ),
});

type Draft<T> = T extends object
  ? { -readonly [Key in keyof T]: Draft<T[Key]> }
  : T;

/** Uma cópia do projeto, alterada, com a análise refeita como o editor faz. */
const withProject = (change: (project: Draft<Project>) => void) => {
  const project = structuredClone(referenceHouse.project) as Draft<Project>;
  change(project);
  return { ...house, project, analysis: analyzeProject(project) };
};

const first = <T>(list: readonly T[]): T => {
  const [item] = list;
  if (item === undefined) throw new Error("Lista vazia.");
  return item;
};

describe("o que não muda a análise (FR-121)", () => {
  it.each<[string, SpatialInput]>([
    ["a mesma casa", house],
    ["uma cópia igual", withProject(() => undefined)],
    ["cor do objeto", withObject({ color: "#112233" })],
    ["nome do objeto", withObject({ name: "Outro nome" })],
    [
      "origem das medidas",
      withObject({
        sizeOrigin: { width: "user", depth: "user", height: "user" },
      }),
    ],
    [
      "nome do projeto e do ambiente",
      withProject((project) => {
        project.name = "Outro";
        first(project.rooms).name = "Outro";
      }),
    ],
    [
      "origem e confirmação de uma medida",
      withProject((project) => {
        const { thickness } = first(project.walls);
        thickness.source = "user";
        thickness.status = "confirmed";
        first(project.openings).width.status = "unconfirmed";
      }),
    ],
    [
      "cotas",
      withProject((project) => {
        project.dimensions = [];
      }),
    ],
  ])("%s", (_name, other) => {
    expect(sameSpatialInput(house, other)).toBe(true);
    expect(sameSpatialInput(other, house)).toBe(true);
  });
});

describe("o que muda a análise (FR-120)", () => {
  const { position } = first(objects);
  it.each<[string, SpatialInput]>([
    ["mover", withObject({ position: { ...position, xMm: position.xMm + 1 } })],
    ["girar", withObject({ rotationDeg: 1 })],
    ["largura", withObject({ widthMm: 2001 })],
    ["profundidade", withObject({ depthMm: 901 })],
    ["altura", withObject({ heightMm: 851 })],
    ["elevação", withObject({ elevationMm: 1 })],
    ["tipo", withObject({ type: "armchair" })],
    ["versão da forma", withObject({ typeVersion: 2 })],
    ["identidade", withObject({ id: "outro" })],
    ["remover", { ...house, objects: objects.slice(1) }],
    ["inserir", { ...house, objects: [...objects, first(objects)] }],
    [
      "espessura da parede",
      withProject((project) => {
        first(project.walls).thickness.value += 10;
      }),
    ],
    [
      "altura da parede",
      withProject((project) => {
        first(project.walls).height.value += 10;
      }),
    ],
    [
      "base da parede",
      withProject((project) => {
        first(project.walls).baseElevation.value += 10;
      }),
    ],
    [
      "posição da abertura",
      withProject((project) => {
        first(project.openings).offset.value += 10;
      }),
    ],
    [
      "tipo da abertura",
      withProject((project) => {
        const opening = first(project.openings);
        opening.type = opening.type === "door" ? "passage" : "door";
      }),
    ],
    [
      "retirar uma abertura",
      withProject((project) => {
        project.openings.pop();
      }),
    ],
    [
      "retirar um ambiente",
      withProject((project) => {
        project.rooms.pop();
      }),
    ],
    [
      "limite virtual",
      withProject((project) => {
        const [boundary] = project.virtualBoundaries;
        if (boundary) boundary.start.value.x += 1;
        else first(project.walls).start.value.x += 1;
      }),
    ],
    [
      "outro projeto",
      withProject((project) => {
        project.id = "outro";
      }),
    ],
  ])("%s", (_name, other) => {
    expect(sameSpatialInput(house, other)).toBe(false);
    expect(sameSpatialInput(other, house)).toBe(false);
  });
});

it("um campo que ela não conhece conta como diferença", () => {
  const other = withObject({ inclinação: 5 } as Partial<FurnitureObject>);
  expect(sameSpatialInput(house, other)).toBe(false);
  expect(sameSpatialInput(other, house)).toBe(false);
});
