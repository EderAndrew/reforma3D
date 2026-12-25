import { analyzeProject } from "@repo/geometry/analysis";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import type { FurnitureObject } from "@repo/furniture/object";
import { describe, expect, it } from "vitest";

import { distancesAround } from "./distances.ts";
import { objectAt } from "./fixtures.ts";

/**
 * Quanto sobra em volta do móvel (SPEC-006, US-006, FR-080 a FR-085). A casa é a de referência, e os valores da
 * tabela "Distâncias" são os de contracts/fixtures.md, feitos à mão.
 */
const { project } = referenceHouse;
const analysis = analyzeProject(project);

const around = (objects: readonly FurnitureObject[], id: string) =>
  distancesAround({ project, analysis, objects }, id);

const wall = (id: string) => ({ entity: "wall", id });
const object = (id: string) => ({ entity: "object", id });
const free = (valueMm: number, obstacle: object) => ({
  kind: "free",
  valueMm,
  obstacle,
});

const sofa = objectAt({ id: "sofa", type: "sofa", at: [3000, 1900] });
const SOFA = {
  front: free(1450, wall("south")),
  // Passa pelo limite virtual entre a sala e a cozinha.
  back: free(3750, wall("north")),
  right: free(1900, wall("middle")),
  // A divisória acaba antes da faixa.
  left: free(2000, wall("west")),
};

describe("tabela 'Distâncias' das fixtures (SC-008)", () => {
  it("o sofá em (3000, 1900)", () => {
    expect(around([sofa], "sofa")).toEqual(SOFA);
  });

  it("os lados são os do móvel, e giram com ele (EC-07)", () => {
    const turned = { ...sofa, rotationDeg: 90 };
    expect(around([turned], "sofa")).toEqual({
      front: free(2450, wall("middle")),
      // Girado, a faixa alcança a ponta da divisória.
      back: free(950, wall("partition")),
      right: free(3200, wall("north")),
      left: free(900, wall("south")),
    });
  });
});

describe("o que é obstáculo (FR-080, FR-084)", () => {
  it("outro móvel, pela parte mais próxima", () => {
    const table = objectAt({
      id: "mesa",
      type: "coffee-table",
      at: [3000, 500],
    });
    expect(around([sofa, table], "sofa")?.front).toEqual(
      free(650, object("mesa")),
    );
  });

  it("um tapete no chão não conta", () => {
    const rug = objectAt({ id: "tapete", type: "rug", at: [3000, 800] });
    expect(around([sofa, rug], "sofa")).toEqual(SOFA);
  });

  it("um tapete erguido conta", () => {
    const rug = objectAt({
      id: "tapete",
      type: "rug",
      at: [3000, 500],
      elevation: 400,
    });
    expect(around([sofa, rug], "sofa")?.front).toEqual(
      free(250, object("tapete")),
    );
  });

  it("o que está acima da altura dele não conta", () => {
    const picture = objectAt({
      id: "quadro",
      type: "picture",
      at: [3000, 800],
      elevation: 1200,
    });
    expect(around([sofa, picture], "sofa")).toEqual(SOFA);
  });

  it("o que só encosta na borda da faixa não conta", () => {
    // O armário ocupa x de 1200 a 2000,5: entra 0,5 mm na faixa do sofá.
    const cabinet = objectAt({
      id: "a",
      type: "cabinet",
      at: [1600.5, 500],
    });
    expect(around([sofa, cabinet], "sofa")).toEqual(SOFA);
  });

  it("um vão não conta: a medida segue até o próximo obstáculo", () => {
    // De frente para a porta do quarto, em `middle`.
    const cabinet = objectAt({ id: "a", type: "cabinet", at: [5000, 900] });
    expect(around([cabinet], "a")?.right).toEqual(free(4600, wall("east")));
  });
});

describe("zero, ocupado e nada (FR-085)", () => {
  it("encostado a até 1 mm é zero", () => {
    const cabinet = objectAt({ id: "a", type: "cabinet", at: [400.8, 2000] });
    expect(around([cabinet], "a")?.left).toEqual(free(0, wall("west")));
  });

  it("o que cruza o plano da face já ocupa aquele lado (EC-81)", () => {
    const chair = objectAt({ id: "cadeira", type: "chair", at: [3000, 2300] });
    const table = objectAt({ id: "mesa", type: "table", at: [3000, 1900] });
    expect(around([chair, table], "cadeira")?.front).toEqual({
      kind: "inside",
      obstacle: object("mesa"),
    });
  });

  // De frente para a janela da sala, na altura dela, não há nada dentro da casa.
  const atWindow = objectAt({
    id: "a",
    type: "cabinet",
    at: [4000, 1000],
    elevation: 1000,
  });

  it("sem obstáculo até o fim da casa, nada", () => {
    expect(around([atWindow], "a")?.front).toEqual({ kind: "none" });
  });

  it("o que está além da casa não conta", () => {
    const outside = objectAt({
      id: "fora",
      type: "wardrobe",
      at: [4000, -1000],
    });
    expect(around([atWindow, outside], "a")?.front).toEqual({ kind: "none" });
  });
});

describe("sem distâncias", () => {
  it("um móvel todo fora da casa", () => {
    const lost = objectAt({ id: "s", type: "sofa", at: [-5000, -5000] });
    expect(around([lost], "s")).toBeNull();
  });

  it("um móvel em parte fora tem distâncias", () => {
    const half = objectAt({ id: "s", type: "sofa", at: [-100, 2000] });
    expect(around([half], "s")?.right).toEqual(free(5000, wall("middle")));
  });

  it("um objeto que não existe", () => {
    expect(around([sofa], "nada")).toBeNull();
  });
});
