import { stacked } from "@repo/furniture/fixtures";
import type { FurnitureObject } from "@repo/furniture/object";
import { analyzeProject } from "@repo/geometry/analysis";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import type { Project } from "@repo/geometry/project";
import { describe, expect, it } from "vitest";

import { analyzeSpace } from "../analyze.ts";
import { objectAt } from "../fixtures.ts";

/** K-10 e K-11 na Casa F (SPEC-006, FR-041 a FR-043, EC-18, EC-38, tabelas D, F e I). Paredes de 2700. */

const house = referenceHouse.project;

const reportOf = (objects: readonly FurnitureObject[], project = house) =>
  analyzeSpace({ project, analysis: analyzeProject(project), objects });

const heightsOf = (objects: readonly FurnitureObject[], project = house) =>
  reportOf(objects, project)
    .findings.filter(
      ({ category }) => category === "K-10" || category === "K-11",
    )
    .map(({ category, elements, measures }) => [
      category,
      elements.map(({ id }) => id).join(),
      Object.fromEntries(
        measures.map(({ name, valueMm }) => [name, Math.round(valueMm)]),
      ),
    ]);

const wardrobe = (heightMm: number, at: [number, number] = [8000, 300]) =>
  objectAt({
    id: "g",
    type: "wardrobe",
    at,
    rotation: 180,
    size: [2000, 550, heightMm],
  });

/** Uma planta solta no meio da sala, na elevação pedida. */
const plant = (elevation: number, at: [number, number] = [3000, 1900]) =>
  objectAt({ id: "p", type: "plant", at, elevation });

/** A Casa F com a altura de algumas paredes trocada. */
const withWallHeights = (heights: Record<string, number>): Project => ({
  ...house,
  walls: house.walls.map((wall) => {
    const value = heights[wall.id];
    return value === undefined
      ? wall
      : { ...wall, height: { ...wall.height, value, status: "confirmed" } };
  }),
});

describe("K-10: mais alto que as paredes do ambiente (FR-043)", () => {
  it("guarda-roupa de 2750 em paredes de 2700", () => {
    expect(heightsOf([wardrobe(2750)])).toEqual([
      ["K-10", "g", { objectTop: 2750, wallTop: 2700 }],
    ]);
  });

  it("é atenção dita como possível", () => {
    const [finding] = reportOf([wardrobe(2750)]).findings.filter(
      ({ category }) => category === "K-10",
    );
    expect(finding).toMatchObject({
      severity: "attention",
      certainty: "possible",
    });
  });

  it("o topo na altura das paredes, ou até 1 mm acima, não conta", () => {
    expect(heightsOf([wardrobe(2700)])).toEqual([]);
    expect(heightsOf([wardrobe(2701)])).toEqual([]);
  });

  it("vale a parede mais alta do ambiente, e não a meia parede (EC-38)", () => {
    const project = withWallHeights({ partition: 1000 });
    expect(heightsOf([wardrobe(2000, [1200, 700])], project)).toEqual([]);
  });

  it("sem nenhum ambiente ocupado, nada é dito", () => {
    expect(heightsOf([wardrobe(2750, [-5000, -5000])])).toEqual([]);
  });
});

describe("K-11: sem nada encostado (FR-042, EC-18)", () => {
  it("um quadro solto, e a planta encostada na mesa (stacked)", () => {
    const objects = stacked.objects.map(({ object }) => object);
    const picture = objects.find(({ type }) => type === "picture");
    expect(heightsOf(objects)).toEqual([
      ["K-11", picture?.id, { floorDistance: 1200 }],
    ]);
  });

  it("um objeto elevado sem nada embaixo nem ao lado, só como informação", () => {
    expect(heightsOf([plant(200)])).toEqual([
      ["K-11", "p", { floorDistance: 200 }],
    ]);
    expect(reportOf([plant(200)]).counts).toEqual({
      conflict: 0,
      attention: 0,
      info: 1,
    });
  });

  it("um tapete a 200 do chão, no meio de uma passagem: o vão não segura nada (tabela F)", () => {
    const rug = objectAt({
      id: "t",
      type: "rug",
      at: [5950, 4450],
      size: [2000, 800, 10],
      elevation: 200,
    });
    expect(heightsOf([rug])).toEqual([["K-11", "t", { floorDistance: 200 }]]);
  });

  it("até 1 mm do chão está no chão", () => {
    expect(heightsOf([plant(1)])).toEqual([]);
  });

  it("um objeto encostado de lado em uma parede não é dito solto", () => {
    // O lado do armário na face da parede `west`, como na tabela E.
    const cabinet = objectAt({
      id: "a",
      type: "cabinet",
      at: [400, 2000],
      elevation: 1500,
    });
    expect(heightsOf([cabinet])).toEqual([]);
  });

  it("sobre o peitoril de uma janela, encosta na parede (tabela F)", () => {
    const cabinet = objectAt({
      id: "a",
      type: "cabinet",
      at: [4000, 225],
      rotation: 180,
      elevation: 900,
    });
    expect(heightsOf([cabinet])).toEqual([]);
  });

  it("um objeto que se sobrepõe a outro não é dito solto", () => {
    const objects = [
      objectAt({ id: "rack", type: "tv-stand", at: [3000, 1900] }),
      objectAt({
        id: "tv",
        type: "television",
        at: [3000, 1900],
        elevation: 400,
      }),
    ];
    expect(heightsOf(objects)).toEqual([]);
  });

  it("um objeto que atravessa uma parede não é dito solto", () => {
    expect(heightsOf([plant(1200, [5950, 2000])])).toEqual([]);
  });

  it("contato só por um canto não conta como encostado (FR-024)", () => {
    const below = objectAt({ id: "a", type: "cabinet", at: [3000, 1900] });
    // O canto de baixo de `b` toca o canto de cima de `a`: nenhuma área em comum.
    const above = objectAt({
      id: "b",
      type: "cabinet",
      at: [3800, 2450],
      elevation: 850,
    });
    expect(heightsOf([below, above])).toEqual([
      ["K-11", "b", { floorDistance: 850 }],
    ]);
  });
});
