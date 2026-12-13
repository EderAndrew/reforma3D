import { analyzeProject } from "@repo/geometry/analysis";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import type { Project } from "@repo/geometry/project";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildHouseScene } from "../src/house-scene.ts";
import { openProject } from "../src/open-project.ts";
import {
  areaOf,
  coplanarOverlaps,
  enclosedVolume,
  trianglesOf,
} from "./mesh-checks.ts";
import {
  combAtVertexLimit,
  gridAtJunctionLimit,
  hostileFan,
  LIMIT_COUNTS,
  planAtLimit,
} from "./plan-at-limit.ts";

/** Limite de triângulos (SEC-002, R-08). O teto é escrito à mão, e não lido da constante. */

const CEILING = 100_000;

const sceneOf = (project: Project) => {
  const opened = openProject(project);
  if (opened.kind !== "ready") throw new Error(opened.kind);
  const result = buildHouseScene(opened.project, opened.analysis);
  if (!result.ok) throw new Error(result.reason);
  return result.scene;
};

describe("projetos válidos nos limites do Geometry Core ficam abaixo do teto", () => {
  it("200 paredes, 200 vãos e 50 ambientes", () => {
    const project = planAtLimit();
    expect({
      walls: project.walls.length,
      rooms: project.rooms.length,
      openings: project.openings.length,
    }).toEqual(LIMIT_COUNTS);

    const scene = sceneOf(project);
    expect(scene.walls).toHaveLength(200);
    expect(scene.floors.parts).toHaveLength(50);
    expect(scene.triangleCount).toBeLessThan(CEILING);
    // 25 espaços de 2,85 × 2,85 m
    expect(areaOf(trianglesOf(scene.floors))).toBeCloseTo(203.0625, 3);
    // Planta: 199 eixos de 3,00 m e os 110 encontros, menos o que se repete, e a divisória de 1,425 m.
    // (30,15 × 27,15 − 90 × 2,85²) + 1,425 × 0,10 = 87,69 m².
    // Vãos de 0,90 m: 67 janelas de 1,20 m, 66 portas e 66 passagens de 2,10 m. O da divisória tem 0,40 m.
    const openingsM3 = project.openings.reduce(
      (sum, { wallId, width, height }) =>
        sum +
        (width.value * height.value * (wallId === "partition" ? 100 : 150)) /
          1e9,
      0,
    );
    const solids = scene.walls.flatMap(({ solid }) => trianglesOf(solid));
    expect(enclosedVolume(solids)).toBeCloseTo(87.69 * 2.7 - openingsM3, 2);
  });

  it.each([
    ["só janelas, o vão com mais triângulos", planAtLimit(["window"])],
    ["1.000 junções", gridAtJunctionLimit()],
    ["uma sala de 1.000 vértices", combAtVertexLimit()],
  ])("%s", (_, project) => {
    expect(sceneOf(project).triangleCount).toBeLessThan(CEILING);
  });

  it("a sala de 1.000 vértices tem um piso exato, sem sobreposição", () => {
    const { floors } = sceneOf(combAtVertexLimit());
    const triangles = trianglesOf(floors);

    expect(triangles).toHaveLength(998);
    expect(coplanarOverlaps(triangles)).toEqual([]);
  });

  it("entrada feita para ser lenta é recusada antes de gerar a cena", () => {
    expect(openProject(hostileFan())).toMatchObject({ kind: "invalid" });
  });
});

describe("com um teto menor", () => {
  afterEach(() => {
    vi.doUnmock("../src/limits.ts");
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  /** A cena com outro teto, e quantos números foram alocados para ela. */
  async function buildWith(maxTriangles: number) {
    vi.resetModules();
    vi.doMock("../src/limits.ts", async (load) => ({
      ...(await load()),
      MAX_SCENE_TRIANGLES: maxTriangles,
    }));
    const { buildHouseScene: build } = await import("../src/house-scene.ts");
    const { project } = referenceHouse;
    const analysis = analyzeProject(project);

    let allocated = 0;
    class CountedArray extends Float32Array {
      constructor(length: number) {
        super(length);
        allocated += length;
      }
    }
    vi.stubGlobal("Float32Array", CountedArray);
    const result = build(project, analysis);
    vi.unstubAllGlobals();
    return { result, allocated };
  }

  it("no valor exato é aceito, e com um triângulo a menos é recusado, sem cena", async () => {
    const { triangleCount } = sceneOf(referenceHouse.project);
    const exact = await buildWith(triangleCount);
    const below = await buildWith(triangleCount - 1);

    expect(exact.result).toMatchObject({ ok: true, scene: { triangleCount } });
    // Posições e normais: 18 números por triângulo.
    expect(exact.allocated).toBe(triangleCount * 18);
    expect(below.result).toEqual({ ok: false, reason: "too-complex" });
    expect(below.allocated).toBeLessThanOrEqual((triangleCount - 1) * 18);
  });

  it("nenhuma malha é alocada quando a primeira já não cabe", async () => {
    expect(await buildWith(1)).toEqual({
      result: { ok: false, reason: "too-complex" },
      allocated: 0,
    });
  });
});
