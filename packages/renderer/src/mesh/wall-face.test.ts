import { describe, expect, it } from "vitest";
import {
  areaOf,
  coplanarOverlaps,
  missingCorners,
  trianglesOf,
} from "../../tests/mesh-checks.ts";
import { toScene } from "../coordinates.ts";
import { buildPartMesh } from "./part-mesh.ts";
import { type FaceOpening, wallFaceTriangles } from "./wall-face.ts";

/**
 * Face de parede por faixas verticais (R-03, FR-065, EC-27 a EC-29). Parede de 4,00 × 2,70 m, vista pelo lado
 * direito de quem vai do início ao fim. A área tem de ser a líquida, feita à mão.
 */

const ORIGIN = { xMm: 0, yMm: 0 };

const opening = (
  fromMm: number,
  widthMm: number,
  bottomMm: number,
  heightMm: number,
): FaceOpening => ({
  start: { x: fromMm, y: 0 },
  end: { x: fromMm + widthMm, y: 0 },
  bottomMm,
  topMm: bottomMm + heightMm,
});

const face = (openings: readonly FaceOpening[], baseMm = 0, topMm = 2700) => {
  const triangles = wallFaceTriangles(
    {
      start: { x: 0, y: 0 },
      end: { x: 4000, y: 0 },
      baseMm,
      topMm,
      openings,
    },
    ORIGIN,
  );
  const result = buildPartMesh(
    [{ role: "top", origin: { wallId: "wall" }, triangles }],
    10_000,
  );
  if (!result.ok) throw new Error(result.reason);
  return { mesh: result.mesh, triangles: trianglesOf(result.mesh) };
};

const corner = (x: number, z: number) => toScene({ x, y: 0, z }, ORIGIN);

describe("face de parede", () => {
  it("inteira: dois triângulos, 10,80 m² e os quatro cantos", () => {
    const { mesh, triangles } = face([]);

    expect(triangles).toHaveLength(2);
    expect(areaOf(triangles)).toBeCloseTo(10.8, 5);
    expect(
      missingCorners(triangles, [
        corner(0, 0),
        corner(4000, 0),
        corner(4000, 2700),
        corner(0, 2700),
      ]),
    ).toEqual([]);
    // O lado direito de quem vai para +X na planta é −Y, que na cena é +Z.
    expect([...mesh.normals].filter((_, index) => index % 3 === 2)).toEqual(
      Array.from({ length: 6 }, () => 1),
    );
  });

  // Área, retângulos e cantos de um retângulo repetidos na borda do vizinho: um triângulo a mais por canto.
  it.each<[string, FaceOpening[], number, number, number]>([
    // 10,80 − 0,90 × 2,10. Esquerda, verga e direita.
    ["porta na base", [opening(1000, 900, 0, 2100)], 8.91, 3, 2],
    // 10,80 − 1,20 × 1,00. Esquerda, peitoril, verga e direita.
    ["janela no meio", [opening(1000, 1200, 1000, 1000)], 9.6, 4, 4],
    // 10,80 − 0,80 − 0,60. Entre as duas sobra a faixa de 1,00 a 1,60 m.
    [
      "duas empilhadas",
      [opening(1000, 1000, 200, 800), opening(1000, 1000, 1600, 600)],
      9.4,
      5,
      8,
    ],
    // 10,80 − 2 × 0,80 × 2,10. A verga é dividida na borda comum, como o topo da parede.
    [
      "duas encostadas lado a lado",
      [opening(1000, 800, 0, 2100), opening(1800, 800, 0, 2100)],
      7.44,
      4,
      2,
    ],
    // 10,80 − 1,00 × 2,00: nenhuma lâmina entre elas.
    [
      "duas encostadas na vertical",
      [opening(1000, 1000, 200, 800), opening(1000, 1000, 1000, 1200)],
      8.8,
      4,
      4,
    ],
    // 10,80 − 0,80 × 2,70.
    ["altura total", [opening(2500, 800, 0, 2700)], 8.64, 2, 0],
    // 10,80 − 0,90 × 2,10. Sem faixa à esquerda.
    ["na extremidade da face", [opening(0, 900, 0, 2100)], 8.91, 2, 1],
    ["parede inteira ocupada", [opening(0, 4000, 0, 2700)], 0, 0, 0],
  ])(
    "%s: área líquida e número de retângulos",
    (_, openings, area, quads, repeated) => {
      const { triangles } = face(openings);

      expect(areaOf(triangles)).toBeCloseTo(area, 5);
      expect(triangles).toHaveLength(quads * 2 + repeated);
      expect(coplanarOverlaps(triangles)).toEqual([]);
    },
  );

  it("nenhum vértice fica no meio da borda de outro triângulo", () => {
    const { triangles } = face([
      opening(0, 700, 900, 1200),
      opening(1000, 1000, 200, 800),
      opening(1000, 1000, 1600, 600),
      opening(2000, 500, 0, 2100),
      opening(3000, 1000, 0, 2100),
    ]);
    const inside = triangles.flatMap((triangle) =>
      triangle.flatMap((start, index) => {
        const end = triangle[(index + 1) % 3] ?? start;
        const [dx, dy] = [end[0] - start[0], end[1] - start[1]];
        const length = Math.hypot(dx, dy);
        return triangles.flat().filter((vertex) => {
          const [vx, vy] = [vertex[0] - start[0], vertex[1] - start[1]];
          const along = (vx * dx + vy * dy) / length;
          const away = Math.abs(vx * dy - vy * dx) / length;
          return away < 1e-6 && along > 1e-6 && along < length - 1e-6;
        });
      }),
    );

    expect(triangles.length).toBeGreaterThan(10);
    expect(inside).toEqual([]);
  });

  it("os cantos do vão são exatos", () => {
    const { triangles } = face([opening(1000, 1200, 1000, 1000)]);

    expect(
      missingCorners(triangles, [
        corner(1000, 1000),
        corner(2200, 1000),
        corner(2200, 2000),
        corner(1000, 2000),
      ]),
    ).toEqual([]);
  });

  it("aceita o vão informado no sentido oposto ao da face", () => {
    const { start, end, ...rest } = opening(1000, 1200, 1000, 1000);

    expect(face([{ start: end, end: start, ...rest }]).triangles).toEqual(
      face([{ start, end, ...rest }]).triangles,
    );
  });

  it("não depende da ordem dos vãos", () => {
    const openings = [
      opening(2500, 800, 0, 2700),
      opening(1000, 1000, 1600, 600),
      opening(1000, 1000, 200, 800),
    ];

    expect(face(openings.toReversed()).triangles).toEqual(
      face(openings).triangles,
    );
  });

  it("respeita a base elevada", () => {
    // 4,00 × 1,00 − 0,60 × 0,40.
    const { triangles } = face([opening(1000, 600, 800, 400)], 500, 1500);

    expect(areaOf(triangles)).toBeCloseTo(3.76, 5);
    expect(
      missingCorners(triangles, [corner(0, 500), corner(0, 1500)]),
    ).toEqual([]);
  });

  it("200 vãos empilhados em pirâmide geram trabalho proporcional, e não ao quadrado", () => {
    const openings = Array.from({ length: 200 }, (_, index) =>
      opening(index * 9, 4000 - index * 18, index * 13, 10),
    );
    const { triangles } = face(openings);

    // Cada vão acrescenta poucos retângulos.
    expect(triangles.length).toBeLessThan(200 * 10);
    const free = openings.reduce(
      (sum, { start, end }) => sum - ((end.x - start.x) / 1000) * 0.01,
      10.8,
    );
    expect(areaOf(triangles)).toBeCloseTo(free, 4);
  });
});
