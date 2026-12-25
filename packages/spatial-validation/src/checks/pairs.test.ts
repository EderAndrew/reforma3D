import { analyzeProject } from "@repo/geometry/analysis";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import type { FurnitureObject } from "@repo/furniture/object";
import { describe, expect, it } from "vitest";
import { analyzeSpace } from "../analyze.ts";
import {
  gaps,
  objectAt,
  oneAbove,
  rugCases,
  separationCases,
  sideBySide,
  type SpatialCase,
  verticalCases,
} from "../fixtures.ts";
import type { Finding } from "../report.ts";
import { objectSolid } from "../solids/object-solid.ts";
import { relationOf } from "./pairs.ts";

const { project } = referenceHouse;
const analysis = analyzeProject(project);
const analyze = (objects: readonly FurnitureObject[]) =>
  analyzeSpace({ project, analysis, objects });

const measureOf = (finding: Finding, name: string) =>
  finding.measures.find((measure) => measure.name === name)?.valueMm;

function check({ objects, expected, unanalyzed }: SpatialCase) {
  const report = analyze(objects);
  // Estas tabelas são de pares: um móvel fora da casa também ganha o resultado de limites, conferido em bounds.test.ts.
  const pairsOnly = report.findings.filter(
    ({ category }) => category !== "K-09",
  );
  expect(
    pairsOnly.map(({ category, elements }) => [
      category,
      elements.map(({ entity, id }) => `${entity} ${id}`),
    ]),
  ).toEqual(
    expected.map(({ category, between }) => [
      category,
      between.map((id) => `object ${id}`),
    ]),
  );
  for (const [i, finding] of pairsOnly.entries()) {
    const { separationMm, sharedHeightMm } = expected[i] ?? {};
    if (separationMm !== undefined)
      expect(measureOf(finding, "separation")).toBeCloseTo(separationMm, 8);
    if (sharedHeightMm !== undefined)
      expect(measureOf(finding, "sharedHeight")).toBeCloseTo(sharedHeightMm, 8);
  }
  expect(report.unanalyzed.map(({ id }) => id)).toEqual(unanalyzed);
  expect(report.status).toBe(
    unanalyzed.length === 0 ? "complete" : "incomplete",
  );
}

const relation = (a: FurnitureObject, b: FurnitureObject) => {
  const [one, two] = [objectSolid(a), objectSolid(b)];
  if (!one || !two) throw new Error("Deveria ter volume.");
  return relationOf(one, two).kind;
};
const relationIn = (objects: readonly FurnitureObject[]) => {
  const [a, b] = objects;
  if (!a || !b) throw new Error("O caso deveria ter dois objetos.");
  return relation(a, b);
};

describe("contato e sobreposição (tabela B, SC-002)", () => {
  // O valor exato de 1 mm só é exigido em 0° e 90°.
  const cases = gaps.flatMap((gap) =>
    [0, 45, 90, 359]
      .filter((deg) => Math.abs(gap.gapMm) !== 1 || deg % 90 === 0)
      .map((deg) => ({ ...gap, deg })),
  );

  it.each(cases)("folga de $gapMm mm em $deg°", (item) => {
    const objects = sideBySide(item.gapMm, item.deg);
    const { findings } = analyze(objects);
    const [first] = findings;
    if (item.separationMm === null) {
      expect(findings).toEqual([]);
      expect(relationIn(objects)).toBe(item.gapMm > 1 ? "separate" : "contact");
    } else {
      expect(findings).toHaveLength(1);
      expect(first?.category).toBe("K-01");
      expect(first && measureOf(first, "separation")).toBeCloseTo(
        item.separationMm,
        8,
      );
      expect(first && measureOf(first, "sharedHeight")).toBe(850);
    }
  });

  it.each(gaps)("um sobre o outro, com folga de $gapMm mm", (item) => {
    const objects = oneAbove(item.gapMm);
    // O armário de cima, quando há folga, é um K-11, que é de um objeto só (height.test.ts).
    const findings = analyze(objects).findings.filter(
      ({ category }) => category !== "K-11",
    );
    const [first] = findings;
    if (item.separationMm === null) expect(findings).toEqual([]);
    else
      expect(first && measureOf(first, "sharedHeight")).toBeCloseTo(
        item.separationMm,
        8,
      );
  });
});

describe("separados, girados e sobrepostos (tabelas A e C)", () => {
  it.each(separationCases.map((item) => [item.name, item] as const))(
    "%s",
    (_name, item) => {
      check(item);
    },
  );
});

describe("regra do tapete (P-24)", () => {
  it.each(rugCases.map((item) => [item.name, item] as const))(
    "%s",
    (_name, item) => {
      check(item);
    },
  );
});

describe("relação entre dois objetos (FR-016)", () => {
  it("cadeira sob a mesa: volumes que se cruzam, sem partes que se cruzam (EC-11)", () => {
    const under = verticalCases.find(({ name }) => name.includes("2100"));
    expect(under && relationIn(under.objects)).toBe("parts-clear");
  });

  it("volumes que se cruzam e partes que só se tocam são contato (EC-74)", () => {
    // Pés de 60 × 60 e tampo de 40: a mesa de centro de 710 mm de altura encosta por baixo do tampo da mesa.
    const table = objectAt({ id: "mesa", type: "table", at: [3000, 1900] });
    const inside = objectAt({
      id: "caixa",
      type: "nightstand",
      at: [3000, 1900],
      size: [450, 350, 711],
    });
    expect(relation(table, inside)).toBe("contact");
    expect(analyze([table, inside]).findings).toEqual([]);
  });

  it("cantos que só se tocam são contato, sem resultado (EC-78)", () => {
    const a = objectAt({ id: "a", type: "cabinet", at: [2500, 1900] });
    const b = objectAt({ id: "b", type: "cabinet", at: [3300, 2450] });
    expect(relation(a, b)).toBe("contact");
    expect(analyze([a, b]).findings).toEqual([]);
  });

  it("partes que não podem ser comparadas dão possível, e nunca conflito", () => {
    const item = rugCases.find(({ unanalyzed }) => unanalyzed.length > 0);
    if (!item) throw new Error("Falta o caso.");
    expect(relationIn(item.objects)).toBe("possible-collision");
    expect(analyze(item.objects).findings[0]).toMatchObject({
      severity: "attention",
      certainty: "possible",
      measures: [],
    });
  });

  it("volumes separados bastam: sem forma e longe, a análise fica completa", () => {
    const item = rugCases.find(({ unanalyzed }) => unanalyzed.length > 0);
    const [piano] = item?.objects ?? [];
    if (!piano) throw new Error("Falta o caso.");
    const far = objectAt({ id: "longe", type: "sofa", at: [8000, 1800] });
    expect(analyze([piano, far])).toMatchObject({
      status: "complete",
      findings: [],
    });
  });
});

describe("lugar do resultado (FR-110)", () => {
  it("é um ponto comum aos dois e os ambientes que eles ocupam", () => {
    const [first] = analyze([
      objectAt({ id: "a", type: "sofa", at: [3000, 1900] }),
      objectAt({ id: "b", type: "sofa", at: [3000, 1900] }),
    ]).findings;
    expect(first?.place).toEqual({
      point: { x: 3000, y: 1900 },
      roomIds: ["living"],
    });
  });

  it("fora da casa, não há ambiente", () => {
    const outside = separationCases.find(({ name }) => name.includes("fora"));
    const [first] = analyze(outside?.objects ?? []).findings;
    expect(first?.place.roomIds).toEqual([]);
  });
});
