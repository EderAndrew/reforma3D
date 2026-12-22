"use client";

import { CircleAlert, RotateCcw, RotateCw } from "lucide-react";
import { useId, useRef, useState, type KeyboardEvent } from "react";

import { Button } from "@/components/ui/button";

import { applyField } from "../apply-field";
import { useEditorStore, useEditorStoreApi } from "../editor-store-provider";
import { isPendingText, keyOf, type PendingValue } from "../pending-value";

import { rotatedLabel } from "./object-labels";
import { turnObject } from "./rotate-object";
import {
  parseRotation,
  TURN_TEXTS,
  understoodText,
  type RotateTurn,
} from "./rotate-texts";
import type { FurnitureObject } from "@repo/furniture/object";
import { rememberFocus } from "../return-focus";

const TURNS: readonly RotateTurn[] = ["left", "right"];

/** A posição do campo na tela: depois das três medidas e da altura do chão. */
const RANK = 4;

/**
 * O grupo "Girar" (SPEC-005, US-005, FR-090 a FR-092, P-07): dois botões de 90° e o campo "Giro em graus", inteiro. O
 * campo segue as regras dos campos de medida: `Enter` ou "Aplicar" aplicam, `Esc` descarta, e o valor digitado e não
 * aplicado fica na store, que pergunta antes de o perder (EC-18). O valor entendido (370 vira 10) é dito em texto.
 */
export function RotateControls({
  object,
  announce,
}: {
  object: FurnitureObject;
  announce: (message: string) => void;
}) {
  const id = useId();
  const store = useEditorStoreApi();
  const target = { type: "object-rotation", objectId: object.id } as const;
  const key = keyOf(target);
  const pending = useEditorStore((state) => state.pending[key]);
  const input = useRef<HTMLInputElement>(null);
  const [turnError, setTurnError] = useState<string | null>(null);
  const [understood, setUnderstood] = useState<{
    deg: number;
    text: string | null;
  } | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const current = String(object.rotationDeg);
  const text = pending?.text ?? current;
  const hasPending = pending !== undefined;
  const message = pending?.message ?? turnError;
  // Só vale enquanto o giro é o que foi entendido: girar de novo ou desfazer o tira da tela.
  const understoodNow =
    !hasPending && understood?.deg === object.rotationDeg
      ? understood.text
      : null;

  const draft = (typed: string): PendingValue => ({
    key,
    target,
    rank: RANK,
    text: typed,
    label: "Giro",
    where: object.name,
    historyLabel: rotatedLabel(object.name),
  });

  const change = (typed: string) => {
    setTurnError(null);
    setUnderstood(null);
    if (isPendingText(typed, current))
      store.getState().setPending(draft(typed));
    else store.getState().dropPending([key]);
  };

  async function turn(direction: RotateTurn) {
    if (isBusy) return;
    setIsBusy(true);
    try {
      const result = await turnObject(store, object, direction);
      setTurnError(result.ok ? null : result.message);
      announce(result.ok ? result.announcement : result.message);
    } finally {
      setIsBusy(false);
    }
  }

  async function apply() {
    if (isBusy || !hasPending) return;
    const returnFocus = rememberFocus();
    setIsBusy(true);
    setTurnError(null);
    try {
      const parsed = parseRotation(text);
      if ((await applyField(store, draft(text), announce)) && parsed.ok)
        setUnderstood({
          deg: parsed.deg,
          text: understoodText(parsed.typedDeg, parsed.deg),
        });
    } finally {
      setIsBusy(false);
      // O botão some com o valor aplicado, e o foco não pode sumir com ele.
      returnFocus(input.current);
    }
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      void apply();
    } else if (event.key === "Escape" && hasPending) {
      // Dentro do campo, `Esc` é do texto: descarta só o que foi digitado.
      event.preventDefault();
      event.stopPropagation();
      store.getState().dropPending([key]);
    }
  };

  const helpId = `${id}-help`;
  const messageId = `${id}-message`;

  return (
    <div className="mt-5 border-t border-border pt-4">
      <h4 id={`${id}-title`} className="text-sm font-semibold">
        Girar
      </h4>
      <p className="mt-2 text-sm tabular-nums">
        Giro atual: {object.rotationDeg}°
      </p>
      <div
        role="group"
        aria-labelledby={`${id}-title`}
        className="mt-3 flex flex-wrap gap-2"
      >
        {TURNS.map((direction) => (
          <Button
            key={direction}
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              void turn(direction);
            }}
          >
            {direction === "left" ? (
              <RotateCcw aria-hidden="true" />
            ) : (
              <RotateCw aria-hidden="true" />
            )}
            {TURN_TEXTS[direction]}
          </Button>
        ))}
      </div>
      <label
        htmlFor={id}
        className="mt-3 block text-sm text-pretty text-muted-foreground"
      >
        Giro em graus
      </label>
      <div className="mt-1 flex items-center gap-2">
        <input
          ref={input}
          id={id}
          data-field={key}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          value={text}
          aria-invalid={message ? true : undefined}
          aria-describedby={[helpId, message ? messageId : null]
            .filter(Boolean)
            .join(" ")}
          onChange={(event) => {
            change(event.target.value);
          }}
          onKeyDown={onKeyDown}
          className="min-h-10 w-28 rounded-md border border-input bg-card px-3 font-medium tabular-nums transition-colors hover:border-primary-text aria-[invalid=true]:border-destructive"
        />
        <span aria-hidden="true" className="text-sm text-muted-foreground">
          °
        </span>
        {hasPending && (
          <Button
            type="button"
            size="sm"
            disabled={isBusy}
            onClick={() => {
              void apply();
            }}
          >
            Aplicar
          </Button>
        )}
      </div>
      <p id={helpId} className="mt-1 text-sm text-pretty text-muted-foreground">
        Graus inteiros, de 0 a 359, no sentido anti-horário visto de cima.
        Outros valores voltam para essa faixa.
      </p>
      {understoodNow && (
        <p className="mt-1 text-sm font-medium">Entendido: {understoodNow}.</p>
      )}
      {message && (
        <p
          id={messageId}
          role="alert"
          className="mt-1 flex items-start gap-1.5 text-sm text-destructive"
        >
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {message}
        </p>
      )}
    </div>
  );
}
