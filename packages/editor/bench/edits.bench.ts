import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import type { Opening, Project, Room, Wall } from "@repo/geometry/project";
import { describe, expect, test } from "vitest";
import { proposeEdit } from "../src/edits.ts";
import { record, redo, startHistory, undo } from "../src/history.ts";
import { type House, openHouse } from "../src/house.ts";
import { readHouse, writeHouse } from "../src/house-file.ts";

/**
 * Medição de abrir, alterar, desfazer e gravar, sem navegador (NFR-005, D-10, FR-156). Os números valem só para a
 * máquina e o método registrados em specs/004-interactive-residential-editor/validation/performance.md. A medição de
 * aplicar com a cena, no navegador, está no mesmo arquivo.
 */

const OPTIONS = { time: 1500, warmupTime: 300 };
/** A grade de 1.000 junções leva centenas de milissegundos por amostra. */
const TIMEOUT_MS = 300_000;

const range = (length: number) => Array.from({ length }, (_, index) => index);
const confirmed = <Value>(value: Value) =>
  ({ value, source: "user", status: "confirmed" }) as const;

const wall = (
  id: string,
  [x1, y1]: readonly [number, number],
  [x2, y2]: readonly [number, number],
  thickness = 150,
): Wall => ({
  id,
  start: confirmed({ x: x1, y: y1 }),
  end: confirmed({ x: x2, y: y2 }),
  thickness: confirmed(thickness),
  height: confirmed(2700),
  baseElevation: confirmed(0),
});

const empty = (id: string): Project => ({
  schemaVersion: 1,
  kind: "project",
  id,
  name: "Planta no limite",
  unit: "mm",
  walls: [],
  rooms: [],
  openings: [],
  virtualBoundaries: [],
  dimensions: [],
});

/** 10 × 10 espaços de 3,00 m, 199 paredes com um vão cada e 50 ambientes. Planta sintética, não é uma casa. */
function planAtLimit(): Project {
  const [rows, columns, size] = [9, 10, 3000];
  const h = (row: number, column: number) =>
    `h-${String(row)}-${String(column)}`;
  const v = (row: number, column: number) =>
    `v-${String(row)}-${String(column)}`;
  const walls = [
    ...range(rows + 1).flatMap((row) =>
      range(columns).map((column) =>
        wall(
          h(row, column),
          [column * size, row * size],
          [(column + 1) * size, row * size],
        ),
      ),
    ),
    ...range(rows).flatMap((row) =>
      range(columns + 1).map((column) =>
        wall(
          v(row, column),
          [column * size, row * size],
          [column * size, (row + 1) * size],
        ),
      ),
    ),
  ];
  const rooms = range(50).map((index): Room => {
    const [row, column] = [Math.floor(index / columns), index % columns];
    return {
      id: `room-${String(index)}`,
      name: "Parte",
      walls: [
        { wallId: h(row, column), side: "left" },
        { wallId: v(row, column + 1), side: "left" },
        { wallId: h(row + 1, column), side: "right" },
        { wallId: v(row, column), side: "right" },
      ],
    };
  });
  const openings = walls.map(({ id }): Opening => ({
    id: `o-${id}`,
    type: "window",
    wallId: id,
    offset: confirmed(1000),
    width: confirmed(900),
    height: confirmed(1200),
    elevation: confirmed(900),
  }));
  return { ...empty("plan-at-limit"), walls, rooms, openings };
}

/** 25 × 40 paredes, com 1.000 cruzamentos, o máximo aceito. */
const gridAtJunctionLimit = (): Project => ({
  ...empty("grid-at-limit"),
  walls: [
    ...range(25).map((row) =>
      wall(`h${String(row)}`, [-500, row * 1000], [39_500, row * 1000], 100),
    ),
    ...range(40).map((column) =>
      wall(
        `v${String(column)}`,
        [column * 1000, -500],
        [column * 1000, 24_500],
        100,
      ),
    ),
  ],
});

const PLANS = [
  { name: "casa de referência (Fixture F)", project: referenceHouse.project },
  { name: "projeto no limite", project: planAtLimit() },
  { name: "grade com 1.000 junções", project: gridAtJunctionLimit() },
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

const opened = (project: Project): House => {
  const result = openHouse(project);
  if (!result.ok) throw new Error(`${result.reason}: o projeto deveria abrir.`);
  return result.house;
};

describe("alterar, desfazer e gravar", () => {
  test.for(PLANS)(
    "$name",
    { timeout: TIMEOUT_MS },
    async ({ name, project }, { bench }) => {
      const house = opened(project);
      const firstWall = house.project.walls[0];
      if (!firstWall) throw new Error("A planta deveria ter paredes.");

      // Os dois valores se alternam, para que nenhuma chamada seja "sem efeito".
      let flip = false;
      const edit = () => {
        flip = !flip;
        return proposeEdit(house, {
          type: "wall-size",
          wallId: firstWall.id,
          field: "height",
          valueMm: flip ? 2900 : 2800,
        });
      };
      const changed = edit();
      if (!changed.ok || changed.unchanged) throw new Error("Deveria alterar.");
      const stepped = record(startHistory(house), changed.house, "altura");
      const written = writeHouse(house);
      if (!written.ok) throw new Error(written.reason);
      console.log(
        `${name}: ${String(written.text.length)} caracteres gravados`,
      );

      const operations = {
        "proposeEdit (validar, analisar e conferir a intenção)": () => edit(),
        "record + undo + redo": () => {
          const back = undo(stepped);
          if (back) redo(back);
        },
        writeHouse: () => writeHouse(house),
        "readHouse (abrir o que foi gravado)": () => readHouse(written.text),
      };
      for (const [operation, run] of Object.entries(operations)) {
        const { latency } = await bench(operation, () => {
          run();
        }).run(OPTIONS);
        report(`${operation}, ${name}`, latency);
      }
    },
  );
});

test("uma sequência de 100 alterações não passa do limite do histórico", () => {
  let history = startHistory(opened(referenceHouse.project));
  for (let step = 0; step < 100; step += 1) {
    const wallId = history.present.project.walls[0]?.id ?? "";
    const result = proposeEdit(history.present, {
      type: "wall-size",
      wallId,
      field: "height",
      valueMm: 2800 + (step % 2) * 100,
    });
    if (!result.ok || result.unchanged) throw new Error("Deveria alterar.");
    history = record(history, result.house, "altura");
  }
  expect(history.past.length).toBeLessThanOrEqual(100);
});
