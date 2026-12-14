import { describe, expect, test } from "vitest";
import {
  buildDimension,
  buildOpening,
  buildProject,
  buildRoom,
  buildVirtualBoundary,
  buildWall,
} from "../src/fixtures/build.ts";
import { referenceHouse } from "../src/fixtures/reference-house.ts";
import { moveWall, type WallMoveRequest } from "../src/geometry/move-wall.ts";
import {
  MAX_DIMENSIONS,
  MAX_OPENINGS,
  MAX_ROOMS,
  MAX_WALLS,
} from "../src/limits.ts";
import { analyzeProject } from "../src/measurement/analyze.ts";
import { clearancesOf } from "../src/measurement/clearances.ts";
import type { Project } from "../src/project/types.ts";
import {
  deserializeProject,
  serializeProject,
} from "../src/serialization/serialize.ts";
import { validateProject } from "../src/serialization/validate.ts";

/**
 * Medição da análise, da validação, da gravação e da leitura (NFR-004). Não há meta: os números valem só para a máquina e o método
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

/** A planta no limite, com o máximo de cotas: seis da largura interna de cada ambiente, sem divergência. */
function projectAtLimit(): Project {
  const plan = planAtLimit();
  return {
    ...plan,
    dimensions: range(MAX_DIMENSIONS).map((index) => {
      const room = Math.floor(index / 6);
      const [row, column] = [
        Math.floor(Math.floor(room / 2) / 10),
        Math.floor(room / 2) % 10,
      ];
      return buildDimension(
        `d${String(index)}`,
        `right:v-${String(row)}-${String(column)}`,
        `left:v-${String(row)}-${String(column + 1)}`,
        2850,
      );
    }),
  };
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

const HOUSE = {
  name: "casa de referência (Fixture F)",
  project: referenceHouse.project,
  counts: { walls: 8, rooms: 5, openings: 9, dimensions: 1, junctions: 11 },
};
const LIMIT = {
  name: "projeto no limite: 200 paredes, 50 ambientes, 200 aberturas, 300 cotas",
  project: projectAtLimit(),
  counts: {
    walls: MAX_WALLS,
    rooms: MAX_ROOMS,
    openings: MAX_OPENINGS,
    dimensions: MAX_DIMENSIONS,
    junctions: 111,
  },
};
const PLANS = [
  HOUSE,
  LIMIT,
  {
    name: "o mesmo, sem cotas",
    project: planAtLimit(),
    counts: { ...LIMIT.counts, dimensions: 0 },
  },
  {
    name: "grade: 63 paredes, 992 junções",
    project: grid(),
    counts: { walls: 63, rooms: 0, openings: 0, dimensions: 0, junctions: 992 },
  },
];

/** A tabela do Vitest não traz a mediana. */
const report = (
  name: string,
  {
    p50,
    p99,
    samplesCount,
  }: { p50: number; p99: number; samplesCount: number },
) => {
  console.log(
    `${name}: mediana ${p50.toFixed(2)} ms, p99 ${p99.toFixed(2)} ms, ${String(samplesCount)} amostras`,
  );
};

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
      dimensions: project.dimensions.length,
      junctions: junctionsOf(project),
    }).toEqual(counts);

    const { latency } = await bench(name, () => {
      analyzeProject(project);
    }).run(OPTIONS);
    report(name, latency);
  });
});

describe("validação, gravação e leitura", () => {
  test.for([HOUSE, LIMIT])("$name", async ({ name, project }, { bench }) => {
    const written = serializeProject(project);
    if (!written.ok) throw new Error("O projeto deveria ser gravado.");
    expect(deserializeProject(written.value).ok).toBe(true);
    console.log(`${name}: ${String(written.value.length)} caracteres`);

    const operations = {
      validateProject: () => validateProject(project),
      serializeProject: () => serializeProject(project),
      deserializeProject: () => deserializeProject(written.value),
    };
    for (const [operation, run] of Object.entries(operations)) {
      const { latency } = await bench(operation, () => {
        run();
      }).run(OPTIONS);
      report(`${operation}, ${name}`, latency);
    }
  });
});

/** Só a regra do deslocamento e as distâncias livres. Uma edição ainda valida e analisa o candidato (SPEC-004, R-13). */
describe("deslocamento de parede", () => {
  const moves: readonly {
    name: string;
    project: Project;
    move: WallMoveRequest;
  }[] = [
    {
      name: HOUSE.name,
      project: HOUSE.project,
      move: { wallId: "middle", side: "right", distanceMm: 100 },
    },
    {
      // Nesta planta toda parede continua na seguinte, e nenhuma pode se mover: mede-se a recusa.
      name: LIMIT.name,
      project: LIMIT.project,
      move: { wallId: "v-4-5", side: "right", distanceMm: 100 },
    },
  ];
  test.for(moves)("$name", async ({ name, project, move }, { bench }) => {
    const analysis = analyzeProject(project);
    const operations = {
      moveWall: () => moveWall(project, move),
      clearancesOf: () => clearancesOf(project, analysis, move.wallId),
    };
    for (const [operation, run] of Object.entries(operations)) {
      const { latency } = await bench(operation, () => {
        run();
      }).run(OPTIONS);
      report(`${operation}, ${name}`, latency);
    }
  });
});
