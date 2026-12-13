import { analyzeProject } from "@repo/geometry/analysis";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { rectangularRoom } from "@repo/geometry/fixtures/rooms";
import { buildHouseScene } from "@repo/renderer/house-scene";
import { openProject } from "@repo/renderer/open-project";
import { describe, expect, it, vi } from "vitest";

/**
 * Entrada hostil pelas duas funções públicas que recebem a casa (R-14, SEC-001, SEC-004, SEC-005). Os limites de tamanho
 * estão em limits.test.ts, e a marca falsa de projeto, em open-project.test.ts.
 */

const house = rectangularRoom.project;

describe("openProject: dados que não são só dados (SEC-001)", () => {
  it("não executa `getter` nem `toJSON` do objeto recebido", () => {
    const run = vi.fn(() => house.walls);
    const withGetter = Object.defineProperty({ ...house }, "walls", {
      enumerable: true,
      get: run,
    });

    expect(openProject(withGetter).kind).toBe("invalid");
    expect(openProject({ ...house, toJSON: run }).kind).toBe("invalid");
    expect(run).not.toHaveBeenCalled();
  });

  it("recusa `__proto__` vindo de JSON, sem contaminar os objetos", () => {
    const text = JSON.stringify(house).replace(
      "{",
      '{"__proto__":{"isEmpty":true},',
    );

    expect(openProject(JSON.parse(text)).kind).toBe("invalid");
    expect("isEmpty" in {}).toBe(false);
  });

  it("recusa referência circular e aninhamento sem fim, sem travar", () => {
    const circular: Record<string, unknown> = { ...house };
    circular.rooms = [circular];
    let deep: unknown = "fim";
    for (let level = 0; level < 100_000; level += 1) deep = [deep];

    expect(openProject(circular).kind).toBe("invalid");
    expect(openProject({ ...house, dimensions: deep }).kind).toBe("invalid");
  });

  it("recusa classe própria e lista com buracos", () => {
    class Project {
      readonly kind = "project";
    }

    expect(openProject(Object.assign(new Project(), house)).kind).toBe(
      "invalid",
    );
    expect(openProject({ ...house, openings: new Array(3) }).kind).toBe(
      "invalid",
    );
  });
});

describe("textos do projeto (SEC-005)", () => {
  it("um nome com marcação continua só texto, e não chega à cena", () => {
    const name = '<img src=x onerror="alert(1)">';
    const opened = openProject({
      ...house,
      name,
      rooms: house.rooms.map((room) => ({ ...room, name })),
    });
    if (opened.kind !== "ready") throw new Error(opened.kind);
    const result = buildHouseScene(opened.project, opened.analysis);

    expect(opened.project.name).toBe(name);
    expect(JSON.stringify(result)).not.toContain("onerror");
  });
});

/** Caminho de cada número de um dado. */
function numberPaths(value: unknown, path: readonly string[] = []): string[][] {
  if (typeof value === "number") return [[...path]];
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([key, item]) =>
    numberPaths(item, [...path, key]),
  );
}

/** Uma cópia com um só número trocado. */
function withNumber<Value>(
  value: Value,
  path: readonly string[],
  number: number,
): Value {
  const copy = structuredClone(value);
  const last = path.at(-1) ?? "";
  const parent = path
    .slice(0, -1)
    .reduce(
      (item, key) => item[key] as Record<string, unknown>,
      copy as Record<string, unknown>,
    );
  parent[last] = number;
  return copy;
}

/**
 * `buildHouseScene` só recebe o que `openProject` aprovou. Aqui essa regra é quebrada de propósito: um número
 * impossível pode fazer a geração falhar, mas nunca chegar à GPU.
 */
describe("buildHouseScene sem passar por openProject (SEC-004)", () => {
  const { project } = referenceHouse;
  const analysis = analyzeProject(project);

  it.each([NaN, Infinity, -Infinity, 1e300])(
    "%s em qualquer número do projeto ou da análise: falha, ou uma cena só com números finitos",
    (number) => {
      const results = [
        ...numberPaths(project).map(
          (path) =>
            [
              path,
              () =>
                buildHouseScene(withNumber(project, path, number), analysis),
            ] as const,
        ),
        ...numberPaths(analysis).map(
          (path) =>
            [
              path,
              () =>
                buildHouseScene(project, withNumber(analysis, path, number)),
            ] as const,
        ),
      ];
      expect(results.length).toBeGreaterThan(500);

      const bad = results.flatMap(([path, build]) => {
        try {
          const result = build();
          if (!result.ok) return [];
          const { walls, floors, thresholds, bounds, origin } = result.scene;
          const meshes = [
            floors,
            thresholds,
            ...walls.flatMap(({ solid, contacts, footprint, frames, glass }) =>
              [solid, ...contacts, footprint, frames, glass].filter(
                (mesh) => mesh !== null,
              ),
            ),
          ];
          const isFinite =
            meshes.every(
              ({ positions, normals }) =>
                positions.every(Number.isFinite) &&
                normals.every(Number.isFinite),
            ) &&
            [...bounds.min, ...bounds.max, origin.xMm, origin.yMm].every(
              Number.isFinite,
            );
          return isFinite ? [] : [path.join(".")];
        } catch (error) {
          return [`${path.join(".")}: ${String(error)}`];
        }
      });
      expect(bad).toEqual([]);
    },
    60_000,
  );
});
