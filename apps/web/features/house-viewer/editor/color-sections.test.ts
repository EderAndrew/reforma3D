import { proposeEdit } from "@repo/editor/edits";
import { openHouse } from "@repo/editor/house";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { describe, expect, it } from "vitest";

import { FLOORS, ROLE_COLORS, SWATCHES } from "../scene/palette";

import { colorSectionsOf, describeColor } from "./color-sections";
import { elementNamesOf } from "./element-names";

/** Quais seletores de cor cada elemento mostra, e o que eles pedem (FR-090 a FR-093, FR-098, EC-38). */

const opened = openHouse(referenceHouse.project);
if (!opened.ok) throw new Error(opened.reason);
const { house } = opened;
const names = elementNamesOf(house.project, house.analysis);
const fail = (): never => {
  throw new Error("ausente");
};

const sections = (
  selection: Parameters<typeof colorSectionsOf>[0],
  from = house,
) => colorSectionsOf(selection, from, names);
const applied = (edit: Parameters<typeof proposeEdit>[1], from = house) => {
  const result = proposeEdit(from, edit);
  if (!result.ok || result.unchanged) throw new Error("sem alteração");
  return result.house;
};

describe("quais seletores aparecem", () => {
  it("um lado de parede: a cor dele", () => {
    const [only, ...rest] = sections({
      kind: "face",
      wallId: "middle",
      side: "left",
      roomId: "living",
    });
    expect(rest).toEqual([]);
    expect(only?.kind).toBe("face");
    expect(only?.legend).toBe("Cor deste lado");
    expect(only?.current).toEqual({ kind: "default" });
  });

  it("o lado de fora de uma parede externa também pode ser pintado", () => {
    expect(
      sections({ kind: "face", wallId: "south", side: "right", roomId: null }),
    ).toHaveLength(1);
  });

  it("um lado que não dá para ambiente nem para fora não tem seletor", () => {
    expect(
      sections({ kind: "face", wallId: "middle", side: "left", roomId: null }),
    ).toEqual([]);
  });

  it("um ambiente: o piso, e todas as paredes", () => {
    const list = sections({ kind: "room", roomId: "bedroom" });
    expect(list.map(({ kind, legend }) => [kind, legend])).toEqual([
      ["floor", "Cor do piso"],
      ["walls", "Pintar todas as paredes"],
    ]);
  });

  it("parede inteira, abertura e elemento que não existe não têm seletor", () => {
    expect(sections({ kind: "wall", wallId: "middle" })).toEqual([]);
    expect(sections({ kind: "opening", openingId: "bedroom-door" })).toEqual(
      [],
    );
    expect(sections({ kind: "room", roomId: "attic" })).toEqual([]);
  });
});

describe("o que cada seletor pede", () => {
  it("pintar todas as paredes do quarto são os quatro trechos que ele cita, em um só pedido (E10)", () => {
    const walls = sections({ kind: "room", roomId: "bedroom" })[1];
    const edit = walls?.edit("#c3d9e8");
    expect(edit).toMatchObject({ type: "wall-color", color: "#c3d9e8" });
    expect(edit?.type === "wall-color" && edit.targets).toHaveLength(4);
    expect(applied(edit ?? fail()).appearance.walls).toHaveLength(4);
  });

  it("o piso pede só o piso do ambiente, e restaurar pede `null`", () => {
    const floor = sections({ kind: "room", roomId: "living" })[0];
    expect(floor?.edit("#dcbf9c")).toEqual({
      type: "floor-color",
      roomId: "living",
      color: "#dcbf9c",
    });
    expect(floor?.edit(null)).toMatchObject({ color: null });
  });

  it("a prévia vale para os mesmos trechos do pedido", () => {
    const walls = sections({ kind: "room", roomId: "bedroom" })[1];
    const edit = walls?.edit("#c3d9e8");
    const preview = walls?.preview("#c3d9e8");
    expect(preview).toMatchObject({ kind: "walls", color: "#c3d9e8" });
    expect(preview?.kind === "walls" && preview.targets).toEqual(
      edit?.type === "wall-color" ? edit.targets : null,
    );
  });
});

describe("a cor atual", () => {
  const side = {
    kind: "face",
    wallId: "middle",
    side: "left",
    roomId: "living",
  } as const;

  it("uma cor escolhida, ou o padrão depois de restaurar", () => {
    const painted = applied(sections(side)[0]?.edit("#f2cdb4") ?? fail());
    expect(sections(side, painted)[0]?.current).toEqual({
      kind: "color",
      color: "#f2cdb4",
    });
    const restored = applied(
      sections(side, painted)[0]?.edit(null) ?? fail(),
      painted,
    );
    expect(sections(side, restored)[0]?.current).toEqual({ kind: "default" });
  });

  it("as paredes do ambiente: a cor comum, ou cores diferentes quando uma foi mudada", () => {
    const room = { kind: "room", roomId: "bedroom" } as const;
    const all = applied(sections(room)[1]?.edit("#c3d9e8") ?? fail());
    expect(sections(room, all)[1]?.current).toEqual({
      kind: "color",
      color: "#c3d9e8",
    });
    const one = applied(
      sections({
        kind: "face",
        wallId: "middle",
        side: "right",
        roomId: "bedroom",
      })[0]?.edit("#000000") ?? fail(),
      all,
    );
    expect(sections(room, one)[1]?.current).toEqual({ kind: "mixed" });
  });

  it("a cor que aparece no campo, quando é o padrão, é a que a cena mostra", () => {
    expect(sections(side)[0]?.fallback).toBe(ROLE_COLORS.face);
    const [floor] = sections({ kind: "room", roomId: "living" });
    expect(FLOORS as readonly string[]).toContain(floor?.fallback);
  });

  it("o piso pintado aparece como cor escolhida", () => {
    const painted = applied({
      type: "floor-color",
      roomId: "living",
      color: "#dcbf9c",
    });
    expect(
      sections({ kind: "room", roomId: "living" }, painted)[0]?.current,
    ).toEqual({
      kind: "color",
      color: "#dcbf9c",
    });
  });
});

describe("textos (FR-091, FR-098)", () => {
  it("cada cor tem nome e código, e a própria tem só o código", () => {
    expect(describeColor({ kind: "default" })).toBe("Cor padrão");
    expect(describeColor({ kind: "mixed" })).toBe("Cores diferentes");
    expect(describeColor({ kind: "color", color: "#c3d9e8" })).toBe(
      "Azul claro, #c3d9e8",
    );
    expect(describeColor({ kind: "color", color: "#123456" })).toBe("#123456");
    for (const { name, color } of SWATCHES)
      expect(describeColor({ kind: "color", color })).toBe(`${name}, ${color}`);
  });

  it("os rótulos do histórico dizem de quem é a cor, sem falar em tinta nem produto", () => {
    const [floor, walls] = sections({ kind: "room", roomId: "living" });
    expect(floor?.label("#ffffff")).toBe("cor do piso de Sala de estar");
    expect(floor?.label(null)).toBe("cor padrão do piso de Sala de estar");
    expect(walls?.label("#ffffff")).toBe("cor das paredes de Sala de estar");
    const [side] = sections({
      kind: "face",
      wallId: "middle",
      side: "left",
      roomId: "living",
    });
    expect(side?.label("#ffffff")).toMatch(/^cor de /);
    for (const text of [
      floor?.label("#fff"),
      walls?.label(null),
      side?.label(null),
    ])
      expect(text).not.toMatch(/tinta|marca|litro|produto/i);
  });
});
