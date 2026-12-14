"use client";

import { Redo2, Undo2 } from "lucide-react";

import { Button } from "@/components/ui/button";

import { useEditorStore } from "./editor-store-provider";
import { nextStepLabel, type Direction } from "./travel-history";

const NAMES = { undo: "Desfazer", redo: "Refazer" } as const;

/**
 * Desfazer e refazer (SPEC-004, FR-110, FR-117). O nome acessível diz o passo: "Desfazer: altura da parede …". Sem
 * passos, o botão fica desabilitado e continua na ordem do foco.
 */
export function HistoryControls({
  onTravel,
}: {
  onTravel: (direction: Direction) => void;
}) {
  return (
    <div role="group" aria-label="Histórico" className="flex gap-2">
      <HistoryButton direction="undo" onTravel={onTravel} />
      <HistoryButton direction="redo" onTravel={onTravel} />
    </div>
  );
}

function HistoryButton({
  direction,
  onTravel,
}: {
  direction: Direction;
  onTravel: (direction: Direction) => void;
}) {
  const label = useEditorStore((state) =>
    nextStepLabel(state.history, direction),
  );
  const Icon = direction === "undo" ? Undo2 : Redo2;
  const name =
    label === null ? NAMES[direction] : `${NAMES[direction]}: ${label}`;
  return (
    <Button
      type="button"
      variant="outline"
      aria-label={name}
      title={name}
      // `aria-disabled` mantém o foco no botão quando o último passo acaba (WCAG 2.4.3).
      aria-disabled={label === null}
      className="aria-disabled:pointer-events-none aria-disabled:opacity-50"
      onClick={() => {
        if (label !== null) onTravel(direction);
      }}
    >
      <Icon aria-hidden="true" />
      {NAMES[direction]}
    </Button>
  );
}
