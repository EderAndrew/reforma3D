"use client";

import { useId, useState, type KeyboardEvent } from "react";

import { Button } from "@/components/ui/button";

import { useEditorStoreApi } from "../editor-store-provider";

import { stepObject } from "./move-object";
import {
  DIRECTIONS,
  DIRECTION_TEXTS,
  directionsNote,
  moveOfKey,
  STEP_TEXTS,
  type MoveDirection,
  type MoveDistance,
} from "./move-texts";
import type { FurnitureObject } from "@repo/furniture/object";

const STEPS: readonly MoveDistance[] = [100, 10];

/** "Para a frente" com a inicial maiúscula, como o texto do botão. */
const buttonText = (direction: MoveDirection): string => {
  const text = DIRECTION_TEXTS[direction];
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
};

/**
 * O grupo "Mover" (SPEC-005, FR-080, A-07, P-09, P-28, R-11): quatro botões, na direção do próprio objeto, e a escolha de
 * passo, 10 cm ou 1 cm. Com o foco dentro do grupo, as setas fazem o mesmo, e Shift dá o passo fino. Fora dele, as setas
 * não movem objetos. Cada movimento aplicado é um passo do histórico, e uma recusa fica dita junto ao grupo.
 */
export function MoveControls({
  object,
  announce,
}: {
  object: FurnitureObject;
  announce: (message: string) => void;
}) {
  const id = useId();
  const store = useEditorStoreApi();
  const [step, setStep] = useState<MoveDistance>(100);
  const [message, setMessage] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  async function move(direction: MoveDirection, distanceMm: MoveDistance) {
    if (isBusy) return;
    setIsBusy(true);
    try {
      const result = await stepObject(store, object.id, direction, distanceMm);
      if (result.ok) {
        setMessage(null);
        if (result.announcement !== "") announce(result.announcement);
      } else {
        setMessage(result.message);
        announce(result.message);
      }
    } finally {
      setIsBusy(false);
    }
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const request = moveOfKey(event, step);
    if (!request) return;
    event.preventDefault();
    event.stopPropagation();
    void move(request.direction, request.distanceMm);
  };

  return (
    <div className="mt-5 border-t border-border pt-4">
      <h4 id={`${id}-title`} className="text-sm font-semibold">
        Mover
      </h4>
      <div
        role="group"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-note`}
        onKeyDown={onKeyDown}
        className="mt-3 flex flex-col gap-3"
      >
        <div className="flex flex-wrap gap-2" role="group" aria-label="Passo">
          {STEPS.map((distance) => (
            <Button
              key={distance}
              type="button"
              size="sm"
              variant={step === distance ? "default" : "outline"}
              aria-pressed={step === distance}
              onClick={() => {
                setStep(distance);
              }}
            >
              {STEP_TEXTS[distance]}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {DIRECTIONS.map((direction) => (
            <Button
              key={direction}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                void move(direction, step);
              }}
            >
              {buttonText(direction)}
            </Button>
          ))}
        </div>
      </div>
      {message && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {message}
        </p>
      )}
      <p
        id={`${id}-note`}
        className="mt-2 text-sm text-pretty text-muted-foreground"
      >
        {directionsNote(object)} Com o foco aqui, as setas movem o objeto, e
        Shift dá o passo de 1 cm.
      </p>
    </div>
  );
}
