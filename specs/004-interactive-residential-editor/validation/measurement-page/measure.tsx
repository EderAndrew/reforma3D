"use client";

/**
 * Página de medição da T062 e da T110. Copiar esta pasta para `apps/web/app/medicao/`, medir e apagar. Monta o
 * `HouseEditor` real com a Fixture F, o projeto no limite, a variante dele com uma parede móvel (T110) ou a grade, que
 * nenhuma página da aplicação abre.
 */
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { useEffect, useState } from "react";
import { flushSync } from "react-dom";

import { HouseEditor } from "@/features/house-viewer/editor/house-editor";

import {
  gridAtJunctionLimit,
  planAtLimit,
} from "../../../../packages/renderer/tests/plan-at-limit";

/** T110: o limite, com a divisória solta trocada por uma parede inteira, presa em cima e embaixo, que pode se mover. */
function movablePlan() {
  const base = planAtLimit();
  const confirmed = <V,>(value: V) =>
    ({ value, source: "user", status: "confirmed" }) as const;
  const face = (wallId: string, side: "left" | "right") => ({ wallId, side });
  // O último espaço dividido (linha 2, coluna 4) dá lugar a dois ambientes, um de cada lado da parede.
  const dropped = new Set(["down-2-4", "up-2-4"]);
  return {
    ...base,
    walls: base.walls.map((wall) =>
      wall.id === "partition"
        ? {
            ...wall,
            start: confirmed({ x: 29_500, y: 27_000 }),
            end: confirmed({ x: 29_500, y: 24_000 }),
          }
        : wall,
    ),
    rooms: [
      ...base.rooms.filter(({ id }) => !dropped.has(id)),
      {
        id: "west-of-partition",
        name: "Oeste",
        walls: [
          face("h-8-9", "left"),
          face("h-9-9", "right"),
          face("v-8-9", "right"),
          face("partition", "right"),
        ],
      },
      {
        id: "east-of-partition",
        name: "Leste",
        walls: [
          face("h-8-9", "left"),
          face("h-9-9", "right"),
          face("v-8-10", "left"),
          face("partition", "left"),
        ],
      },
    ],
    virtualBoundaries: base.virtualBoundaries.filter(
      ({ id }) => id !== "split-2-4",
    ),
  };
}

const PLANS = {
  F: () => referenceHouse.project,
  limit: () => planAtLimit(),
  movable: movablePlan,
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
