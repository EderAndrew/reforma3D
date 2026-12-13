"use client";

import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import type { Project } from "@repo/geometry/project";
import { buildHouseScene } from "@repo/renderer/house-scene";
import { openProject } from "@repo/renderer/open-project";
import { useEffect, useState } from "react";
import { flushSync } from "react-dom";

import { HouseViewer } from "@/features/house-viewer/house-viewer";
import { viewpointsOf } from "@/features/house-viewer/view-state";

import {
  combAtVertexLimit,
  gridAtJunctionLimit,
  hostileFan,
  planAtLimit,
} from "../../../../packages/renderer/tests/plan-at-limit";

/**
 * Página temporária de medição (SPEC-003, T096). Não faz parte do produto: copie para `apps/web/app/medicao/`, meça com
 * o build de produção e apague. Mostra o mesmo `HouseViewer` de `/visualizacao`, com plantas que aquela página não abre.
 */
const PLANS: Readonly<Record<string, () => Project>> = {
  F: () => referenceHouse.project,
  limit: () => planAtLimit(),
  grid: gridAtJunctionLimit,
  comb: combAtVertexLimit,
  fan: hostileFan,
};

const planOf = (name: string): Project => {
  const plan = PLANS[name]?.();
  if (!plan) throw new Error(name);
  // Sempre outro objeto: entregar o mesmo projeto de novo não desenharia nada.
  return structuredClone(plan);
};

export function Measure() {
  const [project, setProject] = useState<unknown>(null);

  useEffect(() => {
    const api = {
      /** Baixa o código 3D, para não contar a rede. */
      preload: async () => {
        await import("@/features/house-viewer/scene/house-canvas");
      },
      /** Só as contas, sem desenhar. */
      compute(name: string) {
        const plan = planOf(name);
        const start = performance.now();
        const opened = openProject(plan);
        const openMs = performance.now() - start;
        if (opened.kind !== "ready") return { kind: opened.kind, openMs };
        const built = performance.now();
        const result = buildHouseScene(opened.project, opened.analysis);
        const sceneMs = performance.now() - built;
        const viewed = performance.now();
        viewpointsOf(opened);
        return {
          kind: opened.kind,
          openMs,
          sceneMs,
          viewpointsMs: performance.now() - viewed,
          triangles: result.ok ? result.scene.triangleCount : result.reason,
        };
      },
      /** Entrega a casa ao `HouseViewer` e devolve o instante em que começou. */
      show(name: string) {
        const plan = planOf(name);
        const start = performance.now();
        flushSync(() => {
          setProject(plan);
        });
        return start;
      },
    };
    (window as unknown as { measure: typeof api }).measure = api;
  }, []);

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <HouseViewer project={project} />
    </main>
  );
}
