import { describe, expect, it } from "vitest";
import { type ElementRef, findingOf, reportOf } from "./report.ts";

const object = (id: string): ElementRef => ({ entity: "object", id });
const place = { point: { x: 0, y: 0 }, roomIds: [] };
const between = (category: "K-01" | "K-02" | "K-03", a: string, b: string) =>
  findingOf(category, [object(a), object(b)], [], place);

describe("identidade (FR-111, FR-113, FR-114)", () => {
  it("tem a categoria e os elementos, com tipo", () => {
    const keys = [
      between("K-01", "a", "b"),
      between("K-02", "a", "b"),
      findingOf("K-02", [object("a"), { entity: "wall", id: "b" }], [], place),
      findingOf(
        "K-02",
        [object("a"), { entity: "opening", id: "b" }],
        [],
        place,
      ),
    ].map(({ key }) => key);
    expect(new Set(keys).size).toBe(4);
  });

  it("não se confunde com identidades que têm separadores", () => {
    const wall = (id: string): ElementRef => ({ entity: "wall", id });
    const one = findingOf("K-02", [wall('x","wall","y'), wall("z")], [], place);
    const two = findingOf("K-02", [wall("x"), wall('y","wall","z')], [], place);
    expect(one.key).not.toBe(two.key);
  });

  it("um resultado repetido aparece uma vez", () => {
    const report = reportOf(
      [between("K-01", "a", "b"), between("K-01", "a", "b")],
      [],
      "checked",
    );
    expect(report.findings).toHaveLength(1);
    expect(report.counts.conflict).toBe(1);
  });
});

describe("gravidade e certeza (FR-101, FR-102)", () => {
  it.each([
    ["K-01", "conflict", "identified"],
    ["K-02", "attention", "possible"],
    ["K-03", "info", "identified"],
  ] as const)("%s: %s, %s", (category, severity, certainty) => {
    expect(between(category, "a", "b")).toMatchObject({ severity, certainty });
  });
});

describe("relatório (FR-103, FR-112)", () => {
  it("ordena por gravidade, categoria e identidade, sem o idioma do navegador", () => {
    const report = reportOf(
      [
        between("K-03", "a", "b"),
        between("K-01", "a", "é"),
        between("K-02", "a", "b"),
        between("K-01", "a", "z"),
        between("K-01", "B", "c"),
      ],
      [],
      "checked",
    );
    expect(
      report.findings.map(({ category, elements }) => [
        category,
        ...elements.map(({ id }) => id),
      ]),
    ).toEqual([
      ["K-01", "B", "c"],
      ["K-01", "a", "z"],
      ["K-01", "a", "é"],
      ["K-02", "a", "b"],
      ["K-03", "a", "b"],
    ]);
    expect(report.counts).toEqual({ conflict: 3, attention: 1, info: 1 });
  });

  it("completo só sem elemento por analisar, citado uma vez e em ordem", () => {
    expect(reportOf([], [], "checked")).toMatchObject({
      status: "complete",
      unanalyzed: [],
    });
    expect(
      reportOf([], [object("b"), object("a"), object("b")], "checked"),
    ).toMatchObject({
      status: "incomplete",
      unanalyzed: [object("a"), object("b")],
    });
  });
});
