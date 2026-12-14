import { analyzeProject } from "@repo/geometry/analysis";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { adjacentRooms } from "@repo/geometry/fixtures/rooms";
import type { Project } from "@repo/geometry/project";
import { reverseWall } from "@repo/geometry/reverse-wall";
import { describe, expect, it } from "vitest";

import { elementNamesOf } from "./element-names";

/** Descrições da R-09 (FR-027, FR-088, EC-09 a EC-12), sobre a Fixture F. */

const namesOf = (project: Project) =>
  elementNamesOf(project, analyzeProject(project));
const F = referenceHouse.project;
const names = namesOf(F);

const everyName = (project: Project): string[] => {
  const n = namesOf(project);
  return [
    ...project.rooms.map(({ id }) => n.room(id)),
    ...project.walls.map(({ id }) => n.wall(id)),
    ...project.openings.map(({ id }) => n.opening(id)),
    ...project.rooms.flatMap(({ id, walls }) =>
      walls.map(({ wallId, side }) => n.face(wallId, side, id)),
    ),
  ];
};

describe("paredes", () => {
  it("externa cita os ambientes de dentro", () => {
    expect(names.wall("south")).toBe("Parede externa (Sala de estar, Quarto)");
    expect(names.wall("east")).toBe("Parede externa (Quarto, Banheiro)");
  });

  it("interna cita os dois lados, com vários ambientes por lado", () => {
    expect(names.wall("middle")).toBe(
      "Parede entre Sala de estar / Cozinha e Quarto / Lavanderia",
    );
    expect(names.wall("bath-west")).toBe("Parede entre Lavanderia e Banheiro");
  });

  it("divisória tem o mesmo ambiente dos dois lados", () => {
    expect(names.wall("partition")).toBe("Divisória em Sala de estar");
  });
});

describe("lados", () => {
  it("citam a parede e o ambiente ou o lado de fora", () => {
    expect(names.face("partition", "left", "living")).toBe(
      "Divisória em Sala de estar, lado: Sala de estar (à esquerda)",
    );
    expect(names.face("partition", "right", "living")).toBe(
      "Divisória em Sala de estar, lado: Sala de estar (à direita)",
    );
    expect(names.face("south", "right", null)).toBe(
      "Parede externa (Sala de estar, Quarto), lado de fora",
    );
    expect(names.face("bath-west", "right", "bathroom")).toBe(
      "Parede entre Lavanderia e Banheiro, lado: Banheiro",
    );
  });
});

describe("aberturas", () => {
  it("citam o tipo e os ambientes que ela liga", () => {
    expect(names.opening("bedroom-door")).toBe(
      "Porta entre Sala de estar e Quarto",
    );
    expect(names.opening("laundry-passage")).toBe(
      "Passagem entre Cozinha e Lavanderia",
    );
    expect(names.opening("kitchen-window")).toBe("Janela em Cozinha");
    expect(names.opening("front-door")).toBe("Porta em Sala de estar");
  });
});

describe("unicidade e ordem", () => {
  it("todas as descrições da Fixture F são únicas", () => {
    const all = everyName(F);
    expect(new Set(all).size).toBe(all.length);
  });

  it("são iguais com as listas em outra ordem", () => {
    const shuffled: Project = {
      ...F,
      walls: [...F.walls].reverse(),
      rooms: [...F.rooms].reverse(),
      openings: [...F.openings].reverse(),
    };
    expect(everyName(shuffled).sort()).toEqual(everyName(F).sort());
    expect(namesOf(shuffled).wall("middle")).toBe(names.wall("middle"));
    expect(namesOf(shuffled).opening("laundry-passage")).toBe(
      names.opening("laundry-passage"),
    );
  });
});

describe("empates", () => {
  it("duas paredes iguais ganham a posição na vista superior", () => {
    const [south, north] = [names.wall("south"), names.wall("north")];
    expect(south).not.toBe(north);
    const twin = namesOf(adjacentRooms.project);
    const texts = adjacentRooms.project.walls.map(({ id }) => twin.wall(id));
    expect(new Set(texts).size).toBe(texts.length);
  });

  it("ambientes com o mesmo nome recebem número, na ordem dos identificadores", () => {
    const [first, second] = F.rooms;
    if (!first || !second) throw new Error("sem ambientes");
    const same: Project = {
      ...F,
      rooms: F.rooms.map((room, index) =>
        index < 2 ? { ...room, name: "Cômodo" } : room,
      ),
    };
    const n = namesOf(same);
    const [a, b] = [first.id, second.id].sort();
    expect(n.room(a ?? "")).toBe("Cômodo 1");
    expect(n.room(b ?? "")).toBe("Cômodo 2");
  });

  it("um número que já é nome de outro ambiente não se repete", () => {
    const given = ["Quarto", "Quarto", "Quarto 1", "Sala", "Copa"];
    const n = namesOf({
      ...F,
      rooms: F.rooms.map((room, index) => ({
        ...room,
        name: given[index] ?? room.name,
      })),
    });
    const texts = F.rooms.map(({ id }) => n.room(id));
    expect(new Set(texts).size).toBe(texts.length);
  });

  it("duas janelas do mesmo ambiente são diferenciadas, sem mudar com a ordem (EC-11)", () => {
    const window = F.openings.find(({ id }) => id === "living-window");
    if (!window) throw new Error("sem janela");
    const twin: Project = {
      ...F,
      openings: [
        ...F.openings,
        {
          ...window,
          id: "another-window",
          offset: { ...window.offset, value: 1675 },
          width: { ...window.width, value: 800 },
        },
      ],
    };
    const n = namesOf(twin);
    expect(n.opening("another-window")).toBe(
      "Janela em Sala de estar (à esquerda)",
    );
    expect(n.opening("living-window")).toBe(
      "Janela em Sala de estar (à direita)",
    );
    const other = namesOf({
      ...twin,
      openings: [...twin.openings].reverse(),
    });
    expect(other.opening("living-window")).toBe(n.opening("living-window"));
  });
});

describe("sentido da parede", () => {
  it("começar pela outra ponta não muda nenhum texto", () => {
    const reversed = F.walls.reduce<Project>((project, { id }) => {
      const result = reverseWall(project, id);
      if (!result.ok) throw new Error(id);
      return result.value;
    }, F);
    expect(everyName(reversed).sort()).toEqual(everyName(F).sort());
    expect(namesOf(reversed).wall("middle")).toBe(names.wall("middle"));
  });
});
