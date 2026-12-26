"use client";

import type { Finding } from "@repo/spatial-validation/analyze";

import { Button } from "@/components/ui/button";

import type { Selection } from "../editor-store";
import { useEditorStore } from "../editor-store-provider";
import type { ElementNames } from "../element-names";
import { selectionOf } from "../selection";

import { detailOf, selectTextsOf } from "./finding-texts";
import { useCheck } from "./spatial-check";

/**
 * O detalhe do resultado aberto (SPEC-006, FR-132). Abrir não muda a seleção nem a câmera: só os botões selecionam, pela
 * seleção que já existe (FR-133).
 */
export function FindingDetail({
  id,
  finding,
  names,
  onSelect,
}: {
  id: string;
  finding: Finding;
  names: ElementNames;
  onSelect: (selection: Selection) => void;
}) {
  const { label } = useCheck();
  const objects = useEditorStore((state) => state.house.objects);
  const project = useEditorStore((state) => state.house.project);
  const { room, measure, certainty, limits } = detailOf(finding, {
    objects,
    label,
    roomName: names.room,
    wallName: names.wall,
    project,
  });
  return (
    <div id={id} className="flex flex-col gap-2 pb-3 pl-6 text-sm">
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1">
        <dt className="text-muted-foreground">Ambiente</dt>
        <dd className="wrap-anywhere">{room}</dd>
        <dt className="text-muted-foreground">Certeza</dt>
        <dd>{certainty}</dd>
      </dl>
      {measure && <p>{measure}</p>}
      {limits.map((limit) => (
        <p
          key={limit}
          className="text-pretty wrap-anywhere text-muted-foreground"
        >
          {limit}
        </p>
      ))}
      {selectTextsOf(finding, label, names.wall, names.opening).map(
        ({ element, text }) => (
          <Button
            key={`${element.entity}:${element.id}`}
            type="button"
            variant="outline"
            className="h-auto justify-start py-2 text-left wrap-anywhere whitespace-normal"
            onClick={() => {
              onSelect(selectionOf(element));
            }}
          >
            {text}
          </Button>
        ),
      )}
    </div>
  );
}
