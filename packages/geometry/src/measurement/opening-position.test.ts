import { describe, expect, it } from "vitest";
import { buildOpening, buildProject, buildWall } from "../fixtures/build.ts";
import { integratedRooms } from "../fixtures/integrated.ts";
import { referenceHouse } from "../fixtures/reference-house.ts";
import { reverseWall } from "../project/reverse-wall.ts";
import type { Project } from "../project/types.ts";
import { analyzeProject } from "./analyze.ts";
import { offsetForGap, openingGapOf } from "./opening-position.ts";

/** Cantos feitos à mão em specs/004-interactive-residential-editor/contracts/fixtures.md, E8. */

const { project: house } = referenceHouse;
const analysis = analyzeProject(house);

describe("openingGapOf", () => {
  it.each([
    ["front-door", "west", 300],
    ["living-window", "partition", 1400],
    ["bedroom-door", "south", 500],
    ["laundry-passage", "bedroom-north", 400],
    ["kitchen-window", "north", 400],
    ["bath-door", "bath-west", 500],
    ["service-door", "bath-west", 600],
    ["bedroom-window", "south", 1000],
    ["bath-window", "bedroom-north", 900],
  ])("%s: canto com %s, a %d mm", (id, cornerWallId, gapMm) => {
    expect(openingGapOf(analysis, id)).toMatchObject({
      cornerWallId,
      gapMm: expect.closeTo(gapMm, 6) as unknown,
    });
  });

  it("prefere o lado em que o canto é de parede: a passagem mede pela lavanderia", () => {
    // Pela cozinha, o trecho começa no limite virtual, a 200 mm.
    expect(openingGapOf(analysis, "laundry-passage")).toMatchObject({
      side: "right",
      roomId: "laundry",
    });
    expect(openingGapOf(analysis, "bedroom-door")).toMatchObject({
      side: "left",
      roomId: "living",
    });
  });

  it("canto que é limite virtual dos dois lados: sem parede", () => {
    const project: Project = {
      ...integratedRooms.project,
      openings: [
        buildOpening("door", "door", "south", {
          offsetMm: 4000,
          widthMm: 800,
          heightMm: 2100,
        }),
      ],
    };
    // O limite encosta em X = 3.500, e a porta começa em −75 + 4.000 = 3.925.
    expect(openingGapOf(analyzeProject(project), "door")).toEqual({
      side: "left",
      roomId: "kitchen",
      gapMm: expect.closeTo(425, 6) as unknown,
      cornerWallId: null,
    });
  });

  it("vão que atravessa o limite virtual: conta do trecho em que começa", () => {
    const project: Project = {
      ...integratedRooms.project,
      openings: [
        buildOpening("wide", "window", "south", {
          offsetMm: 3000,
          widthMm: 1200,
          heightMm: 1000,
          elevationMm: 900,
        }),
      ],
    };
    expect(openingGapOf(analyzeProject(project), "wide")).toMatchObject({
      roomId: "living",
      gapMm: expect.closeTo(2925, 6) as unknown,
      cornerWallId: "west",
    });
  });

  it("parede sem ambiente: conta da ponta, sem canto", () => {
    const project = {
      ...buildProject("alone", "Parede", [
        buildWall("wall", [0, 0], [4000, 0], 100),
      ]),
      openings: [
        buildOpening("door", "door", "wall", {
          offsetMm: 700,
          widthMm: 800,
          heightMm: 2100,
        }),
      ],
    };
    expect(openingGapOf(analyzeProject(project), "door")).toEqual({
      side: "left",
      roomId: null,
      gapMm: 700,
      cornerWallId: null,
    });
  });

  it("abertura inexistente ou sem medida", () => {
    expect(openingGapOf(analysis, "nowhere")).toBeNull();
  });
});

describe("offsetForGap", () => {
  it("ida e volta preserva a posição, também com a parede invertida", () => {
    for (const { id: wallId } of house.walls) {
      const reversed = reverseWall(house, wallId);
      if (!reversed.ok) throw new Error("A parede existe.");
      for (const project of [house, reversed.value]) {
        const measured = analyzeProject(project);
        for (const { id, offset } of project.openings) {
          const gap = openingGapOf(measured, id);
          expect(
            offsetForGap(project, measured, id, gap?.gapMm ?? Number.NaN),
          ).toBeCloseTo(offset.value, 6);
        }
      }
    }
  });

  it("afastar a porta do canto em 250 mm soma 250 mm à posição", () => {
    expect(offsetForGap(house, analysis, "bedroom-door", 750)).toBeCloseTo(
      825,
      6,
    );
  });

  it("recusa distância não finita e abertura inexistente", () => {
    for (const gapMm of [Number.NaN, Infinity])
      expect(offsetForGap(house, analysis, "bedroom-door", gapMm)).toBeNull();
    expect(offsetForGap(house, analysis, "nowhere", 10)).toBeNull();
  });
});
