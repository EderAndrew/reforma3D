"use client";

import type {
  distancesAround,
  DistancesAround,
} from "@repo/spatial-validation/distances";
import { ChevronRight } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { useEditorStore } from "../editor-store-provider";
import type { ElementNames } from "../element-names";

import { distanceText, SPACE_SIDES, SPACE_TEXTS } from "./element-texts";
import { useCheck } from "./spatial-check";

/** `undefined` enquanto o pacote não chegou, e `null` quando o móvel não tem distâncias. */
function useDistances(objectId: string): DistancesAround | null | undefined {
  const [load, setLoad] = useState<{ of: typeof distancesAround } | null>(null);
  const project = useEditorStore((state) => state.house.project);
  const analysis = useEditorStore((state) => state.house.analysis);
  const objects = useEditorStore((state) => state.house.objects);
  useEffect(() => {
    let isCurrent = true;
    import("@repo/spatial-validation/distances").then(
      (loaded) => {
        if (isCurrent) setLoad({ of: loaded.distancesAround });
      },
      // Sem o pacote, o resumo já diz que a conferência está indisponível.
      () => undefined,
    );
    return () => {
      isCurrent = false;
    };
  }, []);
  return useMemo(() => {
    if (!load) return undefined;
    try {
      return load.of({ project, analysis, objects }, objectId);
    } catch {
      return undefined;
    }
  }, [load, project, analysis, objects, objectId]);
}

/**
 * Quanto sobra em volta do móvel (SPEC-006, US-006, FR-080 a FR-085). Só é calculado com a seção aberta (R-09). Não
 * diz se a distância basta para alguma coisa.
 */
export function SpaceAround({
  objectId,
  names,
  isIncomplete,
}: {
  objectId: string;
  names: ElementNames;
  isIncomplete: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <details
      className="group mt-3 border-t border-border pt-2"
      onToggle={(event) => {
        setIsOpen(event.currentTarget.open);
      }}
    >
      <summary className="flex min-h-8 cursor-pointer list-none items-center gap-2 rounded-md font-medium text-primary-text hover:underline [&::-webkit-details-marker]:hidden">
        <ChevronRight
          aria-hidden="true"
          className="size-4 shrink-0 transition-transform group-open:rotate-90"
        />
        {SPACE_TEXTS.title}
      </summary>
      {isOpen && (
        <Sides objectId={objectId} names={names} isIncomplete={isIncomplete} />
      )}
    </details>
  );
}

function Sides({
  objectId,
  names,
  isIncomplete,
}: {
  objectId: string;
  names: ElementNames;
  isIncomplete: boolean;
}) {
  const distances = useDistances(objectId);
  const { label } = useCheck();
  if (distances === undefined) return null;
  if (distances === null) return <p className="mt-2">{SPACE_TEXTS.outside}</p>;
  return (
    <div className="mt-2 flex flex-col gap-2">
      <p className="text-muted-foreground">{SPACE_TEXTS.hint}</p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        {SPACE_SIDES.map(([side, name]) => (
          <div key={side} className="contents">
            <dt className="font-medium">{name}</dt>
            <dd className="min-w-0 wrap-anywhere">
              {distanceText(distances[side], label, names.wall)}
            </dd>
          </div>
        ))}
      </dl>
      {isIncomplete && (
        <p className="text-muted-foreground">{SPACE_TEXTS.incomplete}</p>
      )}
    </div>
  );
}
