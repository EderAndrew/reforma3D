import fc from "fast-check";
import { expect, it } from "vitest";
import {
  buildProject,
  buildRoom,
  buildVirtualBoundary,
  buildWall,
} from "../fixtures/build.ts";
import { analyzeProject } from "../measurement/analyze.ts";
import { reverseWall } from "../project/reverse-wall.ts";
import type { Project } from "../project/types.ts";

const OPTIONS = { seed: 4, numRuns: 500 };

/**
 * Um espaço retangular dividido por limites virtuais paralelos, girado e deslocado. As medidas de cada
 * parte são contas de retângulo, feitas no próprio teste.
 */
const plan = fc.record({
  widthMm: fc.integer({ min: 20, max: 120 }).map((step) => step * 50),
  heightMm: fc.integer({ min: 20, max: 80 }).map((step) => step * 50),
  thicknessMm: fc.constantFrom(100, 150, 200),
  cuts: fc.uniqueArray(fc.integer({ min: 1, max: 99 }), { maxLength: 4 }),
  angleRad: fc.double({ min: -Math.PI, max: Math.PI, noNaN: true }),
  shift: fc.tuple(
    fc.integer({ min: -20_000, max: 20_000 }),
    fc.integer({ min: -20_000, max: 20_000 }),
  ),
});
type Plan = typeof plan extends fc.Arbitrary<infer T> ? T : never;

function build({
  widthMm,
  heightMm,
  thicknessMm,
  cuts,
  angleRad,
  shift: [dx, dy],
}: Plan): { project: Project; widths: number[] } {
  const half = thicknessMm / 2;
  const place = (x: number, y: number): [number, number] => [
    x * Math.cos(angleRad) - y * Math.sin(angleRad) + dx,
    x * Math.sin(angleRad) + y * Math.cos(angleRad) + dy,
  ];
  // Cortes a pelo menos 50 mm um do outro e das paredes.
  const xs = cuts
    .map((percent) => Math.round((widthMm * percent) / 100 / 50) * 50)
    .filter((x) => x > 0 && x < widthMm)
    .filter((x, index, all) => all.indexOf(x) === index)
    .sort((a, b) => a - b);
  const edges = [0, ...xs, widthMm];
  const roomIds = edges.slice(1).map((_, index) => `r${String(index)}`);
  const [w0, h0, w1, h1] = [-half, -half, widthMm + half, heightMm + half];
  const walls = [
    buildWall("south", place(w0, h0), place(w1, h0), thicknessMm),
    buildWall("east", place(w1, h0), place(w1, h1), thicknessMm),
    buildWall("north", place(w1, h1), place(w0, h1), thicknessMm),
    buildWall("west", place(w0, h1), place(w0, h0), thicknessMm),
  ];
  const last = roomIds.length - 1;
  const rooms = roomIds.map((id, index) =>
    buildRoom(id, "Parte", {
      left: [
        "south",
        "north",
        ...(index === 0 ? ["west"] : []),
        ...(index === last ? ["east"] : []),
      ],
    }),
  );
  const boundaries = xs.map((x, index) =>
    buildVirtualBoundary(`v${String(index)}`, place(x, h0), place(x, h1), [
      roomIds[index] ?? "",
      roomIds[index + 1] ?? "",
    ]),
  );
  return {
    project: buildProject("p", "Planta", walls, rooms, boundaries),
    widths: edges.slice(1).map((x, index) => x - (edges[index] ?? 0)),
  };
}

const measuresOf = (project: Project) =>
  analyzeProject(project).rooms.map((room) =>
    room.available
      ? [room.usableAreaMm2, room.wallPerimeterMm, room.virtualPerimeterMm]
      : room.causes.map(({ code }) => code),
  );

it("cada parte tem a área e o perímetro do seu retângulo, e a soma é o todo (FR-067, FR-142)", () => {
  fc.assert(
    fc.property(plan, (input) => {
      const { project, widths } = build(input);
      const { heightMm } = input;
      const measures = measuresOf(project);
      expect(measures).toHaveLength(widths.length);
      measures.forEach((measure, index) => {
        const widthMm = widths[index] ?? NaN;
        const sides =
          (index === 0 ? 1 : 0) + (index === widths.length - 1 ? 1 : 0);
        const [area, wall, virtual] = measure.map(Number);
        expect(area).toBeCloseTo(widthMm * heightMm, 0);
        expect(wall).toBeCloseTo(2 * widthMm + sides * heightMm, 3);
        expect(virtual).toBeCloseTo((2 - sides) * heightMm, 3);
      });
      const total = measures.reduce((sum, [area]) => sum + Number(area), 0);
      expect(total).toBeCloseTo(input.widthMm * heightMm, 0);
    }),
    OPTIONS,
  );
});

it("inverter paredes e limites, ou mudar a ordem, não muda nada (FR-120, EC-14)", () => {
  fc.assert(
    fc.property(plan, fc.nat(), (input, pick) => {
      const { project } = build(input);
      const wall = project.walls[pick % project.walls.length];
      const reversed = reverseWall(project, wall?.id ?? "");
      if (!reversed.ok) throw new Error("a parede existe");
      const changed: Project = {
        ...reversed.value,
        walls: reversed.value.walls.toReversed(),
        virtualBoundaries: project.virtualBoundaries
          .map((item) => ({ ...item, start: item.end, end: item.start }))
          .toReversed(),
      };
      const round = (values: ReturnType<typeof measuresOf>) =>
        values.map((items) =>
          items.map((value) =>
            typeof value === "number" ? value.toFixed(2) : value,
          ),
        );
      expect(round(measuresOf(changed))).toEqual(round(measuresOf(project)));
    }),
    OPTIONS,
  );
});
