import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import type { Project } from "@repo/geometry/project";
import { describe, expect, it } from "vitest";

import { forbiddenWordsIn } from "../review-texts";

import { allWallsHeightOf } from "./all-walls-height";

const NBSP = " ";
const F = referenceHouse.project;

const withHeights = (heights: Readonly<Record<string, number>>): Project => ({
  ...F,
  walls: F.walls.map((wall) => ({
    ...wall,
    height: { ...wall.height, value: heights[wall.id] ?? wall.height.value },
  })),
});

describe("allWallsHeightOf: a ação ao lado do campo de altura (FR-105, E12)", () => {
  it("todas com 2,70 e o pedido 3,00: muda 8 de 8, sem destaque", () => {
    expect(allWallsHeightOf(F, "3,00")).toEqual({
      available: true,
      heightMm: 3000,
      changing: 8,
      total: 8,
      summary: `Muda 8 de 8 paredes para 3,00${NBSP}m. Hoje todas têm 2,70${NBSP}m.`,
      hasDifferent: false,
    });
  });

  it("alturas diferentes: o resumo traz o intervalo e pede atenção (E12, linha 2)", () => {
    // `middle` com 3,00 e `partition` com 1,00: a mureta que o resumo manda conferir.
    expect(
      allWallsHeightOf(withHeights({ middle: 3000, partition: 1000 }), "3"),
    ).toEqual({
      available: true,
      heightMm: 3000,
      changing: 7,
      total: 8,
      summary: `Muda 7 de 8 paredes para 3,00${NBSP}m. Hoje elas vão de 1,00 a 3,00${NBSP}m. Confira se alguma é uma mureta.`,
      hasDifferent: true,
    });
  });

  it("nenhuma muda: indisponível, com o motivo", () => {
    expect(allWallsHeightOf(F, "2,70")).toEqual({
      available: false,
      reason: `Todas as paredes já têm 2,70${NBSP}m.`,
    });
  });

  it.each(["", "   ", "abc", "-3", "3e3", "2,7501", "1.234,5"])(
    "campo vazio ou inválido (%j): indisponível, com o motivo",
    (text) => {
      expect(allWallsHeightOf(F, text)).toEqual({
        available: false,
        reason: "Digite uma altura válida.",
      });
    },
  );

  it("uma casa com uma só parede usa o singular", () => {
    const [wall] = F.walls;
    if (!wall) throw new Error("sem paredes");
    expect(allWallsHeightOf({ ...F, walls: [wall] }, "3,00")).toMatchObject({
      available: true,
      summary: `Muda 1 de 1 parede para 3,00${NBSP}m. Hoje ela tem 2,70${NBSP}m.`,
    });
  });

  it("nenhum texto usa palavra proibida", () => {
    const states = [
      allWallsHeightOf(F, "3"),
      allWallsHeightOf(F, "2,70"),
      allWallsHeightOf(F, "x"),
      allWallsHeightOf(withHeights({ middle: 3000, partition: 1000 }), "3"),
    ];
    expect(forbiddenWordsIn(JSON.stringify(states))).toEqual([]);
  });
});
