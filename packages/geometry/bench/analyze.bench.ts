import { describe, expect, test } from "vitest";
import {
  buildOpening,
  buildProject,
  buildRoom,
  buildVirtualBoundary,
  buildWall,
} from "../src/fixtures/build.ts";
import { MAX_OPENINGS, MAX_ROOMS, MAX_WALLS } from "../src/limits.ts";
import { analyzeProject } from "../src/measurement/analyze.ts";
import type { Project } from "../src/project/types.ts";

/**
 * Medição de `analyzeProject` (NFR-004). Não há meta: os números valem só para a máquina e o método
 * registrados em specs/002-geometry-core/validation/performance.md (SEC-008).
 */

const OPTIONS = { time: 2000, warmupTime: 500 };

const range = (length: number) => Array.from({ length }, (_, index) => index);

/**
 * Planta sintética no limite: 9 × 10 espaços de 3,00 m entre eixos, com uma parede por lado e uma divisória,
 * somam 200 paredes. Cada parede tem uma abertura. Os 25 primeiros espaços são divididos por um limite
 * virtual, que cai sobre as aberturas dos lados, e formam 50 ambientes.
 */
function planAtLimit(): Project {
  const [rows, columns, sizeMm] = [9, 10, 3000];
  const name = (kind: string, row: number, column: number) =>
    `${kind}-${String(row)}-${String(column)}`;
  const horizontal = range(rows + 1).flatMap((row) =>
    range(columns).map((column) =>
      buildWall(
        name("h", row, column),
        [column * sizeMm, row * sizeMm],
        [(column + 1) * sizeMm, row * sizeMm],
        150,
      ),
    ),
  );
  const vertical = range(rows).flatMap((row) =>
    range(columns + 1).map((column) =>
      buildWall(
        name("v", row, column),
        [column * sizeMm, row * sizeMm],
        [column * sizeMm, (row + 1) * sizeMm],
        150,
      ),
    ),
  );
  // Sai do meio da parede de cima do último espaço.
  const partitionX = (columns - 0.5) * sizeMm;
  const partition = buildWall(
    "partition",
    [partitionX, rows * sizeMm],
    [partitionX, (rows - 0.5) * sizeMm],
    100,
  );

  const split = range(MAX_ROOMS / 2).map((index) => {
    const [row, column] = [Math.floor(index / columns), index % columns];
    const [down, up] = [name("down", row, column), name("up", row, column)];
    const y = (row + 0.5) * sizeMm;
    const east = name("v", row, column + 1);
    const west = name("v", row, column);
    return {
      rooms: [
        buildRoom(down, "Parte", {
          left: [name("h", row, column), east],
          right: [west],
        }),
        buildRoom(up, "Parte", {
          left: [east],
          right: [name("h", row + 1, column), west],
        }),
      ],
      boundary: buildVirtualBoundary(
        name("split", row, column),
        [column * sizeMm, y],
        [(column + 1) * sizeMm, y],
        [down, up],
      ),
    };
  });
  const walls = [...horizontal, ...vertical, partition];
  return buildProject(
    "limit",
    "Planta no limite",
    walls,
    split.flatMap(({ rooms }) => rooms),
    split.map(({ boundary }) => boundary),
    walls.map(({ id }) =>
      // A última parede de cima já encontra a divisória no meio.
      buildOpening(`o-${id}`, "passage", id, {
        offsetMm: id === name("h", rows, columns - 1) ? 200 : 1000,
        widthMm: id === "partition" ? 400 : 900,
        heightMm: 2100,
      }),
    ),
  );
}

/** Grade adversa de 31 × 32 paredes, com 992 junções e 930 espaços, sem ambiente declarado. */
function grid(): Project {
  const spacingMm = 1000;
  return buildProject("grid", "Grade", [
    ...range(31).map((row) =>
      buildWall(
        `h${String(row)}`,
        [0, row * spacingMm],
        [31 * spacingMm, row * spacingMm],
        100,
      ),
    ),
    ...range(32).map((column) =>
      buildWall(
        `v${String(column)}`,
        [column * spacingMm, 0],
        [column * spacingMm, 30 * spacingMm],
        100,
      ),
    ),
  ]);
}

const junctionsOf = (project: Project): number =>
  new Set(
    analyzeProject(project).walls.flatMap((wall) =>
      wall.available
        ? wall.junctions.map(
            ({ point: { x, y } }) => `${String(x)};${String(y)}`,
          )
        : [],
    ),
  ).size;

const PLANS = [
  {
    name: "planta no limite: 200 paredes, 50 ambientes, 200 aberturas",
    project: planAtLimit(),
    counts: {
      walls: MAX_WALLS,
      rooms: MAX_ROOMS,
      openings: MAX_OPENINGS,
      junctions: 111,
    },
  },
  {
    name: "grade: 63 paredes, 992 junções",
    project: grid(),
    counts: { walls: 63, rooms: 0, openings: 0, junctions: 992 },
  },
];

describe("analyzeProject", () => {
  test.for(PLANS)("$name", async ({ name, project, counts }, { bench }) => {
    // Uma planta recusada seria rápida e não mediria nada.
    const { issues, totalUsableArea } = analyzeProject(project);
    expect(issues).toEqual([]);
    expect(totalUsableArea.complete).toBe(true);
    expect({
      walls: project.walls.length,
      rooms: project.rooms.length,
      openings: project.openings.length,
      junctions: junctionsOf(project),
    }).toEqual(counts);

    const { latency } = await bench(name, () => {
      analyzeProject(project);
    }).run(OPTIONS);
    // A tabela do Vitest não traz a mediana.
    console.log(
      `${name}: mediana ${latency.p50.toFixed(2)} ms, p99 ${latency.p99.toFixed(2)} ms, ${String(latency.samplesCount)} amostras`,
    );
  });
});
