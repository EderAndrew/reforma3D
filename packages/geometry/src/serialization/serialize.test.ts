import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { buildProject, buildWall } from "../fixtures/build.ts";
import { dimensionedRoom } from "../fixtures/dimensions.ts";
import { integratedRooms, partitionedRoom } from "../fixtures/integrated.ts";
import { doorAndWindow, passage } from "../fixtures/openings.ts";
import {
  adjacentRooms,
  diagonalRoom,
  lShapedRoom,
  rectangularRoom,
} from "../fixtures/rooms.ts";
import { MAX_JSON_LENGTH } from "../limits.ts";
import { analyzeProject } from "../measurement/analyze.ts";
import type { Project } from "../project/types.ts";
import { areEquivalent } from "./equivalence.ts";
import { deserializeProject, serializeProject } from "./serialize.ts";

const write = (project: Project): string => {
  const result = serializeProject(project);
  if (!result.ok)
    throw new Error(`não gravou: ${JSON.stringify(result.issues)}`);
  return result.value;
};
const read = (text: string): Project => {
  const result = deserializeProject(text);
  if (!result.ok) throw new Error(`não leu: ${JSON.stringify(result.issues)}`);
  return result.value;
};

describe("ida e volta (FR-103, SC-008)", () => {
  it.each([
    ["A", rectangularRoom],
    ["B", adjacentRooms],
    ["C", lShapedRoom],
    ["D", diagonalRoom],
    ["E", doorAndWindow],
    ["H", integratedRooms],
    ["I", dimensionedRoom],
    ["J", partitionedRoom],
    ["K", passage],
  ])("Fixture %s: dados e medidas iguais", (_, { project }) => {
    const copy = structuredClone(project);
    const text = write(project);
    const restored = read(text);
    expect(restored).toEqual(project);
    expect(areEquivalent(restored, project)).toBe(true);
    expect(analyzeProject(restored)).toEqual(analyzeProject(project));
    // Gravar de novo dá o mesmo texto, e gravar não altera a entrada.
    expect(write(restored)).toBe(text);
    expect(project).toEqual(copy);
  });

  it("preserva origem e confirmação de cada medida", () => {
    const [south, ...others] = rectangularRoom.project.walls;
    if (!south) throw new Error("fixture sem paredes");
    const project: Project = {
      ...rectangularRoom.project,
      walls: [
        {
          ...south,
          thickness: { ...south.thickness, source: "plan" },
          height: {
            ...south.height,
            source: "inferred",
            status: "unconfirmed",
          },
          start: { ...south.start, source: "derived", status: "unconfirmed" },
        },
        ...others,
      ],
    };
    expect(read(write(project))).toEqual(project);
  });

  it("números sem valor binário exato voltam iguais, e o projeto segue válido (EC-09)", () => {
    fc.assert(
      fc.property(
        fc.double({ min: -40_000, max: 40_000, noNaN: true }),
        fc.double({ min: -40_000, max: 40_000, noNaN: true }),
        fc.double({ min: 0, max: 2 * Math.PI, noNaN: true }),
        (dx, dy, angle) => {
          const move = ({ x, y }: { x: number; y: number }) => ({
            x: x * Math.cos(angle) - y * Math.sin(angle) + dx,
            y: x * Math.sin(angle) + y * Math.cos(angle) + dy,
          });
          const project: Project = {
            ...integratedRooms.project,
            walls: integratedRooms.project.walls.map((wall) => ({
              ...wall,
              start: { ...wall.start, value: move(wall.start.value) },
              end: { ...wall.end, value: move(wall.end.value) },
            })),
            virtualBoundaries: integratedRooms.project.virtualBoundaries.map(
              (item) => ({
                ...item,
                start: { ...item.start, value: move(item.start.value) },
                end: { ...item.end, value: move(item.end.value) },
              }),
            ),
          };
          const restored = read(write(project));
          expect(areEquivalent(restored, project)).toBe(true);
          expect(restored.walls).toEqual(
            // O JSON não distingue −0 de 0, que são a mesma medida.
            project.walls.map((wall) => ({
              ...wall,
              start: { ...wall.start, value: withoutNegativeZero(wall.start) },
              end: { ...wall.end, value: withoutNegativeZero(wall.end) },
            })),
          );
        },
      ),
      { seed: 7, numRuns: 200 },
    );
  });
});

const withoutNegativeZero = ({
  value: { x, y },
}: Project["walls"][number]["start"]) => ({ x: x + 0, y: y + 0 });

describe("só dados de entrada são gravados (FR-003)", () => {
  it("a Fixture I traz as cotas declaradas, e nada calculado", () => {
    const data = JSON.parse(write(dimensionedRoom.project)) as object;
    expect(data).toEqual(dimensionedRoom.project);
    const names = new Set<string>();
    JSON.stringify(data, (key, value: unknown) => {
      names.add(key);
      return value;
    });
    expect(
      [...names].filter((name) => /mm|area|diverg|calc/i.test(name)),
    ).toEqual([]);
  });

  it("recusa um dado derivado junto do projeto, em vez de descartá-lo", () => {
    const project = { ...rectangularRoom.project, areaMm2: 1 };
    expect(serializeProject(project)).toMatchObject({
      ok: false,
      issues: [{ code: "schema.unexpected_field", field: "areaMm2" }],
    });
  });
});

describe("a marca de projeto não é prova (FR-104, FR-108)", () => {
  const [south, ...others] = rectangularRoom.project.walls;
  if (!south) throw new Error("fixture sem paredes");
  const broken: Project = {
    ...rectangularRoom.project,
    walls: [
      { ...south, end: { ...south.end, value: { x: 3000, y: -75 } } },
      ...others,
    ],
  };

  it("um projeto inválido não é gravado, mesmo com o tipo certo", () => {
    const result = serializeProject(broken);
    expect(result).toMatchObject({ ok: false, issues: [{ entity: "room" }] });
    expect(result).not.toHaveProperty("value");
  });

  it("dados inválidos marcados como projeto não são lidos", () => {
    const result = deserializeProject(JSON.stringify(broken));
    expect(result).toMatchObject({
      ok: false,
      outcome: "invalid",
      issues: [{ entity: "room" }],
    });
    expect(result).not.toHaveProperty("value");
  });

  it("um projeto com medida desconhecida é lido como incompleto", () => {
    const text = JSON.stringify({
      ...rectangularRoom.project,
      walls: [
        {
          ...south,
          height: { value: null, source: null, status: "unknown" },
        },
        ...others,
      ],
    });
    expect(deserializeProject(text)).toMatchObject({
      ok: false,
      outcome: "incomplete",
      issues: [{ code: "measurement.unknown" }],
    });
  });

  it("um rascunho não é lido como projeto", () => {
    expect(
      deserializeProject(
        JSON.stringify({ ...rectangularRoom.project, kind: "draft" }),
      ),
    ).toMatchObject({
      ok: false,
      outcome: "invalid",
      issues: [{ code: "schema.invalid_value", field: "kind" }],
    });
  });
});

describe("números não finitos (EC-01)", () => {
  it("NaN não vira null ao gravar", () => {
    const [south, ...others] = rectangularRoom.project.walls;
    if (!south) throw new Error("fixture sem paredes");
    expect(
      serializeProject({
        ...rectangularRoom.project,
        walls: [
          { ...south, height: { ...south.height, value: Number.NaN } },
          ...others,
        ],
      }),
    ).toMatchObject({
      ok: false,
      issues: [{ code: "number.not_finite", field: "walls[0].height.value" }],
    });
  });

  it("1e999 no texto é recusado", () => {
    const text = write(rectangularRoom.project).replace("2700", "1e999");
    expect(deserializeProject(text)).toMatchObject({
      ok: false,
      outcome: "invalid",
      issues: [{ code: "number.not_finite", field: "walls[0].height.value" }],
    });
  });
});

describe("texto inválido", () => {
  it("JSON malformado é inválido, e não incompleto", () => {
    expect(deserializeProject('{"schemaVersion": 1')).toMatchObject({
      ok: false,
      outcome: "invalid",
      issues: [{ code: "json.invalid", category: "syntax" }],
    });
  });

  it("texto acima do limite não é lido", () => {
    expect(deserializeProject(" ".repeat(MAX_JSON_LENGTH + 1))).toMatchObject({
      ok: false,
      outcome: "invalid",
      issues: [{ code: "limit.exceeded" }],
    });
  });

  it("identificadores com caracteres de controle voltam iguais", () => {
    const id = (prefix: string, index: number) =>
      `${prefix}${String(index).padStart(3, "0")}${"\u0001".repeat(60)}`;
    const walls = Array.from({ length: 200 }, (_, index) =>
      buildWall(id("w", index), [0, index * 400], [1000, index * 400], 100),
    );
    const project = buildProject("p", "Textos longos", walls);
    expect(read(write(project))).toEqual(project);
  });
});
