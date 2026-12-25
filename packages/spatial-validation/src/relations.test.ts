import { analyzeProject } from "@repo/geometry/analysis";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import type { FurnitureObject } from "@repo/furniture/object";
import { describe, expect, it } from "vitest";

import { objectAt } from "./fixtures.ts";
import { relationsOf } from "./relations.ts";

/** O que o painel do objeto mostra, além dos resultados (SPEC-006, FR-032, FR-073, FR-083). A casa é a de referência. */
const { project } = referenceHouse;
const analysis = analyzeProject(project);

const relations = (objects: readonly FurnitureObject[], id: string) =>
  relationsOf({ project, analysis, objects }, { entity: "object", id });

const rack = objectAt({ id: "rack", type: "tv-stand", at: [3000, 1900] });
const tv = objectAt({
  id: "tv",
  type: "television",
  at: [3000, 1900],
  elevation: 550,
});

describe("encostados, com o lado (FR-083)", () => {
  it("a televisão tem o rack embaixo, e o rack tem a televisão em cima", () => {
    expect(relations([rack, tv], "tv")?.touching).toEqual([
      { element: { entity: "object", id: "rack" }, side: "below" },
    ]);
    expect(relations([rack, tv], "rack")?.touching).toEqual([
      { element: { entity: "object", id: "tv" }, side: "above" },
    ]);
  });

  it("um armário com o lado na parede: o lado é o do móvel, e gira com ele", () => {
    const cabinet = objectAt({ id: "a", type: "cabinet", at: [400, 2000] });
    expect(relations([cabinet], "a")?.touching).toEqual([
      { element: { entity: "wall", id: "west" }, side: "left" },
    ]);
    const turned = objectAt({
      id: "a",
      type: "cabinet",
      at: [275, 2000],
      rotation: 90,
    });
    expect(relations([turned], "a")?.touching).toEqual([
      { element: { entity: "wall", id: "west" }, side: "back" },
    ]);
  });

  it("um móvel solto não tem encostados", () => {
    expect(relations([rack], "rack")?.touching).toEqual([]);
  });

  it("quem se sobrepõe é um resultado, e não um encostado", () => {
    const inside = { ...tv, elevationMm: 400 };
    expect(relations([rack, inside], "tv")?.touching).toEqual([]);
  });
});

describe("volumes que se cruzam sem partes que se cruzam (FR-032)", () => {
  const chair = objectAt({ id: "cadeira", type: "chair", at: [3000, 2300] });
  const table = objectAt({ id: "mesa", type: "table", at: [3000, 1900] });

  it("a cadeira sob a mesa, dos dois lados", () => {
    expect(relations([chair, table], "cadeira")?.partsClear).toEqual([
      { entity: "object", id: "mesa" },
    ]);
    expect(relations([chair, table], "mesa")?.partsClear).toEqual([
      { entity: "object", id: "cadeira" },
    ]);
  });
});

describe("ambientes ocupados (FR-073)", () => {
  it("um sofá sobre o limite entre a sala e a cozinha ocupa as duas", () => {
    const sofa = objectAt({ id: "s", type: "sofa", at: [3000, 3800] });
    expect(relations([sofa], "s")?.roomIds).toEqual(["living", "kitchen"]);
  });

  it("fora da casa, nenhum", () => {
    const sofa = objectAt({ id: "s", type: "sofa", at: [-5000, -5000] });
    expect(relations([sofa], "s")?.roomIds).toEqual([]);
  });
});

describe("o que não é um objeto", () => {
  it("uma parede, ou um objeto que não existe, não tem relações", () => {
    const input = { project, analysis, objects: [rack] };
    expect(relationsOf(input, { entity: "wall", id: "west" })).toBeNull();
    expect(relationsOf(input, { entity: "object", id: "nada" })).toBeNull();
  });
});
