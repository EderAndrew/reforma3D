import { describe, expect, it } from "vitest";
import type { ScenePoint } from "../src/coordinates.ts";
import {
  buildPartMesh,
  type PartSource,
  type Triangle,
} from "../src/mesh/part-mesh.ts";
import {
  areaOf,
  coplanarOverlaps,
  enclosedVolume,
  missingCorners,
  openingResidual,
  rayHits,
  trianglesOf,
} from "./mesh-checks.ts";

/**
 * As provas da malha precisam reprovar o que está errado antes de aprovar uma parede (R-13, FR-173). Aqui, sobre
 * um cubo certo de 2 × 1 × 1 m e versões defeituosas dele.
 */

const CORNERS: readonly ScenePoint[] = [
  [0, 0, 0],
  [2, 0, 0],
  [2, 1, 0],
  [0, 1, 0],
  [0, 0, -1],
  [2, 0, -1],
  [2, 1, -1],
  [0, 1, -1],
];

const corner = (index: number): ScenePoint => CORNERS[index] ?? [0, 0, 0];

/** Quadrilátero anti-horário visto de fora, em dois triângulos. */
const quad = (a: number, b: number, c: number, d: number): Triangle[] => [
  [corner(a), corner(b), corner(c)],
  [corner(a), corner(c), corner(d)],
];

const FACES = {
  front: quad(0, 1, 2, 3),
  back: quad(5, 4, 7, 6),
  left: quad(4, 0, 3, 7),
  right: quad(1, 5, 6, 2),
  top: quad(3, 2, 6, 7),
  bottom: quad(4, 5, 1, 0),
} as const;

type FaceName = keyof typeof FACES;

const box = (faces: Partial<Record<FaceName, readonly Triangle[]>> = FACES) => {
  const parts: PartSource[] = Object.entries(faces).map(([name, triangles]) =>
    name === "top"
      ? { role: "top", origin: { wallId: "box" }, triangles }
      : { role: "bottom", origin: { wallId: name }, triangles },
  );
  const result = buildPartMesh(parts, 1000);
  if (!result.ok) throw new Error(result.reason);
  return trianglesOf(result.mesh);
};

const without = (name: FaceName) =>
  Object.fromEntries(
    Object.entries(FACES).filter(([key]) => key !== name),
  ) as Partial<Record<FaceName, readonly Triangle[]>>;

const flip = (triangles: readonly Triangle[]): Triangle[] =>
  triangles.map(([a, b, c]) => [a, c, b]);

describe("cubo certo", () => {
  const triangles = box();

  it("é fechado e tem o volume da conta", () => {
    expect(openingResidual(triangles)).toBeCloseTo(0, 9);
    expect(enclosedVolume(triangles)).toBeCloseTo(2, 6);
  });

  it("tem a área de cada superfície", () => {
    const result = buildPartMesh(
      [{ role: "top", origin: { wallId: "box" }, triangles: FACES.top }],
      10,
    );
    if (!result.ok) throw new Error(result.reason);

    expect(areaOf(trianglesOf(result.mesh))).toBeCloseTo(2, 6);
    expect(areaOf(triangles)).toBeCloseTo(2 * (2 + 2 + 1), 6);
  });

  it("não tem triângulos sobrepostos no mesmo plano", () => {
    expect(coplanarOverlaps(triangles)).toEqual([]);
  });

  it("tem os oito cantos", () => {
    expect(missingCorners(triangles, CORNERS)).toEqual([]);
  });

  it("um raio pelo meio entra e sai, e um raio de fora não bate", () => {
    expect(rayHits(triangles, [1, 0.5, 5], [0, 0, -1])).toHaveLength(2);
    expect(rayHits(triangles, [3, 0.5, 5], [0, 0, -1])).toEqual([]);
  });

  it("a face dividida em faixas, com vértice em T, continua fechada", () => {
    const strips: Triangle[] = [
      [corner(0), [1, 0, 0], [1, 1, 0]],
      [corner(0), [1, 1, 0], corner(3)],
      [[1, 0, 0], corner(1), corner(2)],
      [[1, 0, 0], corner(2), [1, 1, 0]],
    ];
    const split = box({ ...FACES, front: strips });

    expect(openingResidual(split)).toBeCloseTo(0, 9);
    expect(enclosedVolume(split)).toBeCloseTo(2, 6);
    expect(coplanarOverlaps(split)).toEqual([]);
  });
});

describe("cubos defeituosos", () => {
  it("sem o topo, fica aberto e com o volume errado", () => {
    const open = box(without("top"));

    expect(openingResidual(open)).toBeCloseTo(2, 6);
    // Falta a contribuição do topo: (1/3) × 1 m × 2 m².
    expect(enclosedVolume(open)).toBeCloseTo(2 - 2 / 3, 6);
  });

  it("com uma face invertida, deixa sobra", () => {
    expect(
      openingResidual(box({ ...FACES, right: flip(FACES.right) })),
    ).toBeCloseTo(2, 6);
  });

  it("com uma face repetida, acusa a sobreposição e a sobra", () => {
    const doubled = box({ ...FACES, top: [...FACES.top, ...FACES.top] });

    expect(coplanarOverlaps(doubled).length).toBeGreaterThan(0);
    expect(openingResidual(doubled)).toBeCloseTo(2, 6);
  });

  it("com uma divisória interna desenhada dos dois lados, acusa a sobreposição, mesmo fechado", () => {
    const partition: Triangle[] = [
      [
        [1, 0, 0],
        [1, 0, -1],
        [1, 1, -1],
      ],
      [
        [1, 0, 0],
        [1, 1, -1],
        [1, 1, 0],
      ],
    ];
    const triangles = box({
      ...FACES,
      left: [...FACES.left, ...partition, ...flip(partition)],
    });

    expect(openingResidual(triangles)).toBeCloseTo(0, 9);
    expect(coplanarOverlaps(triangles).length).toBeGreaterThan(0);
  });

  it("com um canto deslocado 1 mm, o canto falta", () => {
    const move = (point: ScenePoint): ScenePoint =>
      point === corner(2) ? [2.001, 1, 0] : point;
    const moveAll = (triangles: readonly Triangle[]): Triangle[] =>
      triangles.map(([a, b, c]) => [move(a), move(b), move(c)]);
    const moved = box({
      front: moveAll(FACES.front),
      back: FACES.back,
      left: FACES.left,
      right: moveAll(FACES.right),
      top: moveAll(FACES.top),
      bottom: FACES.bottom,
    });

    expect(missingCorners(moved, CORNERS)).toEqual([corner(2)]);
  });

  it("com um furo na frente, um raio pelo furo só bate atrás", () => {
    expect(
      rayHits(box(without("front")), [1, 0.5, 5], [0, 0, -1]),
    ).toHaveLength(1);
  });

  it("triângulos que só se tocam na borda não contam como sobreposição", () => {
    const touching: Triangle[] = [
      [
        [0, 0, 0],
        [1, 0, 0],
        [1, 1, 0],
      ],
      [
        [1, 0, 0],
        [2, 0, 0],
        [2, 1, 0],
      ],
    ];
    const result = buildPartMesh(
      [{ role: "top", origin: { wallId: "x" }, triangles: touching }],
      10,
    );
    if (!result.ok) throw new Error(result.reason);

    expect(coplanarOverlaps(trianglesOf(result.mesh))).toEqual([]);
  });
});
