"use client";

import type {
  ElementRef,
  SpatialReport,
} from "@repo/spatial-validation/analyze";
import type {
  ObjectRelations,
  relationsOf,
} from "@repo/spatial-validation/relations";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import type { Selection } from "../editor-store";
import { useEditorStore } from "../editor-store-provider";
import type { ElementNames } from "../element-names";

import { DoorSpace } from "./door-space";
import {
  DOOR_LEAF_TEXT,
  PANEL_TEXTS,
  partsClearText,
  roomsText,
  touchingText,
} from "./element-texts";
import { STEP } from "./finding-filters";
import { Paged } from "./finding-list";
import { SpaceAround } from "./space-around";
import { useCheck, useOpened } from "./spatial-check";

type ElementSelection = Exclude<Selection, { kind: "room" }>;

const refOf = (selection: ElementSelection): ElementRef => {
  switch (selection.kind) {
    case "object":
      return { entity: "object", id: selection.objectId };
    case "opening":
      return { entity: "opening", id: selection.openingId };
    default:
      return { entity: "wall", id: selection.wallId };
  }
};

/** O pacote é carregado à parte, como a análise, para a abertura não esperar por ele (FR-125). */
function useRelations(element: ElementRef): ObjectRelations | null {
  const [load, setLoad] = useState<{ of: typeof relationsOf } | null>(null);
  const project = useEditorStore((state) => state.house.project);
  const analysis = useEditorStore((state) => state.house.analysis);
  const objects = useEditorStore((state) => state.house.objects);
  const isObject = element.entity === "object";
  useEffect(() => {
    if (!isObject) return;
    let isCurrent = true;
    import("@repo/spatial-validation/relations").then(
      (loaded) => {
        if (isCurrent) setLoad({ of: loaded.relationsOf });
      },
      // Sem o pacote, o resumo já diz que a conferência está indisponível.
      () => undefined,
    );
    return () => {
      isCurrent = false;
    };
  }, [isObject]);
  const { entity, id } = element;
  return useMemo(() => {
    if (!load) return null;
    try {
      return load.of({ project, analysis, objects }, { entity, id });
    } catch {
      return null;
    }
  }, [load, project, analysis, objects, entity, id]);
}

/**
 * O que a conferência diz do elemento escolhido (SPEC-006, FR-032, FR-041, FR-064, FR-073, FR-083, FR-134): os
 * resultados que o envolvem, de 50 em 50, e, num móvel, os ambientes, os encostados e os volumes que só se cruzam.
 */
export function ElementFindings({
  selection,
  names,
  onSelectObject,
}: {
  selection: ElementSelection;
  names: ElementNames;
  onSelectObject: (objectId: string) => void;
}) {
  const { report, label } = useCheck();
  const element = refOf(selection);
  const relations = useRelations(element);
  const openingType = useEditorStore((state) =>
    element.entity === "opening"
      ? state.house.project.openings.find(({ id }) => id === element.id)?.type
      : undefined,
  );
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="mt-4 text-sm">
      {report && (
        <Own
          titleId={titleId}
          report={report}
          element={element}
          names={names}
          onSelectObject={onSelectObject}
        />
      )}
      {relations && (
        <div className="mt-2 flex flex-col gap-1">
          <p className="wrap-anywhere">
            {roomsText(relations.roomIds.map(names.room))}
          </p>
          {relations.touching.length > 0 && (
            <p className="wrap-anywhere">
              {touchingText(relations.touching, label, names.wall)}
            </p>
          )}
          {relations.partsClear.map(({ id }) => (
            <p key={id} className="wrap-anywhere text-muted-foreground">
              {partsClearText(label(id))}
            </p>
          ))}
        </div>
      )}
      {element.entity === "object" && (
        <SpaceAround
          objectId={element.id}
          names={names}
          isIncomplete={report?.status === "incomplete"}
        />
      )}
      {(openingType === "door" || openingType === "passage") && (
        <>
          <DoorSpace
            openingId={element.id}
            names={names}
            isIncomplete={report?.status === "incomplete"}
          />
          <p className="mt-2 text-muted-foreground">{DOOR_LEAF_TEXT}</p>
        </>
      )}
    </section>
  );
}

function Own({
  titleId,
  report,
  element,
  names,
  onSelectObject,
}: {
  titleId: string;
  report: SpatialReport;
  element: ElementRef;
  names: ElementNames;
  onSelectObject: (objectId: string) => void;
}) {
  const { openKey, onToggle } = useOpened("panel");
  const [count, setCount] = useState(STEP);
  const title = useRef<HTMLHeadingElement>(null);
  const hasLostFocus = useRef(false);
  useLayoutEffect(() => {
    if (!hasLostFocus.current) return;
    hasLostFocus.current = false;
    title.current?.focus();
  });
  const own = report.findings.filter(({ elements }) =>
    elements.some(
      ({ entity, id }) => entity === element.entity && id === element.id,
    ),
  );
  return (
    <>
      <h4
        ref={title}
        id={titleId}
        tabIndex={-1}
        className="font-semibold outline-offset-4"
      >
        {PANEL_TEXTS.title}
      </h4>
      {own.length === 0 && (
        <p className="mt-1 text-muted-foreground">
          {report.status === "incomplete"
            ? PANEL_TEXTS.incomplete
            : PANEL_TEXTS.empty}
        </p>
      )}
      <Paged
        count={count}
        onCount={setCount}
        findings={own}
        isIncomplete={report.status === "incomplete"}
        shared={{
          names,
          openKey,
          onToggle,
          onSelectObject,
          hasLostFocus,
          // Abaixo do título desta seção, que fica sob o nome do elemento.
          CategoryHeading: "h5",
        }}
      />
    </>
  );
}
