"use client";

import { typeOf } from "@repo/furniture/catalog";
import { useCallback } from "react";

import { useEditorStore } from "../editor-store-provider";

import { SpatialAnnouncer } from "./spatial-announcer";
import { SpatialSummary } from "./spatial-summary";
import { useSpatialCheck } from "./use-spatial-check";

/**
 * A conferência do espaço da casa aberta: resumo e anúncio (SPEC-006, US-009). O estado fica aqui, e não na página do
 * editor, para o fim de uma análise redesenhar só o resumo, e não a cena, o painel e a lista (SC-013).
 */
export function SpatialCheck({
  isEditing,
  className,
}: {
  /** Um objeto está sendo arrastado. */
  isEditing: boolean;
  className?: string;
}) {
  const house = useEditorStore((state) => state.house);
  const openedCount = useEditorStore((state) => state.openedCount);
  const { situation, runs, retry } = useSpatialCheck(
    house,
    openedCount,
    isEditing,
  );
  const { objects } = house;
  const nameOf = useCallback(
    (objectId: string) => {
      const object = objects.find(({ id }) => id === objectId);
      return object ? `${typeOf(object.type).name} "${object.name}"` : "";
    },
    [objects],
  );
  return (
    <>
      <SpatialSummary
        situation={situation}
        runs={runs}
        objectCount={objects.length}
        nameOf={nameOf}
        onRetry={retry}
        className={className}
      />
      <SpatialAnnouncer
        situation={situation}
        openedCount={openedCount}
        objectCount={objects.length}
        nameOf={nameOf}
      />
    </>
  );
}
