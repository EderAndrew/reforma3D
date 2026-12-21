import { CATALOG, type FurnitureType } from "@repo/furniture/catalog";
import type { FurnitureObject } from "@repo/furniture/object";
import { expect, test } from "vitest";
import { buildFurnitureMesh } from "../src/furniture-mesh.ts";

/**
 * Medição da malha de um objeto, sem navegador (SPEC-005, R-16). A meta é p99 até 2 ms no maior tipo, nas medidas
 * máximas, e por isso todos os tipos são medidos assim. Os números valem só para a máquina registrada em
 * specs/005-parametric-furniture-decoration/validation/performance.md.
 */

const OPTIONS = { time: 500, warmupTime: 200 };
const TIMEOUT_MS = 60_000;

const atMaximum = (type: FurnitureType): FurnitureObject => ({
  id: "objeto-1",
  type: type.id,
  typeVersion: type.version,
  name: type.name,
  widthMm: type.width.maxMm,
  depthMm: type.depth.maxMm,
  heightMm: type.height.maxMm,
  sizeOrigin: { width: "user", depth: "user", height: "user" },
  position: { xMm: 0, yMm: 0 },
  rotationDeg: 0,
  elevationMm: 0,
});

test(
  "cada tipo nas medidas máximas",
  { timeout: TIMEOUT_MS },
  async ({ bench }) => {
    for (const type of CATALOG) {
      const object = atMaximum(type);
      expect(buildFurnitureMesh(object).ok, type.id).toBe(true);
      const { latency } = await bench(type.id, () => {
        buildFurnitureMesh(object);
      }).run(OPTIONS);
      console.log(
        `${type.name}: mediana ${latency.p50.toFixed(3)} ms, p99 ${latency.p99.toFixed(3)} ms, ${String(latency.samplesCount)} amostras`,
      );
    }
  },
);
