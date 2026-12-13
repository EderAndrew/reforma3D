import type { Analysis } from "@repo/geometry/analysis";
import { polygonArea } from "@repo/geometry/primitives";
import { classifyPointInPolygon } from "@repo/geometry/relations";
import type { Point, Polygon } from "@repo/geometry/shapes";
import fc from "fast-check";
import { expect, it } from "vitest";
import { toProject } from "../src/coordinates.ts";
import { buildFloorMesh } from "../src/mesh/floor.ts";
import {
  areaOf,
  coplanarOverlaps,
  type MeshTriangle,
  trianglesOf,
} from "./mesh-checks.ts";

/** Pisos com polígonos simples gerados e semente fixa (FR-172, R-13). */

const OPTIONS = { seed: 34, numRuns: 400 };
/** Longe da origem, como num projeto com coordenadas grandes (EC-13). */
const ORIGIN = { xMm: 60_000, yMm: -40_000 };
/** A precisão simples desloca as arestas em até 1 µm. */
const OVERLAP = { planeToleranceM: 1e-5, minAreaM2: 1e-5 };

const areaMm2Of = (polygon: Polygon): number => {
  const area = polygonArea(polygon);
  if (!area.ok) throw new Error("Polígono gerado não é simples");
  return area.value;
};

const roomOf = (id: string, polygon: Polygon): Analysis["rooms"][number] => ({
  id,
  available: true,
  polygon,
  usableAreaMm2: areaMm2Of(polygon),
  perimeterMm: 0,
  wallPerimeterMm: 0,
  virtualPerimeterMm: 0,
  isConfirmed: true,
});

const floorOf = (rooms: readonly Analysis["rooms"][number][]) => {
  const result = buildFloorMesh({ rooms, openings: [] }, ORIGIN, 10_000);
  if (!result.ok) throw new Error(result.reason);
  return result.mesh;
};

const shift = ({ x, y }: Point): Point => ({
  x: x + ORIGIN.xMm,
  y: y + ORIGIN.yMm,
});

/** Em volta de um centro, com raios quaisquer: côncavo, com lados em todas as direções. */
const starPolygon = fc
  .array(fc.integer({ min: 800, max: 9000 }), { minLength: 5, maxLength: 40 })
  .map((radii) =>
    radii.map((radius, index) => {
      const angle = (2 * Math.PI * index) / radii.length;
      return shift({
        x: radius * Math.cos(angle),
        y: radius * Math.sin(angle),
      });
    }),
  );

/** Colunas de alturas quaisquer: cantos retos, reentrâncias fundas e vértices alinhados na base. */
const steppedPolygon = fc
  .array(
    fc.record({
      width: fc.integer({ min: 100, max: 3000 }),
      height: fc.integer({ min: 1, max: 30 }).map((step) => step * 200),
    }),
    { minLength: 1, maxLength: 15 },
  )
  .map((columns) => {
    let x = 0;
    const bases: Point[] = [{ x: 0, y: 0 }];
    const tops: Point[] = [];
    for (const [index, { width, height }] of columns.entries()) {
      if (columns[index - 1]?.height !== height) tops.push({ x, y: height });
      x += width;
      bases.push({ x, y: 0 });
      if (columns[index + 1]?.height !== height) tops.push({ x, y: height });
    }
    return [...bases, ...tops.toReversed()].map(shift);
  });

const polygon = fc.oneof(starPolygon, steppedPolygon);

/** Amostras do triângulo em planta: o centro e pontos de cada lado. */
const samplesOf = (triangle: MeshTriangle): Point[] => {
  const [a, b, c] = triangle.map((vertex) => toProject(vertex, ORIGIN));
  if (!a || !b || !c) return [];
  const along = (from: Point, to: Point) =>
    [0.1, 0.3, 0.5, 0.7, 0.9].map((t) => ({
      x: from.x + (to.x - from.x) * t,
      y: from.y + (to.y - from.y) * t,
    }));
  return [
    { x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3 },
    ...along(a, b),
    ...along(b, c),
    ...along(c, a),
  ];
};

it("área exata, virado para cima, sem sobreposição e sem sair do polígono", () => {
  fc.assert(
    fc.property(polygon, (points) => {
      const mesh = floorOf([roomOf("room", points)]);
      const triangles = trianglesOf(mesh);

      // SC-006: até 0,001 m²
      expect(
        Math.abs(areaOf(triangles) - areaMm2Of(points) / 1e6),
      ).toBeLessThan(1e-3);
      expect(
        mesh.normals.every((value, i) => value === Number(i % 3 === 1)),
      ).toBe(true);
      expect(
        mesh.positions.every((value, i) => i % 3 !== 1 || value === 0),
      ).toBe(true);
      expect(coplanarOverlaps(triangles, OVERLAP)).toEqual([]);
      for (const sample of triangles.flatMap(samplesOf))
        expect(classifyPointInPolygon(sample, points)).not.toEqual({
          ok: true,
          value: "outside",
        });
    }),
    OPTIONS,
  );
}, 60_000);

it("dois ambientes com uma divisa qualquer encostam sem sobrepor nem deixar vazio", () => {
  // Retângulo de 8 × 6 m, cortado de baixo a cima por uma linha quebrada
  const divide = fc.array(fc.integer({ min: 500, max: 7500 }), {
    minLength: 2,
    maxLength: 12,
  });
  fc.assert(
    fc.property(divide, (xs) => {
      const line = xs.map((x, index) =>
        shift({ x, y: (6000 * index) / (xs.length - 1) }),
      );
      const corner = (x: number, y: number) => shift({ x, y });
      const mesh = floorOf([
        roomOf("left", [corner(0, 0), ...line, corner(0, 6000)]),
        roomOf("right", [
          corner(8000, 6000),
          ...line.toReversed(),
          corner(8000, 0),
        ]),
      ]);
      const triangles = trianglesOf(mesh);

      expect(mesh.parts).toHaveLength(2);
      expect(Math.abs(areaOf(triangles) - 48)).toBeLessThan(1e-3);
      expect(coplanarOverlaps(triangles, OVERLAP)).toEqual([]);
    }),
    OPTIONS,
  );
}, 60_000);

it("não altera os ambientes da análise", () => {
  fc.assert(
    fc.property(polygon, (points) => {
      const rooms = [roomOf("b", points), roomOf("a", points)];
      const before = JSON.stringify(rooms);
      floorOf(rooms);

      expect(JSON.stringify(rooms)).toBe(before);
    }),
    OPTIONS,
  );
});
