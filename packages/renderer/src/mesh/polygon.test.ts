import type { Point } from "@repo/geometry/shapes";
import { describe, expect, it } from "vitest";
import { horizontal, triangulate } from "./polygon.ts";

/** Triangulação com a área conferida (R-05). Contornos feitos à mão, em mm. */

const ORIGIN = { xMm: 0, yMm: 0 };

const signedArea = ([a, b, c]: readonly [Point, Point, Point]) =>
  ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / 2;

const rectangle = [
  { x: 0, y: 0 },
  { x: 4000, y: 0 },
  { x: 4000, y: 150 },
  { x: 0, y: 150 },
];

describe("triangulate", () => {
  it.each([
    ["retângulo", rectangle, 600_000],
    ["no sentido horário", rectangle.toReversed(), 600_000],
    [
      "com vértice alinhado",
      [...rectangle.slice(0, 1), { x: 2000, y: 0 }, ...rectangle.slice(1)],
      600_000,
    ],
    [
      "em L, 5 × 4 − 2 × 2",
      [
        { x: 0, y: 0 },
        { x: 5000, y: 0 },
        { x: 5000, y: 2000 },
        { x: 3000, y: 2000 },
        { x: 3000, y: 4000 },
        { x: 0, y: 4000 },
      ],
      16_000_000,
    ],
  ])("%s: área exata e tudo anti-horário", (_, polygon, areaMm2) => {
    const areas = (triangulate(polygon, ORIGIN) ?? []).map(signedArea);

    expect(Math.min(...areas)).toBeGreaterThan(0);
    expect(areas.reduce((sum, area) => sum + area, 0)).toBeCloseTo(areaMm2, 3);
  });

  it("descarta a fatia de arredondamento de um vértice quase alinhado numa diagonal", () => {
    // Corpo de uma parede diagonal com um contato no meio de cada face, achado pela propriedade de paredes.
    const polygon = [
      { x: 3094.686680503978, y: -31.16259527988381 },
      { x: 3151.2568568178162, y: 135.38000378805486 },
      { x: 3200.2881422873934, y: 279.72810821049006 },
      { x: 4594.686680503978, y: 4384.837404720116 },
      { x: 4405.313319496022, y: 4449.162595279884 },
      { x: 2999.245733846958, y: 309.69962312904 },
      { x: 2950.214448377381, y: 165.35151870660482 },
      { x: 2905.313319496022, y: 33.16259527988381 },
    ];
    const triangles = triangulate(polygon, { xMm: 2284, yMm: 2187.5 }) ?? [];

    expect(triangles.length).toBeGreaterThan(0);
    for (const triangle of triangles)
      expect(signedArea(triangle)).toBeGreaterThan(1);
  });

  it("polígono inválido não vira triângulos (EC-26)", () => {
    const crossed = [
      { x: 0, y: 0 },
      { x: 1000, y: 1000 },
      { x: 1000, y: 0 },
      { x: 0, y: 1000 },
    ];

    expect(triangulate(crossed, ORIGIN)).toBeNull();
  });
});

it("horizontal vira para cima ou para baixo, na elevação pedida", () => {
  const triangle = [
    { x: 0, y: 0 },
    { x: 1000, y: 0 },
    { x: 0, y: 1000 },
  ] as const;
  const [a, b, c] = [
    [0, 2.7, -0],
    [1, 2.7, -0],
    [0, 2.7, -1],
  ];

  expect(horizontal([triangle], 2700, "up", ORIGIN)).toEqual([[a, b, c]]);
  expect(horizontal([triangle], 2700, "down", ORIGIN)).toEqual([[a, c, b]]);
});
