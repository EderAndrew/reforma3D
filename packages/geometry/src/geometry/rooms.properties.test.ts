import fc from "fast-check";
import { expect, it } from "vitest";
import { buildProject, buildWall } from "../fixtures/build.ts";
import { analyzeProject } from "../measurement/analyze.ts";
import { reverseWall } from "../project/reverse-wall.ts";
import type { Project } from "../project/types.ts";
import { deriveWallGeometry } from "./contours.ts";
import { checkWalls } from "./walls.ts";

const OPTIONS = { seed: 3, numRuns: 1000 };

/** Uma casa retangular com até quatro paredes internas em qualquer posição, na malha de 500 mm. */
const coordinate = fc.integer({ min: 0, max: 8 }).map((step) => step * 500);
const point = fc.tuple(coordinate, coordinate);
const house = fc
  .array(fc.tuple(point, point), { maxLength: 4 })
  .map((inner) => [
    buildWall("south", [0, 0], [4000, 0], 150),
    buildWall("east", [4000, 0], [4000, 4000], 150),
    buildWall("north", [4000, 4000], [0, 4000], 150),
    buildWall("west", [0, 4000], [0, 0], 150),
    ...inner.map(([start, end], index) =>
      buildWall(`w${String(index)}`, start, end, 100),
    ),
  ])
  .filter(
    (walls) =>
      checkWalls(walls).length === 0 &&
      deriveWallGeometry(walls).issues.length === 0,
  )
  // Um ambiente para cada espaço fechado.
  .map((walls) =>
    buildProject(
      "house",
      "Casa",
      walls,
      deriveWallGeometry(walls)
        .contours.filter(({ isInner }) => isInner)
        .map(({ faces }, index) => ({
          id: `r${String(index)}`,
          name: "Ambiente",
          walls: faces,
        })),
    ),
  );

/** Área e perímetro por ambiente, ou `null` sem medidas. */
const measuresOf = (project: Project) =>
  Object.fromEntries(
    analyzeProject(project).rooms.map((room) => [
      room.id,
      room.available
        ? [room.usableAreaMm2.toFixed(2), room.perimeterMm.toFixed(4)]
        : null,
    ]),
  );

it("inverter qualquer parede não muda nenhuma medida (EC-14)", () => {
  fc.assert(
    fc.property(house, fc.nat(), (project, pick) => {
      const wall = project.walls[pick % project.walls.length];
      const reversed = reverseWall(project, wall?.id ?? "");
      if (!reversed.ok) throw new Error("a parede existe");
      expect(measuresOf(reversed.value)).toEqual(measuresOf(project));
    }),
    OPTIONS,
  );
});

it("sem uma das faces, ou com uma a mais, o ambiente não tem medida (FR-064)", () => {
  fc.assert(
    fc.property(house, fc.nat(), fc.nat(), (project, pick, facePick) => {
      const target = project.rooms[pick % project.rooms.length];
      if (!target) return;
      const face = target.walls[facePick % target.walls.length];
      const variations = [
        target.walls.filter((item) => item !== face),
        // Pelo lado de fora da casa, nenhum ambiente alcança esta face.
        [...target.walls, { wallId: "south", side: "right" as const }],
      ];
      for (const walls of variations) {
        const { rooms, issues } = analyzeProject({
          ...project,
          rooms: [{ ...target, walls }],
        });
        expect(rooms).toMatchObject([{ available: false }]);
        expect(issues).toHaveLength(1);
      }
    }),
    OPTIONS,
  );
});
