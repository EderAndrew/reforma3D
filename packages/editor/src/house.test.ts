import { analyzeProject } from "@repo/geometry/analysis";
import { unfinishedHouse } from "@repo/geometry/fixtures/draft";
import { invalidCases } from "@repo/geometry/fixtures/invalid";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import {
  MAX_OPENINGS,
  MAX_WALL_HEIGHT_MM,
  MAX_WALLS,
} from "@repo/geometry/limits";
import { describe, expect, it } from "vitest";
import { EMPTY_APPEARANCE } from "./appearance.ts";
import { openHouse } from "./house.ts";

const { project } = referenceHouse;

describe("openHouse", () => {
  it("reúne o projeto validado, a análise dele e a aparência", () => {
    const opened = openHouse(project);
    if (!opened.ok) throw new Error(opened.reason);
    expect(opened.house.project).toEqual(project);
    expect(opened.house.analysis).toEqual(analyzeProject(project));
    expect(opened.house.appearance).toEqual(EMPTY_APPEARANCE);
  });

  it("recusa o conjunto se só a aparência está errada, e o contrário (EC-49)", () => {
    const appearance = {
      walls: [],
      floors: [{ roomId: "attic", color: "#ffffff" }],
    };
    expect(openHouse(project, appearance)).toEqual({
      ok: false,
      reason: "invalid-appearance",
      problem: "unknown-reference",
    });
    expect(
      openHouse({ ...project, walls: [] }, EMPTY_APPEARANCE),
    ).toMatchObject({ ok: false, reason: "invalid-project" });
  });

  it.each([undefined, null, 1, "casa", [], {}, () => project])(
    "recusa %j sem exceção",
    (input) => {
      expect(openHouse(input)).toMatchObject({
        ok: false,
        reason: "invalid-project",
      });
    },
  );

  it("recusa rascunho, projeto incompleto e cada projeto inválido, com os problemas", () => {
    expect(openHouse(unfinishedHouse.draft).ok).toBe(false);
    const incomplete = {
      ...project,
      walls: project.walls.map((wall) => ({
        ...wall,
        height: { value: null, source: null, status: "unknown" },
      })),
    };
    expect(openHouse(incomplete)).toMatchObject({
      reason: "invalid-project",
      outcome: "incomplete",
    });
    for (const item of invalidCases)
      if (item.kind === "project") {
        const opened = openHouse(item.input);
        expect(opened).toMatchObject({ ok: false, outcome: "invalid" });
        expect(
          !opened.ok &&
            opened.reason === "invalid-project" &&
            opened.issues.length,
        ).toBe(1);
      }
  });

  it("uma marca falsa não é prova (SEC-002)", () => {
    const opened = openHouse(project);
    if (!opened.ok) throw new Error(opened.reason);
    const forged = { ...opened.house.project, walls: [] };
    expect(openHouse(forged).ok).toBe(false);
  });

  it("valem os limites do Geometry Core, no máximo e logo além (SEC-003)", () => {
    const withHeight = (value: number) => ({
      ...project,
      walls: project.walls.map((wall) => ({
        ...wall,
        height: { ...wall.height, value },
      })),
    });
    expect(openHouse(withHeight(MAX_WALL_HEIGHT_MM)).ok).toBe(true);
    expect(openHouse(withHeight(MAX_WALL_HEIGHT_MM + 1)).ok).toBe(false);
    const [wall] = project.walls;
    const [opening] = project.openings;
    const repeated = (item: object | undefined, count: number) =>
      Array.from({ length: count }, (_, index) => ({
        ...item,
        id: `item-${String(index)}`,
      }));
    for (const excess of [
      { walls: repeated(wall, MAX_WALLS + 1) },
      { openings: repeated(opening, MAX_OPENINGS + 1) },
    ])
      expect(openHouse({ ...project, ...excess })).toMatchObject({
        issues: [{ code: "limit.exceeded" }],
      });
  });

  it("não altera a entrada nem a guarda: mudar o original depois não muda a casa", () => {
    const input = structuredClone(project) as { name: string };
    const snapshot = JSON.stringify(input);
    const opened = openHouse(input);
    expect(JSON.stringify(input)).toBe(snapshot);
    input.name = "Outro nome";
    expect(opened.ok && opened.house.project.name).toBe(project.name);
  });
});
