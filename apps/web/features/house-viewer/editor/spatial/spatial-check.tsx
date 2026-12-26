"use client";

import type { House } from "@repo/editor/house";
import { referenceRoomOf } from "@repo/editor/objects";
import type { SpatialReport } from "@repo/spatial-validation/analyze";
import {
  createContext,
  use,
  useCallback,
  useId,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { OUTSIDE_ROOMS } from "../element-list-items";
import type { ElementNames } from "../element-names";
import { useEditorStore } from "../editor-store-provider";

import type { Situation } from "./check-state";
import { labelsOf, type LabelOf } from "./finding-texts";
import { HighlightedContext } from "./highlighted";
import { RequestedDistanceField } from "./requested-distance";
import { SpatialAnnouncer } from "./spatial-announcer";
import { SpatialSummary } from "./spatial-summary";
import { useDistancesModule } from "./use-distances-module";
import { useSpatialCheck } from "./use-spatial-check";

interface Check {
  readonly situation: Situation;
  readonly lastReport: SpatialReport | null;
  /** O último relatório sem os móveis que já saíram: o que a lista e o painel mostram (NFR-015). */
  readonly report: SpatialReport | null;
  readonly runs: number;
  readonly retry: () => void;
  readonly label: LabelOf;
  /** O título da lista, para onde o resumo leva o foco. */
  readonly listTitleId: string;
  /** A distância que a pessoa pediu em frente às portas, desta casa e só desta tela (FR-069). */
  /** O móvel que está sendo arrastado: os resultados dele ficam em espera (FR-122). */
  readonly movingId: string | null;
  readonly requestedMm: number | null;
  readonly setRequestedMm: (requestedMm: number | null) => void;
}

/** Onde o resultado foi aberto: um só fica aberto, na lista ou no painel do elemento. */
export type Place = "list" | "panel";

interface Opened {
  readonly place: Place;
  readonly key: string;
  readonly openedCount: number;
}

const CheckContext = createContext<Check | null>(null);
/** À parte, para abrir um resultado não redesenhar o resumo. */
const OpenedContext = createContext<{
  readonly opened: Opened | null;
  readonly toggle: (place: Place, key: string) => void;
} | null>(null);

export function useCheck(): Check {
  const check = use(CheckContext);
  if (!check) throw new Error("fora de SpatialCheckProvider");
  return check;
}

/** O resultado aberto em um lugar, e como abrir e fechar. */
export function useOpened(place: Place) {
  const context = use(OpenedContext);
  if (!context) throw new Error("fora de SpatialCheckProvider");
  const { opened, toggle } = context;
  return {
    openKey: opened?.place === place ? opened.key : null,
    onToggle: useCallback(
      (key: string) => {
        toggle(place, key);
      },
      [toggle, place],
    ),
  };
}

/**
 * A conferência do espaço da casa aberta (SPEC-006, US-008 e US-009), partilhada pelo resumo e pela lista. O estado fica
 * aqui, e não na página do editor: o fim de uma análise redesenha só quem o lê, e não a cena, o painel do elemento e a
 * lista de elementos, que chegam prontos em `children` (SC-013).
 */
export function SpatialCheckProvider({
  isEditing,
  movingId,
  names,
  children,
}: {
  /** Um objeto está sendo arrastado. */
  isEditing: boolean;
  /** Qual móvel, para o traço não ficar na posição antiga (FR-122). */
  movingId: string | null;
  names: ElementNames;
  children: ReactNode;
}) {
  const house = useEditorStore((state) => state.house);
  const openedCount = useEditorStore((state) => state.openedCount);
  const checked = useSpatialCheck(house, openedCount, isEditing);
  const { runs, retry } = checked;
  // Guardada com a casa: ao abrir outra, deixa de valer. Ao recarregar, some com a tela (EC-88).
  const [requested, setRequested] = useState<{
    openedCount: number;
    mm: number | null;
  } | null>(null);
  const requestedMm =
    requested?.openedCount === openedCount ? requested.mm : null;
  const setRequestedMm = useCallback(
    (mm: number | null) => {
      setRequested({ openedCount, mm });
    },
    [openedCount],
  );
  const { situation, lastReport } = useWithDoorFindings(
    checked,
    house,
    requestedMm,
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
  const report = useMemo(() => {
    if (!lastReport) return null;
    const ids = new Set(house.objects.map(({ id }) => id));
    return {
      ...lastReport,
      findings: lastReport.findings.filter(({ elements }) =>
        elements.every(({ entity, id }) => entity !== "object" || ids.has(id)),
      ),
    };
  }, [lastReport, house.objects]);
  const value = useMemo(
    () => ({
      situation,
      lastReport,
      report,
      runs,
      retry,
      label,
      listTitleId,
      requestedMm,
      setRequestedMm,
      movingId,
    }),
    [
      situation,
      lastReport,
      report,
      runs,
      retry,
      label,
      listTitleId,
      requestedMm,
      setRequestedMm,
      movingId,
    ],
  );

  const [opened, setOpened] = useState<Opened | null>(null);
  const toggle = useCallback(
    (place: Place, key: string) => {
      setOpened((now) =>
        now?.place === place && now.key === key
          ? null
          : { place, key, openedCount },
      );
    },
    [openedCount],
  );
  const finding =
    opened?.openedCount === openedCount
      ? report?.findings.find(({ key }) => key === opened.key)
      : undefined;
  // Um resultado que sai do relatório é fechado, e não reabre se voltar (EC-43).
  if (opened && !finding) setOpened(null);
  const openedValue = useMemo(() => ({ opened, toggle }), [opened, toggle]);
  const elements = finding?.elements;
  const highlighted = useMemo(
    () => (elements ? { elements, movingId } : null),
    [elements, movingId],
  );
  return (
    <CheckContext value={value}>
      <OpenedContext value={openedValue}>
        <HighlightedContext value={highlighted}>{children}</HighlightedContext>
      </OpenedContext>
      <SpatialAnnouncer
        situation={situation}
        openedCount={openedCount}
        objectCount={house.objects.length}
        nameOf={label}
      />
    </CheckContext>
  );
}

/** Junta os K-07 ao relatório, sem refazer a análise (FR-069, R-14). */
function useWithDoorFindings(
  { situation, lastReport }: ReturnType<typeof useSpatialCheck>,
  { project, analysis, objects }: House,
  requestedMm: number | null,
) {
  const distances = useDistancesModule(requestedMm !== null);
  const findings = useMemo(() => {
    if (!distances || requestedMm === null) return null;
    try {
      return distances.doorFindings(
        { project, analysis, objects },
        requestedMm,
      );
    } catch {
      return null;
    }
  }, [distances, project, analysis, objects, requestedMm]);
  // A mesma referência enquanto nada muda: o anúncio depende dela.
  const merged = useMemo(
    () =>
      lastReport && distances && findings
        ? distances.withDoorFindings(lastReport, findings)
        : lastReport,
    [lastReport, distances, findings],
  );
  return {
    lastReport: merged,
    // O relatório de uma situação é sempre o último desta casa.
    situation:
      "report" in situation && merged
        ? { ...situation, report: merged }
        : situation,
  };
}

export function SpatialCheckSummary({ className }: { className?: string }) {
  const {
    situation,
    lastReport,
    runs,
    retry,
    label,
    listTitleId,
    requestedMm,
    setRequestedMm,
  } = useCheck();
  const openedCount = useEditorStore((state) => state.openedCount);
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
    >
      <RequestedDistanceField
        key={openedCount}
        requestedMm={requestedMm}
        onChange={setRequestedMm}
      />
    </SpatialSummary>
  );
}
