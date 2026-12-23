"use client";

import { referenceRoomOf } from "@repo/editor/objects";
import type { SpatialReport } from "@repo/spatial-validation/analyze";
import { createContext, use, useId, useMemo, type ReactNode } from "react";

import { OUTSIDE_ROOMS } from "../element-list-items";
import type { ElementNames } from "../element-names";
import { useEditorStore } from "../editor-store-provider";

import type { Situation } from "./check-state";
import { labelsOf, type LabelOf } from "./finding-texts";
import { SpatialAnnouncer } from "./spatial-announcer";
import { SpatialSummary } from "./spatial-summary";
import { useSpatialCheck } from "./use-spatial-check";

interface Check {
  readonly situation: Situation;
  readonly lastReport: SpatialReport | null;
  readonly runs: number;
  readonly retry: () => void;
  readonly label: LabelOf;
  /** O título da lista, para onde o resumo leva o foco. */
  readonly listTitleId: string;
}

const CheckContext = createContext<Check | null>(null);

export function useCheck(): Check {
  const check = use(CheckContext);
  if (!check) throw new Error("fora de SpatialCheckProvider");
  return check;
}

/**
 * A conferência do espaço da casa aberta (SPEC-006, US-008 e US-009), partilhada pelo resumo e pela lista. O estado fica
 * aqui, e não na página do editor: o fim de uma análise redesenha só quem o lê, e não a cena, o painel do elemento e a
 * lista de elementos, que chegam prontos em `children` (SC-013).
 */
export function SpatialCheckProvider({
  isEditing,
  names,
  children,
}: {
  /** Um objeto está sendo arrastado. */
  isEditing: boolean;
  names: ElementNames;
  children: ReactNode;
}) {
  const house = useEditorStore((state) => state.house);
  const openedCount = useEditorStore((state) => state.openedCount);
  const { situation, lastReport, runs, retry } = useSpatialCheck(
    house,
    openedCount,
    isEditing,
  );
  const label = useMemo(
    () =>
      labelsOf(house.objects, ({ position }) => {
        const roomId = referenceRoomOf(house, {
          x: position.xMm,
          y: position.yMm,
        });
        return roomId === null ? OUTSIDE_ROOMS : names.room(roomId);
      }),
    [house, names],
  );
  const listTitleId = useId();
  const value = useMemo(
    () => ({ situation, lastReport, runs, retry, label, listTitleId }),
    [situation, lastReport, runs, retry, label, listTitleId],
  );
  return (
    <CheckContext value={value}>
      {children}
      <SpatialAnnouncer
        situation={situation}
        openedCount={openedCount}
        objectCount={house.objects.length}
        nameOf={label}
      />
    </CheckContext>
  );
}

export function SpatialCheckSummary({ className }: { className?: string }) {
  const { situation, lastReport, runs, retry, label, listTitleId } = useCheck();
  const objectCount = useEditorStore((state) => state.house.objects.length);
  return (
    <SpatialSummary
      situation={situation}
      runs={runs}
      objectCount={objectCount}
      nameOf={label}
      onRetry={retry}
      onShowList={
        lastReport && objectCount > 0
          ? () => document.getElementById(listTitleId)?.focus()
          : undefined
      }
      className={className}
    />
  );
}
