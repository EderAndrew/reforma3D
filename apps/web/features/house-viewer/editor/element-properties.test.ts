import { analyzeProject } from "@repo/geometry/analysis";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import type { Project } from "@repo/geometry/project";
import { describe, expect, it } from "vitest";

import { formatArea } from "../format";
import { forbiddenWordsIn } from "../review-texts";

import { elementNamesOf } from "./element-names";
import {
  propertiesOf,
  type ElementProperties,
  type Property,
} from "./element-properties";
import type { Selection } from "./editor-store";

/** FR-040, FR-043, FR-044, SC-003: cada valor do painel, na Fixture F, confere com a análise do Geometry Core. */

const F = referenceHouse.project;
const { expected } = referenceHouse;
const analysisOf = (project: Project) => analyzeProject(project);

const read = (
  selection: Selection,
  project: Project = F,
): ElementProperties => {
  const analysis = analysisOf(project);
  const result = propertiesOf(
    selection,
    project,
    analysis,
    elementNamesOf(project, analysis),
  );
  if (!result) throw new Error("sem propriedades");
  return result;
};

const valueOf = (properties: ElementProperties, id: string): Property => {
  const property = properties.properties.find((item) => item.id === id);
  if (!property) throw new Error(`sem a propriedade ${id}`);
  return property;
};

const nbsp = (text: string): string => text.replaceAll(" m", " m");

describe("ambiente", () => {
  const bedroom = read({ kind: "room", roomId: "bedroom" });

  it("o quarto tem 14,00 m² e 15,00 m", () => {
    expect(valueOf(bedroom, "area").value).toBe(nbsp("14,00 m²"));
    expect(valueOf(bedroom, "perimeter").value).toBe(nbsp("15,00 m"));
    expect(valueOf(bedroom, "wall-perimeter").value).toBe(nbsp("15,00 m"));
    expect(valueOf(bedroom, "virtual-perimeter").value).toBe(nbsp("0,00 m"));
  });

  it("a sala separa a parte de parede da virtual", () => {
    const living = read({ kind: "room", roomId: "living" });
    expect(valueOf(living, "perimeter").value).toBe(nbsp("21,80 m"));
    expect(valueOf(living, "virtual-perimeter").value).toBe(nbsp("5,90 m"));
    expect(valueOf(living, "wall-perimeter").value).toBe(nbsp("15,90 m"));
  });

  it("cada ambiente confere com o esperado da Fixture F", () => {
    for (const [roomId, room] of Object.entries(expected.rooms)) {
      const properties = read({ kind: "room", roomId });
      expect(valueOf(properties, "area").value).toBe(formatArea(room.areaMm2));
    }
  });

  it("lista as aberturas do ambiente", () => {
    expect(valueOf(bedroom, "openings").value).toContain("Porta");
    expect(valueOf(bedroom, "openings").value).toContain("Janela");
  });

  it("é só leitura: nenhuma propriedade é de entrada", () => {
    expect(bedroom.properties.every(({ kind }) => kind === "calculated")).toBe(
      true,
    );
  });
});

describe("aberturas", () => {
  it("a área do vão confere com o esperado de cada abertura", () => {
    for (const [openingId, opening] of Object.entries(expected.openings)) {
      const properties = read({ kind: "opening", openingId });
      expect(valueOf(properties, "area").value).toBe(
        formatArea(opening.areaMm2),
      );
    }
  });

  it("a passagem nunca é chamada de porta", () => {
    const passage = read({ kind: "opening", openingId: "laundry-passage" });
    expect(passage.kind).toBe("Passagem");
    expect(valueOf(passage, "type").value).toBe("Passagem");
    const text = JSON.stringify(passage).toLowerCase();
    expect(text).not.toContain("porta");
    expect(valueOf(passage, "rooms").label).toBe("Ambientes que liga");
  });

  it("a janela tem distância do chão, e a porta e a passagem não", () => {
    const window = read({ kind: "opening", openingId: "living-window" });
    expect(valueOf(window, "elevation").value).toBe(nbsp("0,90 m"));
    const door = read({ kind: "opening", openingId: "bedroom-door" });
    expect(door.properties.some(({ id }) => id === "elevation")).toBe(false);
  });

  it("largura, altura e posição são medidas de entrada, com origem e situação", () => {
    const door = read({ kind: "opening", openingId: "bedroom-door" });
    expect(valueOf(door, "width").value).toBe(nbsp("0,80 m"));
    expect(valueOf(door, "height").value).toBe(nbsp("2,10 m"));
    for (const id of ["width", "height", "offset"]) {
      const property = valueOf(door, id);
      expect(property.kind).toBe("input");
      expect(property.state).toMatch(/ · (não )?revisada$/);
    }
    expect(valueOf(door, "area").kind).toBe("calculated");
    expect(valueOf(door, "area").state).toBeNull();
  });
});

describe("posição pelo canto (FR-064, fixtures.md E8)", () => {
  it.each([
    ["front-door", "west", "0,30 m"],
    ["living-window", "partition", "1,40 m"],
    ["bedroom-door", "south", "0,50 m"],
    ["laundry-passage", "bedroom-north", "0,40 m"],
    ["kitchen-window", "north", "0,40 m"],
    ["bath-door", "bath-west", "0,50 m"],
    ["service-door", "bath-west", "0,60 m"],
    ["bedroom-window", "south", "1,00 m"],
    ["bath-window", "bedroom-north", "0,90 m"],
  ])("%s, canto com %s, a %s", (openingId, wallId, value) => {
    const offset = valueOf(read({ kind: "opening", openingId }), "offset");
    expect(offset.value).toBe(nbsp(value));
    expect(offset.label).toBe(
      `Distância até o canto com ${elementNamesOf(F, analysisOf(F)).wall(wallId)}`,
    );
  });
});

describe("paredes e lados", () => {
  it("a parede tem altura e espessura de entrada e comprimento calculado", () => {
    const middle = read({ kind: "wall", wallId: "middle" });
    expect(valueOf(middle, "height").kind).toBe("input");
    expect(valueOf(middle, "thickness").kind).toBe("input");
    expect(valueOf(middle, "thickness").value).toBe(nbsp("0,10 m"));
    expect(valueOf(middle, "length").kind).toBe("calculated");
    expect(valueOf(middle, "left").value).toBe("Sala de estar e Cozinha");
    expect(valueOf(middle, "right").value).toBe("Quarto e Lavanderia");
    expect(valueOf(middle, "openings").value).toBe(
      "Porta entre Sala de estar e Quarto; Passagem entre Cozinha e Lavanderia",
    );
  });

  it("a parede externa diz que um lado dá para fora", () => {
    const south = read({ kind: "wall", wallId: "south" });
    expect(valueOf(south, "left").value).toBe("Sala de estar e Quarto");
    expect(valueOf(south, "right").value).toBe("Lado de fora");
  });

  it("o lado soma os trechos e confere com a análise", () => {
    const analysis = analysisOf(F);
    const pieces = analysis.surfaces.filter(
      ({ wallId, side, space }) =>
        wallId === "partition" &&
        side === "left" &&
        space.kind === "room" &&
        space.roomId === "living",
    );
    const gross = pieces.reduce(
      (total, piece) => total + (piece.available ? piece.grossAreaMm2 : 0),
      0,
    );
    const face = read({
      kind: "face",
      wallId: "partition",
      side: "left",
      roomId: "living",
    });
    expect(valueOf(face, "gross").value).toBe(formatArea(gross));
    expect(valueOf(face, "faces").value).toBe("Sala de estar");
    expect(face.properties.every(({ kind }) => kind === "calculated")).toBe(
      true,
    );
  });

  it("o lado de fora diz para onde dá", () => {
    const face = read({
      kind: "face",
      wallId: "south",
      side: "right",
      roomId: null,
    });
    expect(valueOf(face, "faces").value).toBe("Lado de fora");
  });
});

describe("valor não calculado e medida não revisada", () => {
  it("o que não pôde ser calculado nunca vira zero (FR-043)", () => {
    const missing = read(
      { kind: "room", roomId: "bedroom" },
      {
        ...F,
        rooms: F.rooms.map((room) =>
          room.id === "bedroom" ? { ...room, walls: [] } : room,
        ),
      },
    );
    expect(valueOf(missing, "area").value).toBe("Não calculada");
    expect(valueOf(missing, "perimeter").value).toBe("Não calculado");
    expect(valueOf(missing, "area").value).not.toMatch(/0,00/);
  });

  it("uma medida não revisada aparece como tal, com a origem", () => {
    const project: Project = {
      ...F,
      walls: F.walls.map((wall) =>
        wall.id === "middle"
          ? {
              ...wall,
              thickness: {
                value: 100,
                source: "inferred",
                status: "unconfirmed",
              },
            }
          : wall,
      ),
    };
    const middle = read({ kind: "wall", wallId: "middle" }, project);
    const thickness = valueOf(middle, "thickness");
    expect(thickness.state).toBe("Estimada · não revisada");
    expect(thickness.isUnreviewed).toBe(true);
    expect(valueOf(middle, "review").value).toBe("Há medidas não revisadas");
  });

  it("nenhum texto usa palavra proibida do vocabulário", () => {
    const selections: Selection[] = [
      ...F.rooms.map(({ id }): Selection => ({ kind: "room", roomId: id })),
      ...F.walls.map(({ id }): Selection => ({ kind: "wall", wallId: id })),
      ...F.openings.map(({ id }): Selection => ({
        kind: "opening",
        openingId: id,
      })),
    ];
    for (const selection of selections) {
      const { kind, properties } = read(selection);
      const text = [
        kind,
        ...properties.flatMap((p) => [p.label, p.value, p.state ?? ""]),
      ].join(" ");
      expect(forbiddenWordsIn(text)).toEqual([]);
    }
  });
});

describe("o que pode ser mudado em cada medida de entrada (FR-060, FR-063, FR-077)", () => {
  const names = elementNamesOf(F, analysisOf(F));
  const editorOf = (properties: ElementProperties, id: string) =>
    valueOf(properties, id).editor;

  it("a parede: altura e espessura, com o valor de hoje em milímetros e a ajuda", () => {
    const wall = read({ kind: "wall", wallId: "middle" });
    expect(editorOf(wall, "height")).toMatchObject({
      key: "wall:middle:height",
      target: { type: "wall-size", wallId: "middle", field: "height" },
      valueMm: 2700,
      help: "A parede cresce para cima, a partir do chão.",
      historyLabel: `altura da ${names.wall("middle").charAt(0).toLowerCase()}${names.wall("middle").slice(1)}`,
    });
    expect(editorOf(wall, "thickness")).toMatchObject({
      key: "wall:middle:thickness",
      valueMm: 100,
      help: "A parede cresce metade para cada lado.",
    });
  });

  it("a abertura: largura, altura e, só na janela, a distância do chão", () => {
    const door = read({ kind: "opening", openingId: "bedroom-door" });
    expect(editorOf(door, "width")).toMatchObject({
      target: {
        type: "opening-size",
        openingId: "bedroom-door",
        field: "width",
      },
      valueMm: 800,
    });
    expect(editorOf(door, "height")?.help).toBe(
      "A parte de baixo fica parada.",
    );
    expect(door.properties.some(({ id }) => id === "elevation")).toBe(false);
    const window = read({ kind: "opening", openingId: "living-window" });
    expect(editorOf(window, "elevation")).toMatchObject({
      target: {
        type: "opening-size",
        openingId: "living-window",
        field: "elevation",
      },
      valueMm: 900,
    });
  });

  it("a largura diz qual ponta fica parada, pelo canto, em palavras da casa", () => {
    const help = editorOf(
      read({ kind: "opening", openingId: "bedroom-door" }),
      "width",
    )?.help;
    // A posição é medida até o canto com `south`: é essa a ponta que fica parada.
    expect(help).toBe(
      `A ponta perto do canto com ${names.wall("south")} fica parada. A abertura cresce para o outro lado.`,
    );
    expect(forbiddenWordsIn(help ?? "")).toEqual([]);
  });

  it("a posição é editada pela distância até o canto, e a revisão leva a posição no eixo (E8, FR-064)", () => {
    const door = read({ kind: "opening", openingId: "bedroom-door" });
    const editor = editorOf(door, "offset");
    // 0,50 do canto com `south`, e 0,575 no eixo, que é o que a revisão confere.
    expect(editor).toMatchObject({
      key: "opening:bedroom-door:gap",
      target: { type: "opening-gap", openingId: "bedroom-door" },
      valueMm: 500,
      historyLabel: "posição da porta entre Sala de estar e Quarto",
    });
    expect(forbiddenWordsIn(editor?.help ?? "")).toEqual([]);
    expect(door.properties.find(({ id }) => id === "offset")?.label).toBe(
      `Distância até o canto com ${names.wall("south")}`,
    );
  });

  it("porta e passagem não têm campo de distância do chão, e a janela tem", () => {
    for (const openingId of ["bedroom-door", "laundry-passage"])
      expect(
        read({ kind: "opening", openingId }).properties.some(
          ({ id }) => id === "elevation",
        ),
      ).toBe(false);
    expect(
      editorOf(
        read({ kind: "opening", openingId: "living-window" }),
        "elevation",
      )?.target,
    ).toEqual({
      type: "opening-size",
      openingId: "living-window",
      field: "elevation",
    });
  });

  it("o ambiente tem nome editável, e todo resultado do desenho não é editável", () => {
    const room = read({ kind: "room", roomId: "bedroom" });
    expect(room.name).toEqual({
      key: "room:bedroom:name",
      target: { type: "room-name", roomId: "bedroom" },
      value: "Quarto",
      historyLabel: "nome do ambiente Quarto",
    });
    for (const property of read({
      kind: "opening",
      openingId: "bedroom-door",
    }).properties.filter(({ kind }) => kind === "calculated"))
      expect(property.editor).toBeNull();
    for (const selection of [
      { kind: "room", roomId: "bedroom" },
      { kind: "face", wallId: "middle", side: "right", roomId: "bedroom" },
    ] as const)
      for (const property of read(selection).properties)
        expect(property.editor).toBeNull();
    expect(read({ kind: "wall", wallId: "middle" }).name).toBeUndefined();
  });

  it("revisada: não oferece marcar como revisada. Não revisada: leva o valor mostrado", () => {
    const wall = read({ kind: "wall", wallId: "middle" });
    expect(editorOf(wall, "height")?.confirm).toBeNull();
    const unreviewed: Project = {
      ...F,
      walls: F.walls.map((item) =>
        item.id === "middle"
          ? { ...item, height: { ...item.height, status: "unconfirmed" } }
          : item,
      ),
    };
    expect(
      editorOf(read({ kind: "wall", wallId: "middle" }, unreviewed), "height")
        ?.confirm,
    ).toEqual({
      ref: { entity: "wall", id: "middle", field: "height" },
      shown: 2700,
    });
  });
});
