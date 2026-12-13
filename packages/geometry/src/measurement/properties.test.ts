import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  buildDimension,
  buildOpening,
  buildProject,
  buildRoom,
  buildVirtualBoundary,
  buildWall,
} from "../fixtures/build.ts";
import { reverseWall } from "../project/reverse-wall.ts";
import type { Project } from "../project/types.ts";
import { type Analysis, analyzeProject } from "./analyze.ts";

const OPTIONS = { seed: 5, numRuns: 500 };

/**
 * Casa de dois ambientes, com uma divisória no da esquerda, e o da direita dividido ou não por um limite
 * virtual. Medidas internas:
 *
 *   ┌────┬────┬──────┐   `partition` desce da parede norte
 *   │    ╿    │ up   │   `mid` é compartilhada e tem 100 mm
 *   │ a       ├┄┄┄┄┄┄┤   limite virtual a `splitMm` do piso sul
 *   │         │ down │   Sem divisão, o ambiente da direita é `down`
 *   └─────────┴──────┘
 *
 * Porta em `south` (no trecho de `a`), passagem em `mid` e janela em `east`, em qualquer posição, inclusive
 * sobre o ponto do limite virtual. As alturas são diferentes.
 */
const step = (min: number, max: number) =>
  fc.integer({ min, max }).map((value) => value * 50);
const fraction = fc.double({ min: 0, max: 1, noNaN: true });
const span = fc.record({ width: fraction, position: fraction });
const plan = fc.record({
  leftMm: step(20, 100),
  rightMm: step(20, 100),
  depthMm: step(20, 100),
  thicknessMm: fc.constantFrom(100, 150, 250),
  partition: fraction,
  split: fraction,
  heights: fc.record({
    outer: step(40, 80),
    mid: step(40, 80),
    partition: step(10, 80),
  }),
  door: span,
  passage: span,
  window: span,
});
type Plan = typeof plan extends fc.Arbitrary<infer T> ? T : never;

const placement = fc.record({
  angleRad: fc.double({ min: -Math.PI, max: Math.PI, noNaN: true }),
  dx: fc.integer({ min: -50_000, max: 50_000 }),
  dy: fc.integer({ min: -50_000, max: 50_000 }),
});
type Placement = typeof placement extends fc.Arbitrary<infer T> ? T : never;
const AT_ORIGIN: Placement = { angleRad: 0, dx: 0, dy: 0 };

/** Vão dentro de `lengthMm`, com ao menos 50 mm. */
const fit = (
  { width, position }: { width: number; position: number },
  lengthMm: number,
) => {
  const widthMm = Math.max(50, Math.round(width * lengthMm));
  return { fromMm: Math.round(position * (lengthMm - widthMm)), widthMm };
};

const DOOR_HEIGHT_MM = 2000;
const WINDOW_HEIGHT_MM = 1000;

function build(
  plan: Plan,
  { isSplit, at = AT_ORIGIN }: { isSplit: boolean; at?: Placement },
) {
  const { leftMm, rightMm, depthMm, thicknessMm, heights } = plan;
  const half = thicknessMm / 2;
  const midX = leftMm + 50;
  const insideMm = leftMm + 100 + rightMm;
  const partitionMm = 50 + Math.round(plan.partition * (depthMm - 200));
  const splitMm = 50 + Math.round(plan.split * (depthMm - 100));
  const place = (x: number, y: number): [number, number] => [
    x * Math.cos(at.angleRad) - y * Math.sin(at.angleRad) + at.dx,
    x * Math.sin(at.angleRad) + y * Math.cos(at.angleRad) + at.dy,
  ];
  const wall = (
    id: string,
    start: [number, number],
    end: [number, number],
    wallThicknessMm: number,
    heightMm: number,
  ) => {
    const base = buildWall(id, place(...start), place(...end), wallThicknessMm);
    return { ...base, height: { ...base.height, value: heightMm } };
  };
  const [x0, y0] = [-half, -half];
  const [x1, y1] = [insideMm + half, depthMm + half];
  const partitionX = leftMm / 2;

  const door = fit(plan.door, leftMm);
  const passage = fit(plan.passage, depthMm);
  const window = fit(plan.window, depthMm);
  const right = isSplit
    ? [
        buildRoom("down", "Baixo", { left: ["south", "east"], right: ["mid"] }),
        buildRoom("up", "Cima", { left: ["east", "north"], right: ["mid"] }),
      ]
    : [
        buildRoom("down", "Direita", {
          left: ["south", "east", "north"],
          right: ["mid"],
        }),
      ];
  const project = buildProject(
    "p",
    "Planta",
    [
      wall("south", [x0, y0], [x1, y0], thicknessMm, heights.outer),
      wall("east", [x1, y0], [x1, y1], thicknessMm, heights.outer),
      wall("north", [x1, y1], [x0, y1], thicknessMm, heights.outer),
      wall("west", [x0, y1], [x0, y0], thicknessMm, heights.outer),
      wall("mid", [midX, y0], [midX, y1], 100, heights.mid),
      wall(
        "partition",
        [partitionX, y1],
        [partitionX, depthMm - partitionMm],
        100,
        heights.partition,
      ),
    ],
    [
      buildRoom("a", "Esquerda", {
        left: ["south", "mid", "north", "west", "partition"],
        right: ["partition"],
      }),
      ...right,
    ],
    isSplit
      ? [
          buildVirtualBoundary(
            "split",
            place(midX, splitMm),
            place(x1, splitMm),
            ["down", "up"],
          ),
        ]
      : [],
    [
      buildOpening("door", "door", "south", {
        offsetMm: door.fromMm + half,
        widthMm: door.widthMm,
        heightMm: DOOR_HEIGHT_MM,
      }),
      buildOpening("passage", "passage", "mid", {
        offsetMm: passage.fromMm + half,
        widthMm: passage.widthMm,
        heightMm: DOOR_HEIGHT_MM,
      }),
      buildOpening("window", "window", "east", {
        offsetMm: window.fromMm + half,
        widthMm: window.widthMm,
        heightMm: WINDOW_HEIGHT_MM,
        elevationMm: 900,
      }),
    ],
  );
  const dimensions = [
    buildDimension("a-width", "left:west", "left:mid", leftMm),
    buildDimension("a-depth", "left:north", "left:south", depthMm),
    buildDimension("right-width", "right:mid", "left:east", rightMm),
    buildDimension(
      "to-partition",
      "right:partition",
      "left:west",
      partitionX - 50,
    ),
  ];
  return {
    project: { ...project, dimensions },
    partitionMm,
    splitMm,
    door,
    passage,
    window,
  };
}

/** Medidas por ambiente, somadas de `surfaces`. Exige um projeto sem erros. */
function totalsOf({ issues, rooms, surfaces }: Analysis) {
  expect(issues).toEqual([]);
  return new Map(
    rooms.map((room) => {
      if (!room.available) throw new Error("ambiente sem medidas");
      const totals = { lengthMm: 0, gross: 0, opening: 0, net: 0 };
      for (const surface of surfaces) {
        if (surface.space.kind !== "room" || surface.space.roomId !== room.id)
          continue;
        if (!surface.available) throw new Error("trecho sem medidas");
        totals.lengthMm += surface.lengthMm;
        totals.gross += surface.grossAreaMm2;
        totals.opening += surface.openingAreaMm2;
        totals.net += surface.netAreaMm2;
      }
      return [room.id, { ...totals, room }];
    }),
  );
}

/** Até 1 mm² e 0,001 mm, mil vezes menos que o NFR-001. */
const expectArea = (actual: number, expectedMm2: number) => {
  expect(Math.abs(actual - expectedMm2)).toBeLessThan(1);
};
const expectLength = (actual: number, expectedMm: number) => {
  expect(Math.abs(actual - expectedMm)).toBeLessThan(0.001);
};

/** Todos os números da análise que não são coordenadas, por trecho, sem depender da ordem nem do lado. */
function measuresOf({
  surfaces,
  rooms,
  openings,
  totalUsableArea,
  dimensions,
}: Analysis) {
  if (!totalUsableArea.complete) throw new Error("total parcial");
  const rows: [string, number[]][] = [
    ["total", [totalUsableArea.usableAreaMm2]],
  ];
  const keyOf = ({ kind, wallId, space }: Analysis["surfaces"][number]) =>
    [kind, wallId, space.kind === "room" ? space.roomId : space.kind].join();
  const add = (key: string, values: number[]) => rows.push([key, values]);
  for (const surface of surfaces)
    if (surface.available)
      add(keyOf(surface), [
        surface.lengthMm,
        surface.grossAreaMm2,
        surface.openingAreaMm2,
        surface.netAreaMm2,
      ]);
  for (const room of rooms)
    if (room.available)
      add(`room,${room.id}`, [room.usableAreaMm2, room.perimeterMm]);
  for (const opening of openings)
    if (opening.available)
      for (const { surface, areaMm2 } of opening.deductions)
        add(`${opening.id},${keyOf(surface)}`, [areaMm2]);
  for (const dimension of dimensions)
    if (dimension.available)
      add(`dimension,${dimension.id}`, [dimension.calculatedMm]);
  // Trechos da mesma parede e do mesmo ambiente são ordenados pelo comprimento, arredondado.
  const sortKey = ([key, values]: [string, number[]]) =>
    [key, ...values.map((value) => value.toFixed(1).padStart(14, "0"))].join();
  return rows.sort((a, b) => (sortKey(a) < sortKey(b) ? -1 : 1));
}

function expectSameMeasures(actual: Analysis, expected: Analysis) {
  const [a, b] = [measuresOf(actual), measuresOf(expected)];
  expect(a.map(([key]) => key)).toEqual(b.map(([key]) => key));
  a.forEach(([, values], row) => {
    values.forEach((value, column) => {
      expectArea(value, b[row]?.[1][column] ?? NaN);
    });
  });
}

describe("propriedades das superfícies", () => {
  it("as áreas são as da conta feita à mão, com ou sem divisão", () => {
    fc.assert(
      fc.property(plan, fc.boolean(), (input, isSplit) => {
        const { leftMm, rightMm, depthMm, heights } = input;
        const { project, partitionMm, splitMm, door, passage, window } = build(
          input,
          { isSplit },
        );
        const totals = totalsOf(analyzeProject(project));
        const a = totals.get("a");
        // Sul e norte, menos os 100 mm da divisória, e oeste. Depois `mid` e a divisória com a ponta.
        expectArea(
          a?.gross ?? NaN,
          (2 * leftMm - 100 + depthMm) * heights.outer +
            depthMm * heights.mid +
            (2 * partitionMm + 100) * heights.partition,
        );
        expectArea(
          a?.opening ?? NaN,
          (door.widthMm + passage.widthMm) * DOOR_HEIGHT_MM,
        );
        const parts: [string, number, number][] = isSplit
          ? [
              ["down", 0, splitMm],
              ["up", splitMm, depthMm],
            ]
          : [["down", 0, depthMm]];
        for (const [id, from, to] of parts) {
          const side = to - from;
          const ends = (from === 0 ? 1 : 0) + (to === depthMm ? 1 : 0);
          const inside = ({ fromMm, widthMm }: typeof passage) =>
            Math.max(
              0,
              Math.min(to, fromMm + widthMm) - Math.max(from, fromMm),
            );
          expectArea(
            totals.get(id)?.gross ?? NaN,
            (ends * rightMm + side) * heights.outer + side * heights.mid,
          );
          expectArea(
            totals.get(id)?.opening ?? NaN,
            inside(passage) * DOOR_HEIGHT_MM +
              inside(window) * WINDOW_HEIGHT_MM,
          );
        }
      }),
      OPTIONS,
    );
  });

  it("a soma dos trechos e dos limites virtuais é o perímetro (FR-081, SC-006)", () => {
    fc.assert(
      fc.property(plan, fc.boolean(), placement, (input, isSplit, at) => {
        const analysis = analyzeProject(build(input, { isSplit, at }).project);
        for (const { lengthMm, room } of totalsOf(analysis).values()) {
          const virtualMm =
            isSplit && room.id !== "a"
              ? analysis.virtualBoundaries.reduce(
                  (sum, item) => sum + (item.available ? item.lengthMm : NaN),
                  0,
                )
              : 0;
          expectLength(lengthMm, room.wallPerimeterMm);
          expectLength(lengthMm + virtualMm, room.perimeterMm);
        }
      }),
      OPTIONS,
    );
  });

  it("dividir um ambiente por limite virtual não muda nenhum total (FR-142)", () => {
    fc.assert(
      fc.property(plan, placement, (input, at) => {
        const [whole, split] = [false, true].map((isSplit) => {
          const analysis = analyzeProject(
            build(input, { isSplit, at }).project,
          );
          const rooms = [...totalsOf(analysis).values()];
          const { totalUsableArea } = analysis;
          if (!totalUsableArea.complete) throw new Error("total parcial");
          return [
            totalUsableArea.usableAreaMm2,
            ...(["gross", "opening", "net"] as const).map((field) =>
              rooms.reduce((sum, totals) => sum + totals[field], 0),
            ),
          ];
        });
        split?.forEach((value, index) => {
          expectArea(value, whole?.[index] ?? NaN);
        });
      }),
      OPTIONS,
    );
  });

  it("a líquida nunca é negativa, e cada abertura é descontada uma vez por lado (FR-082)", () => {
    fc.assert(
      fc.property(plan, fc.boolean(), placement, (input, isSplit, at) => {
        const { surfaces, openings } = analyzeProject(
          build(input, { isSplit, at }).project,
        );
        for (const surface of surfaces) {
          if (!surface.available) throw new Error("trecho sem medidas");
          const { grossAreaMm2, openingAreaMm2, netAreaMm2 } = surface;
          expect(openingAreaMm2).toBeGreaterThanOrEqual(0);
          expect(netAreaMm2).toBeGreaterThanOrEqual(0);
          expect(netAreaMm2).toBe(grossAreaMm2 - openingAreaMm2);
        }
        for (const opening of openings) {
          if (!opening.available) throw new Error("abertura sem medidas");
          for (const side of ["left", "right"])
            expectArea(
              opening.deductions
                .filter(({ surface }) => surface.side === side)
                .reduce((sum, { areaMm2 }) => sum + areaMm2, 0),
              opening.areaMm2,
            );
        }
      }),
      OPTIONS,
    );
  });

  it("cada cota corresponde à medida da planta, em qualquer posição (FR-097)", () => {
    fc.assert(
      fc.property(plan, fc.boolean(), placement, (input, isSplit, at) => {
        const { dimensions, dimensionallyConfirmed } = analyzeProject(
          build(input, { isSplit, at }).project,
        );
        expect(dimensions).toHaveLength(4);
        for (const dimension of dimensions) {
          if (!dimension.available) throw new Error("cota sem medida");
          expectLength(dimension.calculatedMm, dimension.declaredMm);
          expect(dimension.classification).toBe("within-tolerance");
        }
        expect(dimensionallyConfirmed).toBe(true);
      }),
      OPTIONS,
    );
  });

  it("mover e girar a planta não muda nenhuma medida", () => {
    fc.assert(
      fc.property(plan, fc.boolean(), placement, (input, isSplit, at) => {
        expectSameMeasures(
          analyzeProject(build(input, { isSplit, at }).project),
          analyzeProject(build(input, { isSplit }).project),
        );
      }),
      OPTIONS,
    );
  });

  it("a ordem das listas e o sentido das paredes não mudam nenhuma medida (FR-120, EC-14)", () => {
    fc.assert(
      fc.property(plan, fc.boolean(), fc.nat(), (input, isSplit, pick) => {
        const { project } = build(input, { isSplit });
        const wall = project.walls[pick % project.walls.length];
        const reversed = reverseWall(project, wall?.id ?? "");
        if (!reversed.ok) throw new Error("a parede existe");
        const { walls, rooms, openings, virtualBoundaries, dimensions } =
          reversed.value;
        const changed: Project = {
          ...reversed.value,
          walls: walls.toReversed(),
          rooms: rooms.toReversed(),
          openings: openings.toReversed(),
          virtualBoundaries: virtualBoundaries.map((item) => ({
            ...item,
            start: item.end,
            end: item.start,
          })),
          dimensions: dimensions.map((item) => ({
            ...item,
            from: item.to,
            to: item.from,
          })),
        };
        expectSameMeasures(analyzeProject(changed), analyzeProject(project));
      }),
      OPTIONS,
    );
  });

  it("a entrada não é alterada, e repetir dá o mesmo resultado (FR-120, FR-121)", () => {
    fc.assert(
      fc.property(plan, fc.boolean(), (input, isSplit) => {
        const { project } = build(input, { isSplit });
        const copy = structuredClone(project);
        const first = analyzeProject(project);
        expect(project).toEqual(copy);
        expect(analyzeProject(copy)).toEqual(first);
      }),
      { ...OPTIONS, numRuns: 100 },
    );
  });
});
