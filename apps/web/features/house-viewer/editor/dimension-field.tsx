"use client";

import { measurementStateOf } from "../review-texts";
import type { DimensionDetail } from "../measurement-notices";

import { useEditorStore } from "./editor-store-provider";
import { MeasureField } from "./measure-field";
import { keyOf, refOf, type MeasureTarget } from "./pending-value";

/**
 * O valor informado de uma cota (SPEC-004, FR-102). Muda só esse valor: a geometria não se move e nenhuma outra cota
 * muda. A diferença para o desenho aparece ao lado, na lista das cotas.
 */
export function DimensionField({
  detail,
  rank,
  announce,
}: {
  detail: DimensionDetail;
  rank: number;
  announce: (message: string) => void;
}) {
  const dimension = useEditorStore((state) =>
    state.house.project.dimensions.find(({ id }) => id === detail.id),
  );
  if (!dimension) return null;
  const target: MeasureTarget = {
    type: "dimension-value",
    dimensionId: dimension.id,
  };
  return (
    <MeasureField
      where={detail.place}
      rank={rank}
      announce={announce}
      property={{
        id: dimension.id,
        label: "Medida informada",
        kind: "input",
        value: detail.declared,
        state: measurementStateOf(dimension.source, dimension.status),
        isUnreviewed: dimension.status !== "confirmed",
        editor: {
          key: keyOf(target),
          target,
          valueMm: dimension.value,
          help: "Muda só a medida informada. O desenho não se move.",
          historyLabel: `medida informada de ${detail.place}`,
          confirm:
            dimension.status === "confirmed"
              ? null
              : { ref: refOf(target), shown: dimension.value },
        },
      }}
    />
  );
}
