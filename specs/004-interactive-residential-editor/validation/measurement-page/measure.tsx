"use client";

/**
 * Página de medição da T062. Copiar esta pasta para `apps/web/app/medicao/`, medir e apagar. Monta o `HouseEditor` real
 * com a Fixture F, o projeto no limite ou a grade, que nenhuma página da aplicação abre.
 */
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { useEffect, useState } from "react";
import { flushSync } from "react-dom";

import { HouseEditor } from "@/features/house-viewer/editor/house-editor";

import {
  gridAtJunctionLimit,
  planAtLimit,
} from "../../../../packages/renderer/tests/plan-at-limit";

const PLANS = {
  F: () => referenceHouse.project,
  limit: () => planAtLimit(),
  grid: gridAtJunctionLimit,
};
type Plan = keyof typeof PLANS;

export function Measure() {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [project, setProject] = useState<unknown>(null);
  useEffect(() => {
    Object.assign(window, {
      measure: {
        /** Entrega a casa e devolve a hora da entrega. O projeto é montado antes de o relógio começar. */
        show: (name: Plan) => {
          const next = PLANS[name]();
          const start = performance.now();
          flushSync(() => {
            setPlan(name);
            setProject(next);
          });
          return start;
        },
      },
    });
  }, []);
  return (
    <main className="mx-auto max-w-screen-2xl px-6 py-6">
      {plan && <HouseEditor key={plan} project={project} />}
    </main>
  );
}
