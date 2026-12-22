"use client";

import { CircleAlert } from "lucide-react";
import { useId, useRef, useState, type KeyboardEvent } from "react";

import { Button } from "@/components/ui/button";

import { applyField } from "./apply-field";
import { useEditorStore, useEditorStoreApi } from "./editor-store-provider";
import type { NameEditor } from "./element-properties";
import { isPendingText, type PendingValue } from "./pending-value";
import { rememberFocus } from "./return-focus";

/**
 * O nome de um ambiente ou do projeto (SPEC-004, FR-100, FR-109, EC-12). Como um campo de medida: o texto digitado fica
 * na store, `Enter` ou "Aplicar" aplicam, `Esc` descarta, e uma recusa fica ligada ao campo com o texto mantido. O nome
 * é sempre exibido como texto (SEC-006): nada aqui vira marcação.
 */
export function NameField({
  editor,
  label,
  where,
  rank,
  announce,
  className,
}: {
  editor: NameEditor;
  label: string;
  /** O elemento a que o nome pertence, para o aviso de valor não aplicado. */
  where: string;
  /** A posição do campo na tela, para aplicar na ordem dela. */
  rank: number;
  announce: (message: string) => void;
  className?: string;
}) {
  const id = useId();
  const store = useEditorStoreApi();
  const pending = useEditorStore((current) => current.pending[editor.key]);
  const [isBusy, setIsBusy] = useState(false);
  /** O texto com espaços a mais ou a menos nas pontas: não é uma mudança a aplicar, mas o campo precisa mostrá-lo. */
  const [spaced, setSpaced] = useState<{ of: string; text: string } | null>(
    null,
  );
  const input = useRef<HTMLInputElement>(null);

  const kept = spaced?.of === editor.value ? spaced.text : null;
  const text = pending?.text ?? kept ?? editor.value;
  const message = pending?.message;
  const hasPending = pending !== undefined && isPendingText(text, editor.value);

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
    if (isPendingText(typed, editor.value)) {
      setSpaced(null);
      store.getState().setPending(draft(typed));
    } else {
      // Acrescentar um espaço ao nome de agora não muda nada, mas o espaço digitado não pode sumir do campo.
      setSpaced(
        typed === editor.value ? null : { of: editor.value, text: typed },
      );
      store.getState().dropPending([editor.key]);
    }
  };

  async function apply() {
    if (isBusy || !hasPending) return;
    const returnFocus = rememberFocus();
    setIsBusy(true);
    try {
      await applyField(store, draft(text), announce);
    } finally {
      setIsBusy(false);
      returnFocus(input.current);
    }
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      // Um nome pode ser escrito com um método de entrada: ali, `Enter` só fecha a composição.
      if (!event.nativeEvent.isComposing) void apply();
    } else if (event.key === "Escape" && hasPending) {
      event.preventDefault();
      event.stopPropagation();
      store.getState().dropPending([editor.key]);
    }
  };

  const messageId = `${id}-message`;
  return (
    <div className={className}>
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
          type="text"
          autoComplete="off"
          spellCheck={false}
          value={text}
          aria-invalid={message ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          onChange={(event) => {
            change(event.target.value);
          }}
          onKeyDown={onKeyDown}
          className="min-h-10 w-full min-w-0 max-w-sm rounded-md border border-input bg-card px-3 font-medium transition-colors hover:border-primary-text aria-[invalid=true]:border-destructive"
        />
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
    </div>
  );
}
