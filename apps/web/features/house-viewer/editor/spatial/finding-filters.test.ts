import type { Finding, Severity } from "@repo/spatial-validation/analyze";
import { describe, expect, it } from "vitest";

import {
  countToShow,
  filterFindings,
  INITIAL_VIEW,
  isFiltering,
  neighboursOf,
  NO_FILTERS,
  roomOptionsOf,
  sequenceOf,
  STEP,
  withFilters,
} from "./finding-filters";

const finding = (
  key: string,
  severity: Severity,
  roomIds: string[],
  category: Finding["category"] = "K-01",
): Finding => ({
  key,
  category,
  severity,
  certainty: "identified",
  elements: [],
  measures: [],
  place: { point: { x: 0, y: 0 }, roomIds },
});

const FINDINGS = [
  finding("a", "conflict", ["sala"]),
  finding("b", "conflict", ["quarto"]),
  finding("c", "attention", ["sala", "quarto"], "K-05"),
  finding("d", "info", [], "K-09"),
];

const keys = (findings: readonly Finding[]) => findings.map(({ key }) => key);

describe("filterFindings (FR-135, FR-137)", () => {
  it("sem filtro, devolve a própria lista", () => {
    expect(filterFindings(FINDINGS, NO_FILTERS)).toBe(FINDINGS);
    expect(isFiltering(NO_FILTERS)).toBe(false);
  });

  it("filtra por gravidade", () => {
    const filters = { ...NO_FILTERS, severity: "conflict" as const };
    expect(keys(filterFindings(FINDINGS, filters))).toEqual(["a", "b"]);
    expect(isFiltering(filters)).toBe(true);
  });

  it("filtra por ambiente, e um resultado de dois ambientes aparece nos dois", () => {
    const inRoom = (room: string) =>
      keys(filterFindings(FINDINGS, { ...NO_FILTERS, room }));
    expect(inRoom("room:sala")).toEqual(["a", "c"]);
    expect(inRoom("room:quarto")).toEqual(["b", "c"]);
    expect(inRoom("outside")).toEqual(["d"]);
  });

  it("junta os dois filtros e não muda a lista original", () => {
    expect(
      keys(
        filterFindings(FINDINGS, { severity: "attention", room: "room:sala" }),
      ),
    ).toEqual(["c"]);
    expect(FINDINGS).toHaveLength(4);
  });
});

describe("roomOptionsOf", () => {
  const nameOf = (id: string) => (id === "sala" ? "Sala" : "Quarto");

  it("só os ambientes com resultados, em ordem de nome, e o lado de fora no fim", () => {
    expect(roomOptionsOf(FINDINGS, "all", nameOf)).toEqual([
      { value: "room:quarto", label: "Quarto" },
      { value: "room:sala", label: "Sala" },
      { value: "outside", label: "Fora dos ambientes" },
    ]);
  });

  it("o ambiente escolhido continua na lista quando os resultados dele somem", () => {
    expect(roomOptionsOf([], "room:sala", nameOf)).toEqual([
      { value: "room:sala", label: "Sala" },
    ]);
  });
});

describe("a quantidade mostrada", () => {
  it("volta a 50 quando o filtro muda", () => {
    const view = { filters: NO_FILTERS, shown: 150, shownInfos: 100 };
    const filters = { ...NO_FILTERS, severity: "info" as const };
    expect(withFilters(view, filters)).toEqual({
      filters,
      shown: STEP,
      shownInfos: STEP,
    });
    expect(INITIAL_VIEW.shown).toBe(50);
  });

  it("chega de 50 em 50 ao item pedido", () => {
    expect(countToShow(0)).toBe(50);
    expect(countToShow(49)).toBe(50);
    expect(countToShow(50)).toBe(100);
    expect(countToShow(120)).toBe(150);
  });
});

describe("anterior e próximo", () => {
  it("segue a ordem da tela: por categoria, e as informações por último", () => {
    const mixed = [
      finding("x", "conflict", [], "K-05"),
      finding("y", "conflict", [], "K-06"),
      finding("z", "attention", [], "K-05"),
      finding("i", "info", [], "K-01"),
    ];
    expect(keys(sequenceOf(mixed))).toEqual(["x", "z", "y", "i"]);
  });

  it("dá o vizinho de cada lado, e nenhum nas pontas", () => {
    expect(neighboursOf(FINDINGS, "a")).toEqual({
      index: 0,
      previous: undefined,
      next: FINDINGS[1],
    });
    expect(neighboursOf(FINDINGS, "d")).toEqual({
      index: 3,
      previous: FINDINGS[2],
      next: undefined,
    });
  });
});
