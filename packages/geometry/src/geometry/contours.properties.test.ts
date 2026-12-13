import fc from "fast-check";
import { expect, it } from "vitest";
import { buildWall } from "../fixtures/build.ts";
import type { Point, Polygon } from "../math/shapes.ts";
import type { Wall } from "../project/types.ts";
import { deriveWallGeometry, polygonOf } from "./contours.ts";
import { checkWalls } from "./walls.ts";

const OPTIONS = { seed: 2, numRuns: 1500 };

/** Plantas pequenas em uma malha de 250 mm, para os encontros e os erros serem frequentes. */
const coordinate = fc.integer({ min: 0, max: 8 }).map((step) => step * 250);
const point = fc.tuple(coordinate, coordinate);
const plan = fc
  .array(fc.tuple(point, point, fc.constantFrom(50, 100, 150, 200)), {
    minLength: 2,
    maxLength: 6,
  })
  .map((items) =>
    items.map(([start, end, thickness], index) =>
      buildWall(`w${String(index)}`, start, end, thickness),
    ),
  )
  .filter((walls) => checkWalls(walls).length === 0);

const reversed = (wall: Wall): Wall => ({
  ...wall,
  start: wall.end,
  end: wall.start,
});

/** Quantas voltas o polígono dá no ponto. Conta própria do teste, sem usar o código do pacote. */
function windingOf(polygon: Polygon, { x, y }: Point): number {
  return polygon.reduce((sum, a, index) => {
    const b = polygon[(index + 1) % polygon.length] ?? a;
    const side = (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x);
    if (a.y <= y && b.y > y && side > 0) return sum + 1;
    if (a.y > y && b.y <= y && side < 0) return sum - 1;
    return sum;
  }, 0);
}

it("ordem e sentido das paredes não mudam o resultado (FR-120, EC-14)", () => {
  fc.assert(
    fc.property(
      plan,
      fc.array(fc.boolean(), { maxLength: 6 }),
      (walls, flips) => {
        const summarize = (input: readonly Wall[]) => {
          const { contours, issues, junctions } = deriveWallGeometry(input);
          return {
            issues: issues
              .map(({ code, details }) => [code, details.wallIds])
              .sort(),
            junctions: junctions.map(({ wallIds }) => wallIds.join()).sort(),
            perimeters: contours
              .filter(({ isReliable }) => isReliable)
              .map(({ edges }) =>
                edges
                  .reduce((sum, { lengthMm }) => sum + lengthMm, 0)
                  .toFixed(4),
              )
              .sort(),
          };
        };
        const changed = walls
          .map((wall, index) => (flips[index] ? reversed(wall) : wall))
          .toReversed();
        expect(summarize(changed)).toEqual(summarize(walls));
      },
    ),
    OPTIONS,
  );
});

it("sem erro, cada ponto está livre ou em um só corpo (FR-054)", () => {
  let accepted = 0;
  fc.assert(
    fc.property(plan, (walls) => {
      const { contours, issues } = deriveWallGeometry(walls);
      if (issues.length > 0) return;
      accepted += 1;
      const polygons = contours.map(polygonOf);
      for (let x = -187; x < 2300; x += 61)
        for (let y = -183; y < 2300; y += 61) {
          // Os contornos envolvem os corpos no sentido horário: 1 é livre, 0 é parede, −1 é invasão.
          const layers = polygons.reduce(
            (sum, polygon) => sum + windingOf(polygon, { x, y }),
            1,
          );
          if (layers !== 0 && layers !== 1)
            throw new Error(
              `(${String(x)}, ${String(y)}) tem ${String(layers)}`,
            );
        }
    }),
    OPTIONS,
  );
  expect(accepted).toBeGreaterThan(100);
});
