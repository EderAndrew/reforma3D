import { analyzeProject } from "@repo/geometry/analysis";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { validateProject } from "@repo/geometry/validation";
import { describe, expect, test } from "vitest";
import { buildHouseScene } from "../src/house-scene.ts";
import { openProject } from "../src/open-project.ts";
import {
  combAtVertexLimit,
  gridAtJunctionLimit,
  hostileFan,
  planAtLimit,
} from "../tests/plan-at-limit.ts";

/**
 * Medição da abertura e da geração da cena, sem navegador (FR-152, FR-153, SEC-003). As metas são as da R-08. Os
 * números valem só para a máquina e o método registrados em
 * specs/003-procedural-3d-rendering/validation/performance.md.
 */

const OPTIONS = { time: 2000, warmupTime: 500 };
/** A grade de 1.000 junções leva centenas de milissegundos por amostra. */
const TIMEOUT_MS = 300_000;

const PLANS = [
  { name: "casa de referência (Fixture F)", project: referenceHouse.project },
  {
    name: "projeto no limite: 200 paredes, 200 vãos, 50 ambientes",
    project: planAtLimit(),
  },
  { name: "grade com 1.000 junções", project: gridAtJunctionLimit() },
  { name: "sala de 1.000 vértices", project: combAtVertexLimit() },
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

describe("abrir e gerar", () => {
  test.for(PLANS)(
    "$name",
    { timeout: TIMEOUT_MS },
    async ({ name, project }, { bench }) => {
      const opened = openProject(project);
      if (opened.kind !== "ready") throw new Error("O projeto deveria abrir.");
      const { analysis } = opened;
      const result = buildHouseScene(opened.project, analysis);
      if (!result.ok) throw new Error(result.reason);
      console.log(`${name}: ${String(result.scene.triangleCount)} triângulos`);

      const operations = {
        validateProject: () => validateProject(project),
        analyzeProject: () => analyzeProject(opened.project),
        buildHouseScene: () => buildHouseScene(opened.project, analysis),
        "tudo, da entrada à cena": () => {
          const again = openProject(project);
          if (again.kind === "ready")
            buildHouseScene(again.project, again.analysis);
        },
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

test("entrada recusada: 200 paredes em leque", async ({ bench }) => {
  const project = hostileFan();
  expect(openProject(project).kind).toBe("invalid");

  const { latency } = await bench("openProject", () => {
    openProject(project);
  }).run(OPTIONS);
  report("openProject, 200 paredes em leque", latency);
});
