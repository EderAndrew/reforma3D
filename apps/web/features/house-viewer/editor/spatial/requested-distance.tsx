"use client";

import { parseMeters } from "@repo/editor/length-input";
import {
  MAX_REQUESTED_MM,
  MIN_REQUESTED_MM,
} from "@repo/spatial-validation/limits";
import { CircleAlert } from "lucide-react";
import { useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";

import { formatMeters } from "../../format";
import { NOT_A_NUMBER } from "../rejection-texts";

export const REQUESTED_LABEL =
  "Espaço livre que você quer em frente a portas e passagens (m)";

/** São limites do campo, e não uma recomendação (FR-068). */
export const OUT_OF_RANGE = `O campo aceita valores de ${formatMeters(MIN_REQUESTED_MM)} a ${formatMeters(MAX_REQUESTED_MM)} m.`;

export interface Requested {
  /** `null` é o campo vazio: sem aviso. */
  readonly requestedMm: number | null;
  readonly error: string | null;
}

/** O valor que passa a valer com o texto digitado. Uma entrada recusada mantém o anterior (FR-068, EC-83). */
export function requestedFrom(
  text: string,
  previousMm: number | null,
): Requested {
  if (text.trim() === "") return { requestedMm: null, error: null };
  const parsed = parseMeters(text);
  if (!parsed.ok) return { requestedMm: previousMm, error: NOT_A_NUMBER };
  const { valueMm } = parsed;
  return valueMm < MIN_REQUESTED_MM || valueMm > MAX_REQUESTED_MM
    ? { requestedMm: previousMm, error: OUT_OF_RANGE }
    : { requestedMm: valueMm, error: null };
}

/**
 * O campo da distância pedida (SPEC-006, R-14). O valor é só desta tela: não entra na casa, no histórico nem na
 * gravação (FR-069). Como os campos de medida, aplica com `Enter` ou "Aplicar", e `Esc` descarta o que foi digitado.
 */
export function RequestedDistanceField({
  requestedMm,
  onChange,
}: {
  requestedMm: number | null;
  onChange: (requestedMm: number | null) => void;
}) {
  const id = useId();
  const applied = requestedMm === null ? "" : formatMeters(requestedMm);
  /** O que foi digitado e ainda não vale. */
  const [typed, setTyped] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const text = typed ?? applied;
  const messageId = `${id}-message`;
  return (
    <form
      className="mt-3 border-t border-border pt-3"
      onSubmit={(event) => {
        event.preventDefault();
        // "Aplicar" sai da tela quando o valor passa a valer, e numa recusa é no campo que se corrige.
        input.current?.focus();
        const next = requestedFrom(text, requestedMm);
        setError(next.error);
        if (next.error === null) {
          setTyped(null);
          onChange(next.requestedMm);
        }
      }}
    >
      <label
        htmlFor={id}
        className="block text-sm text-pretty text-muted-foreground"
      >
        {REQUESTED_LABEL}
      </label>
      <div className="mt-1 flex items-center gap-2">
        <input
          ref={input}
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={text}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? messageId : undefined}
          onChange={(event) => {
            setTyped(event.target.value);
            setError(null);
          }}
          onKeyDown={(event) => {
            if (event.key !== "Escape" || typed === null) return;
            event.preventDefault();
            event.stopPropagation();
            setTyped(null);
            setError(null);
          }}
          className="min-h-10 w-28 min-w-0 rounded-md border border-input bg-card px-3 font-medium tabular-nums transition-colors hover:border-primary-text aria-[invalid=true]:border-destructive"
        />
        {typed !== null && typed !== applied && (
          <Button type="submit" size="sm">
            Aplicar
          </Button>
        )}
      </div>
      {error && (
        <p
          id={messageId}
          role="alert"
          className="mt-1 flex items-start gap-1.5 text-sm text-destructive"
        >
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}
    </form>
  );
}
