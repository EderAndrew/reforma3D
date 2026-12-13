import { describe, expect, it } from "vitest";
import { buildWall } from "../fixtures/build.ts";
import {
  adjacentRooms,
  diagonalRoom,
  lShapedRoom,
  rectangularRoom,
  type RoomsFixture,
} from "../fixtures/rooms.ts";
import { signedArea } from "../math/planar.ts";
import type { Wall } from "../project/types.ts";
import { type Contour, deriveWallGeometry, polygonOf } from "./contours.ts";

const perimeterOf = ({ edges }: Contour) =>
  edges.reduce((sum, { lengthMm }) => sum + lengthMm, 0);

/** Resumo que não depende da ordem dos contornos nem de onde cada um começa. */
const summarize = (walls: readonly Wall[]) =>
  deriveWallGeometry(walls)
    .contours.map((contour) => ({
      areaMm2: signedArea(polygonOf(contour)),
      perimeterMm: perimeterOf(contour),
      walls: [...new Set(contour.edges.map(({ wallId }) => wallId))].sort(),
    }))
    .sort((a, b) => a.areaMm2 - b.areaMm2);

const reversed = (wall: Wall): Wall => ({
  ...wall,
  start: wall.end,
  end: wall.start,
});

describe("Fixture A", () => {
  it("as faces têm os comprimentos feitos à mão (FR-051)", () => {
    const { contours, issues } = deriveWallGeometry(
      rectangularRoom.project.walls,
    );
    expect(issues).toEqual([]);
    const lengths = contours
      .flatMap(({ edges }) => edges)
      .map(({ wallId, side, lengthMm }) => [wallId, side, lengthMm]);
    // Por dentro, 4,00 × 5,00 m. Por fora, 150 mm a mais de cada lado.
    expect(lengths.sort()).toEqual([
      ["east", "left", 5000],
      ["east", "right", 5300],
      ["north", "left", 4000],
      ["north", "right", 4300],
      ["south", "left", 4000],
      ["south", "right", 4300],
      ["west", "left", 5000],
      ["west", "right", 5300],
    ]);
  });
});

describe.each<[string, RoomsFixture, number]>([
  // Área externa negativa: retângulos de fora, com 150 mm de parede em cada lado.
  ["A", rectangularRoom, 4300 * 5300],
  ["B", adjacentRooms, 5900 * 4300],
  ["C", lShapedRoom, 5300 * 4300 - 2000 * 2000],
  // Corte externo: 150 mm além da face, 4x + 3y = 26750, cruza x = 5150 em 2050 e y = 6150 em 2075.
  ["D", diagonalRoom, 5300 * 6300 - ((5150 - 2075) * (6150 - 2050)) / 2],
])("Fixture %s", (_, { project, expected }, outerAreaMm2) => {
  it("há um contorno interno por ambiente e um externo", () => {
    const [outer, ...inner] = summarize(project.walls);
    expect(outer?.areaMm2).toBeCloseTo(-outerAreaMm2, 3);
    const rooms = Object.values(expected).sort((a, b) => a.areaMm2 - b.areaMm2);
    expect(inner).toHaveLength(rooms.length);
    inner.forEach((contour, index) => {
      expect(contour.areaMm2).toBeCloseTo(rooms[index]?.areaMm2 ?? NaN, 3);
      expect(contour.perimeterMm).toBeCloseTo(
        rooms[index]?.perimeterMm ?? NaN,
        6,
      );
    });
  });

  it("o mesmo resultado em outra ordem e sentido (FR-120, EC-14)", () => {
    const { walls } = project;
    const geometry = deriveWallGeometry(walls);
    expect(deriveWallGeometry(walls.toReversed())).toEqual(geometry);

    const round = (walls: readonly Wall[]) =>
      summarize(walls).map(({ areaMm2, perimeterMm, walls: ids }) => [
        areaMm2.toFixed(3),
        perimeterMm.toFixed(6),
        ids,
      ]);
    expect(round(walls.map(reversed))).toEqual(round(walls));
    expect(
      round(walls.map((wall, i) => (i % 2 === 0 ? reversed(wall) : wall))),
    ).toEqual(round(walls));
  });
});

describe("parede compartilhada", () => {
  it("aparece uma vez nos dados e com um lado em cada contorno (SC-005)", () => {
    const sides = deriveWallGeometry(adjacentRooms.project.walls)
      .contours.flatMap(({ edges }) => edges)
      .filter(({ wallId }) => wallId === "shared")
      .map(({ side, lengthMm }) => [side, lengthMm]);
    expect(sides.sort()).toEqual([
      ["left", 4000],
      ["right", 4000],
    ]);
  });
});

describe("parede isolada dentro de um espaço (EC-15)", () => {
  it("tem o próprio contorno, sem alterar os demais", () => {
    const { walls } = rectangularRoom.project;
    const island = buildWall("island", [1000, 1000], [2000, 1000], 100);
    const before = summarize(walls);
    const after = summarize([...walls, island]);
    expect(after).toHaveLength(before.length + 1);
    expect(after).toEqual(expect.arrayContaining(before));
    expect(after).toContainEqual({
      areaMm2: -100_000,
      perimeterMm: 2200,
      walls: ["island"],
    });
  });
});

describe("contornos afetados por um erro", () => {
  const { walls } = adjacentRooms.project;
  const reliable = (extra: Wall) =>
    deriveWallGeometry([...walls, extra])
      .contours.filter(({ isReliable }) => isReliable)
      .map((contour) => signedArea(polygonOf(contour)));

  it("só eles deixam de ser confiáveis", () => {
    // Invade a parede oeste, no ambiente maior. O menor continua com 10 m².
    const invader = buildWall("invader", [20, 1000], [20, 3000], 100);
    const { issues } = deriveWallGeometry([...walls, invader]);
    expect(issues.map(({ code }) => code)).toEqual(["wall.body_overlap"]);
    const areas = reliable(invader);
    expect(areas).toContain(10_000_000);
    expect(areas).not.toContain(12_000_000);
  });

  it("uma parede duplicada afeta os dois ambientes que ela separa", () => {
    const copy = buildWall("copy", [3050, -75], [3050, 4075], 100);
    // Sobra só o contorno externo, que não passa por ela.
    expect(reliable(copy)).toEqual([-5900 * 4300]);
  });
});
