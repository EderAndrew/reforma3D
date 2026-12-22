"use client";

import { CircleAlert } from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { formatMeters } from "../format";
import { REVIEW_HELP_TEXT } from "../review-texts";

import { applyField, confirmMeasure } from "./apply-field";
import { useEditorStore, useEditorStoreApi } from "./editor-store-provider";
import type { Property } from "./element-properties";
import { isPendingText, type PendingValue } from "./pending-value";
import { rememberFocus } from "./return-focus";

/**
 * Um campo de medida de entrada (SPEC-004, FR-042, FR-045, FR-046, FR-055, FR-071, contracts/ui-editor.md § Campos).
 * Rótulo, metros, ajuda com a ponta fixa, origem e situação. `Enter` ou "Aplicar" aplicam, `Esc` descarta o que foi
 * digitado, e "Marcar como revisada" só muda a situação. O valor digitado fica na store, um por campo, e digitar não
 * valida nem desenha nada (SC-022).
 */
export function MeasureField({
  property,
  where,
  rank,
  announce,
  children,
}: {
  property: Property & { editor: NonNullable<Property["editor"]> };
  /** O elemento a que o campo pertence, para o aviso de valor não aplicado. */
  where: string;
  /** A posição do campo na tela, para aplicar na ordem dela. */
  rank: number;
  announce: (message: string) => void;
  /** O que fica logo abaixo do campo, como a altura em todas as paredes. */
  children?: ReactNode;
}) {
  const { label, state, isUnreviewed, editor } = property;
  const id = useId();
  const store = useEditorStoreApi();
  const pending = useEditorStore((current) => current.pending[editor.key]);
  const [isBusy, setIsBusy] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const [hasFocus, setHasFocus] = useState(false);

  const current = formatMeters(editor.valueMm);
  const text = pending?.text ?? current;
  const message = pending?.message ?? confirmError;
  const hasPending = pending !== undefined && isPendingText(text, current);

  // A ponta que fica parada e o sentido de crescimento aparecem na cena enquanto o campo está em uso (FR-063).
  const { target } = editor;
  const isGuided =
    target.type === "opening-size" &&
    (target.field === "width" || target.field === "height");
  const openingId = target.type === "opening-size" ? target.openingId : null;
  const guidedField = target.type === "opening-size" ? target.field : null;
  const showsGuide = isGuided && (hasFocus || hasPending);
  useEffect(() => {
    if (!showsGuide || openingId === null) return;
    if (guidedField !== "width" && guidedField !== "height") return;
    store.getState().setGuide({ openingId, field: guidedField });
    return () => {
      store.getState().setGuide(null);
    };
  }, [showsGuide, openingId, guidedField, store]);

  const draft = (typed: string): PendingValue => ({
    key: editor.key,
    target: editor.target,
    rank,
    text: typed,
    label,
    where,
    historyLabel: editor.historyLabel,
  });

  const change = (typed: string) => {
    setConfirmError(null);
    if (isPendingText(typed, current))
      store.getState().setPending(draft(typed));
    else store.getState().dropPending([editor.key]);
  };

  async function apply() {
    if (isBusy || !(hasPending || editor.reapplies)) return;
    const returnFocus = rememberFocus();
    setIsBusy(true);
    try {
      await applyField(store, draft(text), announce);
    } finally {
      setIsBusy(false);
      // O botão some com o valor aplicado, e o foco não pode sumir com ele.
      returnFocus(input.current);
    }
  }

  async function review() {
    if (isBusy || !editor.confirm) return;
    setIsBusy(true);
    try {
      setConfirmError(
        await confirmMeasure(
          store,
          editor.confirm,
          editor.historyLabel,
          announce,
        ),
      );
    } finally {
      setIsBusy(false);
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
      store.getState().dropPending([editor.key]);
    }
  };

  const helpId = `${id}-help`;
  const stateId = `${id}-state`;
  const reviewHelpId = `${id}-review`;
  const messageId = `${id}-message`;

  return (
    <div>
      <label
        htmlFor={id}
        className="block text-sm text-pretty text-muted-foreground"
      >
        {label}
      </label>
      <div className="mt-1 flex items-center gap-2">
        <input
          ref={input}
          id={id}
          data-field={editor.key}
          // O rótulo visível é o começo do nome: o resto diz que é uma medida de entrada, e não um resultado.
          aria-label={`${label}, medida de entrada, em metros`}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          value={text}
          aria-invalid={message ? true : undefined}
          aria-describedby={[helpId, stateId, message ? messageId : null]
            .filter(Boolean)
            .join(" ")}
          onChange={(event) => {
            change(event.target.value);
          }}
          onKeyDown={onKeyDown}
          onFocus={() => {
            setHasFocus(true);
          }}
          onBlur={() => {
            setHasFocus(false);
          }}
          className="min-h-10 w-28 rounded-md border border-input bg-card px-3 font-medium tabular-nums transition-colors hover:border-primary-text aria-[invalid=true]:border-destructive"
        />
        <span aria-hidden="true" className="text-sm text-muted-foreground">
          m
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
      <p id={helpId} className="mt-1 text-sm text-pretty text-muted-foreground">
        {editor.help}
      </p>
      <p
        id={stateId}
        className={cn(
          "mt-1 text-sm",
          isUnreviewed ? "text-warning" : "text-muted-foreground",
        )}
      >
        {state}
      </p>
      {!hasPending && editor.confirm && (
        <div className="mt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isBusy}
            aria-describedby={reviewHelpId}
            onClick={() => {
              void review();
            }}
          >
            Marcar como revisada
          </Button>
          <p
            id={reviewHelpId}
            className="mt-1 text-sm text-pretty text-muted-foreground"
          >
            {REVIEW_HELP_TEXT}
          </p>
        </div>
      )}
      {children}
    </div>
  );
}
