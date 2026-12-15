import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { describe, expect, it } from "vitest";

import { moveWall } from "@repo/geometry/move-wall";

import { editGuideOf, wallMoveGuideOf } from "./edit-guide-geometry";

/**
 * A ponta que fica parada e o sentido em que a abertura cresce (SPEC-004, FR-063, P-07). Contas à mão na Fixture F:
 * `middle` vai de (5950, −75) a (5950, 6175), no sentido de +y, e `bedroom-door` tem a borda de início a 575 mm do começo,
 * 800 mm de largura e 2100 mm de altura. O centro da casa, que é a origem da cena, é (5000, 3050).
 */
const ORIGIN = { xMm: 5000, yMm: 3050 } as const;
const P = referenceHouse.project;

const pointsOf = (segments: Float32Array) =>
  Array.from({ length: segments.length / 3 }, (_, index) => [
    segments[index * 3],
    segments[index * 3 + 1],
    segments[index * 3 + 2],
  ]);
const close = (points: readonly (readonly (number | undefined)[])[]) =>
  points.map((point) => point.map((value) => Number(value?.toFixed(4))));

describe("editGuideOf: largura", () => {
  const guide = editGuideOf(P, "bedroom-door", "width", ORIGIN);

  it("a ponta parada é uma linha vertical na borda de início, a 0,95 m do centro e a 2,55 m", () => {
    // x = (5950 − 5000) ÷ 1000 = 0,95. z = −(500 − 3050) ÷ 1000 = 2,55, porque a borda está em y = −75 + 575 = 500.
    expect(close(pointsOf(guide?.fixed ?? new Float32Array()))).toEqual([
      [0.95, 0, 2.55],
      [0.95, 2.1, 2.55],
    ]);
  });

  it("a seta sai da borda que se move, na altura do meio, para fora do vão", () => {
    // Para o fim da parede, y cresce, e z da cena diminui: 2,55 − 0,80 de largura = 1,75, menos 0,60 da seta.
    const [tail, head] = pointsOf(guide?.arrow ?? new Float32Array());
    expect(close([tail ?? [], head ?? []])).toEqual([
      [0.95, 1.05, 1.75],
      [0.95, 1.05, 1.15],
    ]);
  });

  it("a ponta da seta tem duas asas, no plano da parede", () => {
    const points = pointsOf(guide?.arrow ?? new Float32Array());
    // Haste mais duas asas, de dois pontos cada.
    expect(points).toHaveLength(6);
    const tip = points[1];
    for (const wing of [points[3], points[5]]) {
      expect(wing?.[0]).toBeCloseTo(0.95, 4);
      // Cada asa volta para trás da ponta, e uma sobe e a outra desce.
      expect(wing?.[2]).toBeGreaterThan(tip?.[2] ?? 0);
    }
    expect((points[3]?.[1] ?? 0) - 1.05).toBeCloseTo(
      -((points[5]?.[1] ?? 0) - 1.05),
      6,
    );
  });
});

describe("editGuideOf: altura", () => {
  const guide = editGuideOf(P, "bedroom-door", "height", ORIGIN);

  it("a parte de baixo, que fica parada, é uma linha no chão ao longo do vão", () => {
    // De 500 a 1300 em y: z da cena de 2,55 a 1,75. A porta está no chão.
    expect(close(pointsOf(guide?.fixed ?? new Float32Array()))).toEqual([
      [0.95, 0, 2.55],
      [0.95, 0, 1.75],
    ]);
  });

  it("a seta sobe do alto do vão, que é o que se move", () => {
    const [tail, head] = pointsOf(guide?.arrow ?? new Float32Array());
    // Meio do vão: y = 900, z = 2,15. Sobe de 2,10, mais 0,60 da seta.
    expect(close([tail ?? [], head ?? []])).toEqual([
      [0.95, 2.1, 2.15],
      [0.95, 2.7, 2.15],
    ]);
  });
});

describe("editGuideOf: o que não tem guia", () => {
  it("abertura que não existe", () => {
    expect(editGuideOf(P, "nowhere", "width", ORIGIN)).toBeNull();
  });

  it("uma janela alta: a linha da largura acompanha a elevação", () => {
    // `living-window`: elevação de 900 mm, altura de 1200 mm.
    const guide = editGuideOf(P, "living-window", "width", ORIGIN);
    const fixed = pointsOf(guide?.fixed ?? new Float32Array());
    expect(fixed[0]?.[1]).toBeCloseTo(0.9, 6);
    expect(fixed[1]?.[1]).toBeCloseTo(2.1, 6);
  });
});

const sign = (value: number) => Math.sign(Math.round(value)) || 0;

describe("wallMoveGuideOf: seta do deslocamento", () => {
  /** `middle` vai de (5950, −75) a (5950, 6175), no sentido de +y: a direita é +x, para o quarto (E1). */
  const right = wallMoveGuideOf(P, "middle", "right", ORIGIN);
  const left = wallMoveGuideOf(P, "middle", "left", ORIGIN);

  it("a linha é o eixo da parede, na altura do meio dela", () => {
    // x = 0,95. z = (3050 − y) ÷ 1000: 3,125 e −3,125. Altura: 2,70 ÷ 2 = 1,35.
    expect(close(pointsOf(right?.fixed ?? new Float32Array()))).toEqual([
      [0.95, 1.35, 3.125],
      [0.95, 1.35, -3.125],
    ]);
  });

  it("a seta sai do meio da parede e anda 0,60 m para a direita, +x", () => {
    const points = close(pointsOf(right?.arrow ?? new Float32Array()));
    expect(points[0]).toEqual([0.95, 1.35, 0]);
    expect(points[1]).toEqual([1.55, 1.35, 0]);
    expect(points[2]).toEqual([1.55, 1.35, 0]);
    expect(points[4]).toEqual([1.55, 1.35, 0]);
  });

  it("para a esquerda, vai para −x", () => {
    const points = close(pointsOf(left?.arrow ?? new Float32Array()));
    expect(points[1]).toEqual([0.35, 1.35, 0]);
  });

  it("as asas ficam para trás da ponta, dos dois lados da haste", () => {
    const points = close(pointsOf(right?.arrow ?? new Float32Array()));
    expect(points[3]?.[0]).toBeLessThan(1.55);
    expect(points[5]?.[0]).toBeLessThan(1.55);
    expect(points[3]?.[2]).toBeCloseTo(-(points[5]?.[2] ?? 0), 4);
  });

  it("o lado é o de moveWall, em qualquer parede da casa", () => {
    for (const wall of P.walls) {
      for (const side of ["left", "right"] as const) {
        const moved = moveWall(P, { wallId: wall.id, side, distanceMm: 1 });
        const guide = wallMoveGuideOf(P, wall.id, side, ORIGIN);
        if (!moved.ok) continue;
        const after = moved.project.walls.find(({ id }) => id === wall.id);
        // Para onde a parede foi, em mm, e para onde a seta aponta, em m: o mesmo sinal, no x e no z da cena.
        const dx = (after?.start.value.x ?? 0) - wall.start.value.x;
        const dy = (after?.start.value.y ?? 0) - wall.start.value.y;
        const arrow = pointsOf(guide?.arrow ?? new Float32Array());
        const dax = (arrow[1]?.[0] ?? 0) - (arrow[0]?.[0] ?? 0);
        const daz = (arrow[1]?.[2] ?? 0) - (arrow[0]?.[2] ?? 0);
        expect(sign(dax * 1000)).toBe(sign(dx));
        expect(sign(daz * 1000)).toBe(sign(dy) === 0 ? 0 : -sign(dy));
      }
    }
  });

  it("parede inexistente: sem guia", () => {
    expect(wallMoveGuideOf(P, "nowhere", "left", ORIGIN)).toBeNull();
  });
});
