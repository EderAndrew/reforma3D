import { analyzeProject } from "@repo/geometry/analysis";
import { doorAndWindow } from "@repo/geometry/fixtures/openings";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import type { Project } from "@repo/geometry/project";
import { describe, expect, it } from "vitest";
import type { Piece } from "../planar/piece.ts";
import { houseSolid, type WallSolid } from "./house-solid.ts";

const solidOf = (project: Project) =>
  houseSolid(project, analyzeProject(project));

const contains = (pieces: readonly Piece[], x: number, y: number, z: number) =>
  pieces.some(
    ({ sides, baseMm, topMm }) =>
      z > baseMm &&
      z < topMm &&
      sides.every(({ nx, ny, max }) => x * nx + y * ny < max),
  );

const wallOf = (walls: readonly WallSolid[], id: string): WallSolid => {
  const found = walls.find(({ wallId }) => wallId === id);
  if (!found) throw new Error(`Sem a parede ${id}.`);
  return found;
};

const confirmed = <Value>(value: Value) =>
  ({ value, source: "user", status: "confirmed" }) as const;

/** Uma casa só com as paredes pedidas. */
const houseOf = (
  walls: readonly {
    readonly id: string;
    readonly from: readonly [number, number];
    readonly to: readonly [number, number];
    readonly baseMm?: number;
  }[],
  openings: Project["openings"] = [],
): Project => ({
  ...doorAndWindow.project,
  rooms: [],
  openings,
  walls: walls.map(({ id, from, to, baseMm = 0 }) => ({
    id,
    start: confirmed({ x: from[0], y: from[1] }),
    end: confirmed({ x: to[0], y: to[1] }),
    thickness: confirmed(150),
    height: confirmed(2000),
    baseElevation: confirmed(baseMm),
  })),
});

describe("a casa em peças (FR-013, FR-014, R-05)", () => {
  // Parede `south`: de y = −150 a 0. Porta em x de 500 a 1.300 e janela de 2.200 a 3.400.
  const house = solidOf(doorAndWindow.project);
  const south = wallOf(house.walls, "south");
  const at = (x: number, z: number) => contains(south.pieces, x, -75, z);

  it("tira os vãos e deixa as colunas, o peitoril e a verga", () => {
    expect(at(300, 100)).toBe(true);
    expect(at(900, 100)).toBe(false);
    expect(at(900, 2050)).toBe(false);
    expect(at(900, 2150)).toBe(true); // verga da porta
    expect(at(1800, 100)).toBe(true);
    expect(at(2800, 500)).toBe(true); // peitoril
    expect(at(2800, 1500)).toBe(false);
    expect(at(2800, 2400)).toBe(true); // verga da janela
    expect(at(3700, 100)).toBe(true);
    expect(at(300, 2750)).toBe(false);
  });

  it("guarda cada vão com as peças e a largura", () => {
    expect(
      house.openings.map(({ id, wallId, widthMm }) => [id, wallId, widthMm]),
    ).toEqual([
      ["door", "south", 800],
      ["window", "south", 1200],
    ]);
    const [door, window] = house.openings;
    expect(contains(door?.pieces ?? [], 900, -75, 100)).toBe(true);
    expect(contains(door?.pieces ?? [], 900, -75, 2150)).toBe(false);
    expect(contains(window?.pieces ?? [], 2800, -75, 500)).toBe(false);
    expect(contains(window?.pieces ?? [], 2800, -75, 1500)).toBe(true);
  });

  it("os lados são os do contorno e os batentes", () => {
    const jambs = south.sides.filter(({ ny }) => Math.abs(ny) < 1e-9);
    const atDoor = jambs.filter(({ from }) => Math.abs(from.x - 500) < 1e-6);
    expect(atDoor.map(({ baseMm, topMm, nx }) => [baseMm, topMm, nx])).toEqual([
      [0, 2100, 1],
    ]);
    // Nenhum lado fecha o vão da porta.
    expect(
      south.sides.filter(
        ({ from, to, baseMm, ny }) =>
          Math.abs(ny) > 0.9 &&
          baseMm < 2100 &&
          Math.min(from.x, to.x) < 900 &&
          Math.max(from.x, to.x) > 900,
      ),
    ).toEqual([]);
  });

  it("a altura do vão conta a partir da base da parede (EC-26)", () => {
    const { openings } = doorAndWindow.project;
    const raised = solidOf({
      ...doorAndWindow.project,
      walls: doorAndWindow.project.walls.map((wall) => ({
        ...wall,
        baseElevation: confirmed(300),
      })),
      openings,
    });
    const wall = wallOf(raised.walls, "south");
    expect(contains(wall.pieces, 300, -75, 100)).toBe(false);
    expect(contains(wall.pieces, 900, -75, 2350)).toBe(false);
    expect(contains(wall.pieces, 900, -75, 2450)).toBe(true);
  });

  it("uma parede compartilhada aparece uma vez", () => {
    const { walls } = solidOf(referenceHouse.project);
    const ids = walls.map(({ wallId }) => wallId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBe(referenceHouse.project.walls.length);
  });

  it("divisória e parede diagonal usam o corpo real (EC-21, EC-22)", () => {
    const { walls } = solidOf(
      houseOf([{ id: "diagonal", from: [0, 0], to: [3000, 3000] }]),
    );
    const wall = wallOf(walls, "diagonal");
    expect(contains(wall.pieces, 1500, 1500, 100)).toBe(true);
    expect(contains(wall.pieces, 1600, 1400, 100)).toBe(false);
    expect(contains(wall.pieces, 1540, 1460, 100)).toBe(true);
    expect(wall.sides).toHaveLength(4);
  });

  it("corpo não convexo vira peças convexas, sem lados de emenda", () => {
    const project = houseOf([{ id: "a", from: [0, 0], to: [1000, 0] }]);
    const analysis = analyzeProject(project);
    const corners = [
      [0, 0],
      [1000, 0],
      [1000, 100],
      [100, 100],
      [100, 1000],
      [0, 1000],
    ].map(([x = 0, y = 0]) => ({ x, y }));
    // Um corpo em L, montado à mão sobre a análise de uma parede.
    const { walls } = houseSolid(project, {
      ...analysis,
      wallBodies: [
        {
          wallId: "a",
          outline: corners.map((start, i) => ({
            kind: "contact",
            wallId: "a",
            start,
            end: corners[(i + 1) % corners.length] ?? start,
          })),
        },
      ],
    });
    const wall = wallOf(walls, "a");
    expect(wall.pieces.length).toBeGreaterThan(1);
    expect(contains(wall.pieces, 50, 900, 100)).toBe(true);
    expect(contains(wall.pieces, 500, 500, 100)).toBe(false);
    expect(wall.sides).toHaveLength(6);
  });

  it("um limite virtual não é obstáculo (FR-014)", () => {
    const { walls } = solidOf(referenceHouse.project);
    expect(walls).toHaveLength(referenceHouse.project.walls.length);
  });

  it("uma parede sem corpo não pôde ser analisada (FR-181)", () => {
    const project = houseOf([{ id: "a", from: [0, 0], to: [1000, 0] }]);
    const house = houseSolid(project, {
      ...analyzeProject(project),
      wallBodies: [],
    });
    expect(house.walls).toEqual([]);
    expect(house.unanalyzed).toEqual([{ entity: "wall", id: "a" }]);
  });

  it("a mesma análise devolve a mesma casa (R-10)", () => {
    const analysis = analyzeProject(referenceHouse.project);
    expect(houseSolid(referenceHouse.project, analysis)).toBe(
      houseSolid(referenceHouse.project, analysis),
    );
  });
});
