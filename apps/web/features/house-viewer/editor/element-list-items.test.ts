import { openHouse } from "@repo/editor/house";
import { furnishedHouse, outsideRooms } from "@repo/furniture/fixtures";
import { analyzeProject } from "@repo/geometry/analysis";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import type { Project } from "@repo/geometry/project";
import { describe, expect, it } from "vitest";

import {
  elementListOf,
  isInRoom,
  objectSectionsOf,
} from "./element-list-items";
import { elementNamesOf } from "./element-names";
import { sameSelection } from "./selection";

/** A lista leva a todo elemento da casa, sem repetir texto (FR-020, FR-088). */

const listOf = (project: Project) => {
  const analysis = analyzeProject(project);
  return elementListOf(project, analysis, elementNamesOf(project, analysis));
};
const F = referenceHouse.project;
const sections = listOf(F);
const items = sections.flatMap(({ items }) => items);

describe("elementListOf", () => {
  it("tem uma seção por ambiente, as paredes inteiras e os lados de fora", () => {
    expect(sections.map(({ title }) => title)).toEqual([
      "Banheiro",
      "Cozinha",
      "Lavanderia",
      "Quarto",
      "Sala de estar",
      "Paredes inteiras",
      "Lados de fora",
    ]);
  });

  it("alcança cada parede, abertura e ambiente", () => {
    const has = (selection: Parameters<typeof sameSelection>[0]) =>
      items.some((item) => sameSelection(item.selection, selection));
    for (const { id } of F.walls)
      expect(has({ kind: "wall", wallId: id })).toBe(true);
    for (const { id } of F.openings)
      expect(has({ kind: "opening", openingId: id })).toBe(true);
    for (const { id } of F.rooms)
      expect(has({ kind: "room", roomId: id })).toBe(true);
    for (const room of F.rooms)
      for (const { wallId, side } of room.walls)
        expect(has({ kind: "face", wallId, side, roomId: room.id })).toBe(true);
  });

  it("alcança o lado de fora das paredes externas", () => {
    expect(
      items.some((item) =>
        sameSelection(item.selection, {
          kind: "face",
          wallId: "south",
          side: "right",
          roomId: null,
        }),
      ),
    ).toBe(true);
  });

  it("uma abertura aparece nos dois ambientes que ela liga", () => {
    const door = items.filter(
      ({ selection }) =>
        selection.kind === "opening" && selection.openingId === "bedroom-door",
    );
    expect(door).toHaveLength(2);
  });

  it("não repete texto dentro de uma seção e não depende da ordem do projeto", () => {
    for (const { items: inSection } of sections)
      expect(new Set(inSection.map(({ text }) => text)).size).toBe(
        inSection.length,
      );
    const shuffled: Project = {
      ...F,
      walls: [...F.walls].reverse(),
      rooms: [...F.rooms].reverse(),
      openings: [...F.openings].reverse(),
    };
    expect(listOf(shuffled)).toEqual(sections);
  });
});

describe("isInRoom (EC-07)", () => {
  it("reconhece o piso, os lados, as paredes e as aberturas do ambiente", () => {
    const inBedroom = (selection: Parameters<typeof isInRoom>[2]) =>
      isInRoom(sections, "bedroom", selection);
    expect(inBedroom({ kind: "room", roomId: "bedroom" })).toBe(true);
    expect(inBedroom({ kind: "wall", wallId: "middle" })).toBe(true);
    expect(inBedroom({ kind: "opening", openingId: "bedroom-door" })).toBe(
      true,
    );
    expect(inBedroom({ kind: "wall", wallId: "west" })).toBe(false);
    expect(inBedroom({ kind: "room", roomId: "kitchen" })).toBe(false);
    expect(
      inBedroom({
        kind: "face",
        wallId: "middle",
        side: "left",
        roomId: "living",
      }),
    ).toBe(false);
  });
});

describe("objectSectionsOf", () => {
  const houseOf = (objects: typeof furnishedHouse.objects) => {
    const opened = openHouse(
      JSON.parse(JSON.stringify(F)),
      undefined,
      objects.map(({ object }) => object),
    );
    if (!opened.ok) throw new Error(opened.reason);
    return opened.house;
  };
  const sectionsOf = (house: ReturnType<typeof houseOf>) =>
    objectSectionsOf(
      house,
      elementNamesOf(house.project, house.analysis, house.objects),
    );

  it("agrupa por ambiente, na ordem do nome, sob o grupo Objetos (P-26)", () => {
    const sections = sectionsOf(houseOf(furnishedHouse.objects));
    expect(sections.map(({ title, items }) => [title, items.length])).toEqual([
      ["Banheiro", 2],
      ["Cozinha", 5],
      ["Lavanderia", 1],
      ["Quarto", 4],
      ["Sala de estar", 8],
    ]);
    expect(new Set(sections.map(({ group }) => group))).toEqual(
      new Set(["Objetos"]),
    );
  });

  it("põe 'Fora dos ambientes' por último e inclui todos os objetos (FR-087)", () => {
    const house = houseOf(outsideRooms.objects);
    const sections = sectionsOf(house);
    expect(sections.at(-1)?.title).toBe("Fora dos ambientes");
    const selected = sections
      .flatMap(({ items }) => items)
      .flatMap(({ selection }) =>
        selection.kind === "object" ? [selection.objectId] : [],
      );
    expect(selected.toSorted()).toEqual(
      house.objects.map(({ id }) => id).toSorted(),
    );
  });

  it("mostra o nome e, se for outro, o tipo", () => {
    const house = houseOf(furnishedHouse.objects);
    const texts = sectionsOf(house).flatMap(({ items }) =>
      items.map(({ text }) => text),
    );
    expect(texts).toContain("Sofá");
    expect(texts).toContain("Gabinete com pia");
  });

  it("sem objetos não há seção", () => {
    expect(sectionsOf(houseOf([]))).toEqual([]);
  });
});
