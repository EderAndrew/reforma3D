import { EMPTY_BUDGET } from "@repo/materials-budget/budget";
import { analyzeProject } from "@repo/geometry/analysis";
import { unfinishedHouse } from "@repo/geometry/fixtures/draft";
import { invalidCases } from "@repo/geometry/fixtures/invalid";
import { atLimit, furnishedHouse, overLimit } from "@repo/furniture/fixtures";
import { MAX_OBJECTS } from "@repo/furniture/limits";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import {
  MAX_OPENINGS,
  MAX_WALL_HEIGHT_MM,
  MAX_WALLS,
} from "@repo/geometry/limits";
import { describe, expect, it } from "vitest";
import { EMPTY_APPEARANCE } from "./appearance.ts";
import { EMPTY_OBJECTS, openHouse } from "./house.ts";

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

const furnished = furnishedHouse.objects.map(({ object }) => object);

describe("openHouse com objetos (FR-150, FR-154, SEC-004, SEC-007)", () => {
  it("usa EMPTY_OBJECTS como padrão, e a casa sem objetos é a de antes", () => {
    const opened = openHouse(project);
    if (!opened.ok) throw new Error(opened.reason);
    expect(opened.house.objects).toBe(EMPTY_OBJECTS);
    expect(EMPTY_OBJECTS).toEqual([]);
    expect(Object.isFrozen(EMPTY_OBJECTS)).toBe(true);
    expect(openHouse(project, EMPTY_APPEARANCE, []).ok).toBe(true);
    const empty = openHouse(project, EMPTY_APPEARANCE, []);
    expect(empty.ok && empty.house.objects).toBe(EMPTY_OBJECTS);
  });

  it("aceita a casa mobiliada e guarda os objetos conferidos", () => {
    const opened = openHouse(project, EMPTY_APPEARANCE, furnished);
    if (!opened.ok) throw new Error(opened.reason);
    expect(opened.house.objects).toEqual(furnished);
  });

  it("aceita 200 objetos e recusa 201, sem olhar o conteúdo (SEC-004)", () => {
    const limit = atLimit.objects.map(({ object }) => object);
    expect(limit).toHaveLength(MAX_OBJECTS);
    expect(openHouse(project, EMPTY_APPEARANCE, limit).ok).toBe(true);
    expect(
      openHouse(
        project,
        EMPTY_APPEARANCE,
        overLimit.objects.map(({ object }) => object),
      ),
    ).toEqual({
      ok: false,
      reason: "invalid-objects",
      problem: { kind: "too-many" },
    });
  });

  it("normaliza a ordem pela identidade, qualquer que seja a de entrada", () => {
    const [first, second, third] = furnished;
    if (!first || !second || !third) throw new Error("fixture");
    const shuffled = [
      { ...third, id: "objeto-10" },
      { ...first, id: "objeto-2" },
      { ...second, id: "objeto-1" },
      { ...first, id: "zebra" },
    ];
    const opened = openHouse(project, EMPTY_APPEARANCE, shuffled);
    if (!opened.ok) throw new Error(opened.reason);
    expect(opened.house.objects.map(({ id }) => id)).toEqual([
      "objeto-1",
      "objeto-2",
      "objeto-10",
      "zebra",
    ]);
  });

  it("recusa o primeiro objeto errado com o índice e sem o nome", () => {
    const [first, second] = furnished;
    if (!first || !second) throw new Error("fixture");
    const broken = { ...second, widthMm: 1, name: "Segredo da família" };
    const result = openHouse(project, EMPTY_APPEARANCE, [first, broken]);
    expect(result).toMatchObject({
      ok: false,
      reason: "invalid-objects",
      problem: { kind: "object", index: 1, issue: { code: "out-of-range" } },
    });
    expect(JSON.stringify(result)).not.toContain("Segredo");
  });

  it("recusa estrutura errada como `structure`, e campo a mais", () => {
    const [first] = furnished;
    if (!first) throw new Error("fixture");
    for (const bad of [
      { ...first, extra: 1 },
      { ...first, widthMm: 1.5 },
      { ...first, position: { xMm: Number("Infinity"), yMm: 0 } },
      null,
      "objeto",
    ])
      expect(openHouse(project, EMPTY_APPEARANCE, [bad])).toEqual({
        ok: false,
        reason: "invalid-objects",
        problem: { kind: "object", index: 0, issue: "structure" },
      });
  });

  it("recusa identidades repetidas, com o índice do segundo, só depois de conferir cada um", () => {
    const [first, second] = furnished;
    if (!first || !second) throw new Error("fixture");
    expect(
      openHouse(project, EMPTY_APPEARANCE, [first, second, { ...second }]),
    ).toEqual({
      ok: false,
      reason: "invalid-objects",
      problem: { kind: "duplicate-id", index: 2 },
    });
    expect(
      openHouse(project, EMPTY_APPEARANCE, [
        first,
        { ...first },
        { ...second, widthMm: 1 },
      ]),
    ).toMatchObject({ problem: { kind: "object", index: 2 } });
  });

  it("recusa o que não é lista, sem exceção", () => {
    for (const input of [null, 1, "x", {}, () => []])
      expect(openHouse(project, EMPTY_APPEARANCE, input)).toMatchObject({
        reason: "invalid-objects",
      });
  });

  it("confere os objetos depois da aparência", () => {
    const appearance = {
      walls: [],
      floors: [{ roomId: "attic", color: "#ffffff" }],
    };
    expect(openHouse(project, appearance, [null])).toMatchObject({
      reason: "invalid-appearance",
    });
  });

  it("não altera a entrada, e a casa guarda cópias normalizadas (-0 vira 0)", () => {
    const [first] = furnished;
    if (!first) throw new Error("fixture");
    const input = [
      { ...first, position: { xMm: -0, yMm: first.position.yMm } },
    ];
    const snapshot = JSON.stringify(input);
    const opened = openHouse(project, EMPTY_APPEARANCE, input);
    if (!opened.ok) throw new Error(opened.reason);
    expect(JSON.stringify(input)).toBe(snapshot);
    const [stored] = opened.house.objects;
    expect(stored).not.toBe(input[0]);
    expect(Object.is(stored?.position.xMm, 0)).toBe(true);
  });

  it("ordena identidades de formato diferente pelo texto, depois do número", () => {
    const [first] = furnished;
    if (!first) throw new Error("fixture");
    const ids = ["b", "objeto-3", "a", "objeto-20"];
    const opened = openHouse(
      project,
      EMPTY_APPEARANCE,
      ids.map((id) => ({ ...first, id })),
    );
    if (!opened.ok) throw new Error(opened.reason);
    expect(opened.house.objects.map(({ id }) => id)).toEqual([
      "objeto-3",
      "objeto-20",
      "a",
      "b",
    ]);
  });
});

describe("orçamento (SPEC-007)", () => {
  const paint = { id: "material-1", type: "paint", name: "Tinta A" };
  const application = {
    wallId: "south",
    side: "left",
    roomId: "living",
    materialId: "material-1",
  };
  const budget = (parts: object) => ({ ...EMPTY_BUDGET, ...parts });
  const open = (value: unknown) =>
    openHouse(referenceHouse.project, undefined, undefined, value);

  it("com três argumentos, o orçamento é o vazio, sempre a mesma referência", () => {
    for (const result of [
      openHouse(referenceHouse.project),
      openHouse(referenceHouse.project, undefined, []),
      open(budget({ materials: [] })),
    ]) {
      if (!result.ok) throw new Error(result.reason);
      expect(result.house.budget).toBe(EMPTY_BUDGET);
    }
  });

  it("guarda uma cópia do que confere contra a casa", () => {
    const input = budget({ materials: [paint], walls: [application] });
    const result = open(input);
    if (!result.ok) throw new Error(result.reason);
    expect(result.house.budget).toEqual(input);
    expect(result.house.budget.walls).not.toBe(input.walls);
  });

  it.each([
    [{ kind: "malformed" }, { materials: {} }],
    [
      { kind: "too-many", part: "materials" },
      { materials: Array.from({ length: 101 }, () => paint) },
    ],
    [
      { kind: "repeated", part: "materials", index: 1 },
      { materials: [paint, paint] },
    ],
    [
      { kind: "invalid", part: "materials", index: 0 },
      { materials: [{ ...paint, coats: 0 }] },
    ],
    [
      { kind: "unknown-reference", part: "walls", index: 0 },
      { materials: [paint], walls: [{ ...application, wallId: "attic" }] },
    ],
    [
      { kind: "unknown-reference", part: "objectPrices", index: 0 },
      { objectPrices: [{ objectId: "objeto-1", priceCents: 1 }] },
    ],
  ])("recusa a casa com %j", (problem, parts) => {
    expect(open(budget(parts))).toEqual({
      ok: false,
      reason: "invalid-budget",
      problem,
    });
  });
});
