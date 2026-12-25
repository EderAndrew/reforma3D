"use client";

import type {
  distancesInFrontOf,
  DistancesInFront,
} from "@repo/spatial-validation/distances";
import { useId, useMemo } from "react";

import { useEditorStore } from "../editor-store-provider";
import type { ElementNames } from "../element-names";

import {
  doorDistanceText,
  DOOR_SPACE_TEXTS,
  sideTitles,
} from "./element-texts";
import { useCheck } from "./spatial-check";
import { useDistancesModule } from "./use-distances-module";

/**
 * A distância livre em frente a uma porta ou passagem, de cada lado da parede (SPEC-006, FR-065, FR-067). Não há sentido
 * de abertura cadastrado: nenhum lado é tratado como o da folha.
 */
export function DoorSpace({
  openingId,
  names,
  isIncomplete,
}: {
  openingId: string;
  names: ElementNames;
  isIncomplete: boolean;
}) {
  const distances = useDoorDistances(openingId);
  const { label } = useCheck();
  const titleId = useId();
  if (!distances) return null;
  const sides = [distances.left, distances.right] as const;
  const titles = sideTitles(
    sides.map(({ roomIds }) => roomIds.map(names.room)),
  );
  return (
    <section aria-labelledby={titleId} className="mt-3">
      <h5 id={titleId} className="font-semibold">
        {DOOR_SPACE_TEXTS.title}
      </h5>
      <dl className="mt-1 flex flex-col gap-1">
        {sides.map(({ distance }, side) => (
          <div key={titles[side]}>
            <dt className="font-medium wrap-anywhere">{titles[side]}</dt>
            <dd className="wrap-anywhere">
              {doorDistanceText(distance, label, names.wall)}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-1 text-muted-foreground">{DOOR_SPACE_TEXTS.hint}</p>
      {isIncomplete && (
        <p className="mt-1 text-muted-foreground">
          {DOOR_SPACE_TEXTS.incomplete}
        </p>
      )}
    </section>
  );
}

function useDoorDistances(openingId: string): DistancesInFront | null {
  const loaded = useDistancesModule(true);
  const project = useEditorStore((state) => state.house.project);
  const analysis = useEditorStore((state) => state.house.analysis);
  const objects = useEditorStore((state) => state.house.objects);
  return useMemo(() => {
    const measure: typeof distancesInFrontOf | undefined =
      loaded?.distancesInFrontOf;
    try {
      return measure?.({ project, analysis, objects }, openingId) ?? null;
    } catch {
      return null;
    }
  }, [loaded, project, analysis, objects, openingId]);
}
