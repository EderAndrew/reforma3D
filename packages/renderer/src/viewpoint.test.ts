import { analyzeProject } from "@repo/geometry/analysis";
import {
  integratedRooms,
  partitionedRoom,
} from "@repo/geometry/fixtures/integrated";
import { doorAndWindow, passage } from "@repo/geometry/fixtures/openings";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import {
  adjacentRooms,
  diagonalRoom,
  lShapedRoom,
  rectangularRoom,
} from "@repo/geometry/fixtures/rooms";
import type { Project } from "@repo/geometry/project";
import { classifyPointInPolygon } from "@repo/geometry/relations";
import type { Point, Polygon } from "@repo/geometry/shapes";
import { describe, expect, it } from "vitest";
import { planAtLimit } from "../tests/plan-at-limit.ts";
import { sceneOriginOf, toProject, toScene } from "./coordinates.ts";
import {
  crossingWalls,
  lowHostTallBranch,
  raisedWall,
  stackedOpenings,
  tallHostLowBranch,
  unconfirmedRoom,
} from "./fixtures.ts";
import { keepsViewpoint, viewpointOf } from "./viewpoint.ts";

/**
 * Ponto de observação de cada ambiente (FR-113, FR-119, EC-36, EC-52, SC-029). As distâncias são medidas aqui, até as
 * bordas do ambiente e até o corpo de cada parede, sem usar a folga que o código calcula.
 */

const HOUSES: readonly (readonly [string, Project])[] = [
  ["A", rectangularRoom.project],
  ["B", adjacentRooms.project],
  ["C", lShapedRoom.project],
  ["diagonal", diagonalRoom.project],
  ["integrada", integratedRooms.project],
  ["com divisória", partitionedRoom.project],
  ["porta e janela", doorAndWindow.project],
  ["passagem", passage.project],
  ["F", referenceHouse.project],
  ["M", crossingWalls.project],
  ["N, anfitriã baixa", lowHostTallBranch.project],
  ["N, anfitriã alta", tallHostLowBranch.project],
  ["O", raisedWall.project],
  ["P", unconfirmedRoom.project],
  ["Q", stackedOpenings.project],
  ["no limite", planAtLimit()],
];

const ORIGIN = { xMm: 0, yMm: 0 };

const distanceToSide = (p: Point, a: Point, b: Point): number => {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const along = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
  const t = Math.min(Math.max(along, 0), 1);
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
};

const distanceToBorder = (point: Point, polygon: Polygon): number =>
  Math.min(
    ...polygon.map((start, index) =>
      distanceToSide(
        point,
        start,
        polygon[(index + 1) % polygon.length] ?? start,
      ),
    ),
  );

const locate = (point: Point, polygon: Polygon) => {
  const location = classifyPointInPolygon(point, polygon);
  if (!location.ok) throw new Error("polígono inválido");
  return location.value;
};

const polygonsOf = (project: Project) =>
  analyzeProject(project).rooms.map((room) => {
    if (!room.available) throw new Error(`Sem medidas: ${room.id}`);
    return { id: room.id, polygon: room.polygon };
  });

const rectangle = (width: number, depth: number): Polygon => [
  { x: 0, y: 0 },
  { x: width, y: 0 },
  { x: width, y: depth },
  { x: 0, y: depth },
];

const availableAt = (polygon: Polygon) => {
  const viewpoint = viewpointOf({ polygon }, ORIGIN);
  if (!viewpoint.available) throw new Error(viewpoint.reason);
  return viewpoint;
};

describe("viewpointOf", () => {
  it.each(HOUSES)(
    "fixture %s: dentro de cada ambiente, a 300 mm das paredes e a 1,60 m do piso",
    (_, project) => {
      const { bounds, wallBodies } = analyzeProject(project);
      const origin = sceneOriginOf(bounds);
      for (const { id, polygon } of polygonsOf(project)) {
        const viewpoint = viewpointOf({ polygon }, origin);
        if (!viewpoint.available) throw new Error(`${id}: sem ponto`);
        const { z, ...point } = toProject(viewpoint.position, origin);

        expect(z).toBeCloseTo(1600, 6);
        expect(locate(point, polygon)).toBe("inside");
        expect(distanceToBorder(point, polygon)).toBeGreaterThanOrEqual(300);
        for (const { outline } of wallBodies) {
          const body = outline.map(({ start }) => start);
          expect(locate(point, body)).toBe("outside");
          expect(distanceToBorder(point, body)).toBeGreaterThanOrEqual(
            300 - 1e-6,
          );
        }
      }
    },
  );

  it.each(HOUSES)(
    "fixture %s: olha na horizontal para o vértice mais distante",
    (_, project) => {
      for (const { polygon } of polygonsOf(project)) {
        const { position, direction } = availableAt(polygon);
        const eye = toProject(position, ORIGIN);
        const distances = polygon.map(({ x, y }) =>
          Math.hypot(x - eye.x, y - eye.y),
        );
        const farthest = Math.max(...distances);

        expect(direction[1]).toBe(0);
        expect(Math.hypot(...direction)).toBeCloseTo(1, 9);
        // Andar essa distância na direção dada chega a um dos vértices mais distantes.
        const reached = {
          x: eye.x + direction[0] * farthest,
          y: eye.y - direction[2] * farthest,
        };
        const nearestCorner = Math.min(
          ...polygon.map(({ x, y }) =>
            Math.hypot(x - reached.x, y - reached.y),
          ),
        );
        expect(nearestCorner).toBeLessThan(2);
      }
    },
  );

  it("ambiente em L: não usa o centroide, que cai fora dele (EC-36)", () => {
    // Braços de 1 m, em um L de 6 × 6 m. O centroide fica em (1,86; 1,86), fora do piso.
    const polygon = [
      { x: 0, y: 0 },
      { x: 6000, y: 0 },
      { x: 6000, y: 1000 },
      { x: 1000, y: 1000 },
      { x: 1000, y: 6000 },
      { x: 0, y: 6000 },
    ];
    const { x, y } = toProject(availableAt(polygon).position, ORIGIN);

    expect(locate({ x, y }, polygon)).toBe("inside");
    expect(distanceToBorder({ x, y }, polygon)).toBeGreaterThan(490);
  });

  it("não muda com o vértice inicial nem com o sentido do contorno", () => {
    for (const polygon of [
      // Os quatro cantos à mesma distância: o empate também precisa ser estável.
      rectangle(4000, 5000),
      rectangle(3000, 3000),
      ...HOUSES.flatMap(([, project]) =>
        polygonsOf(project).map((room) => room.polygon),
      ),
    ]) {
      const expected = viewpointOf({ polygon }, ORIGIN);
      for (const turned of [
        [...polygon.slice(1), ...polygon.slice(0, 1)],
        [...polygon.slice(2), ...polygon.slice(0, 2)],
        polygon.toReversed(),
      ])
        expect(viewpointOf({ polygon: turned }, ORIGIN)).toEqual(expected);
    }
  });

  it("ambiente com folga menor que 300 mm fica sem ponto, sem erro (EC-52)", () => {
    expect(viewpointOf({ polygon: rectangle(598, 5000) }, ORIGIN)).toEqual({
      available: false,
      reason: "too-narrow",
    });
    expect(
      viewpointOf({ polygon: rectangle(640, 5000) }, ORIGIN).available,
    ).toBe(true);
  });

  it("não altera o ambiente recebido", () => {
    const polygon = Object.freeze(
      rectangle(4000, 5000).map((point) => Object.freeze(point)),
    );
    expect(() => viewpointOf({ polygon }, ORIGIN)).not.toThrow();
  });
});

describe("keepsViewpoint (S3, EC-72)", () => {
  const room = {
    polygon: polygonsOf(rectangularRoom.project)[0]?.polygon ?? [],
  };
  const origin = { xMm: 0, yMm: 0 };
  const eye = (point: Point) => toScene({ ...point, z: 1600 }, origin);

  it("aceita a folga de 300 mm e o centro, e recusa abaixo dela", () => {
    expect(room.polygon.length).toBeGreaterThanOrEqual(4);
    const inner = viewpointOf(room, origin);
    if (!inner.available) throw new Error("sem ponto");
    expect(keepsViewpoint(inner.position, room, origin)).toBe(true);

    const xs = room.polygon.map((p) => p.x);
    const ys = room.polygon.map((p) => p.y);
    const [minX, minY] = [Math.min(...xs), Math.min(...ys)];
    const midY = (minY + Math.max(...ys)) / 2;
    expect(keepsViewpoint(eye({ x: minX + 300, y: midY }), room, origin)).toBe(
      true,
    );
    expect(keepsViewpoint(eye({ x: minX + 299, y: midY }), room, origin)).toBe(
      false,
    );
  });

  it("recusa ponto fora do polígono e sobre a borda", () => {
    const xs = room.polygon.map((p) => p.x);
    const ys = room.polygon.map((p) => p.y);
    const minX = Math.min(...xs);
    const midY = (Math.min(...ys) + Math.max(...ys)) / 2;
    expect(keepsViewpoint(eye({ x: minX - 1000, y: midY }), room, origin)).toBe(
      false,
    );
    expect(keepsViewpoint(eye({ x: minX, y: midY }), room, origin)).toBe(false);
  });

  it("recusa posição não finita", () => {
    expect(keepsViewpoint([Number.NaN, 1.6, 0], room, origin)).toBe(false);
  });
});
