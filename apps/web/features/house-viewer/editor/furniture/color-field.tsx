"use client";

import { parseColor } from "@repo/editor/appearance";
import { typeOf } from "@repo/furniture/catalog";
import type { FurnitureObject } from "@repo/furniture/object";
import { Check, CircleAlert } from "lucide-react";
import { useId, useState, type KeyboardEvent } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { applyEdit } from "../apply-edit";
import { useEditorStoreApi } from "../editor-store-provider";
import {
  COLOR_TEXT,
  editRejectionMessage,
  withNothingChanged,
} from "../rejection-texts";
import { elementNamesOf } from "../element-names";

import { paintedAnnouncement, paintedLabel } from "./object-labels";
import {
  needsLightMark,
  OBJECT_SWATCHES,
  swatchNameOf,
} from "./object-palette";

const DEFAULT_TEXT = "Cor padrão do tipo";
const SAME_COLOR = "Nada mudou: a cor já é esta.";

/**
 * A cor principal de um objeto (SPEC-005, US-008, FR-110, FR-111, SEC-005): a paleta com nomes, o código `#rrggbb` e
 * "Cor padrão do tipo". Cada escolha é um só passo do histórico. O texto digitado só chega ao objeto depois de
 * `parseColor`, e a cor atual é sempre dita em texto, nunca só pela amostra.
 */
export function ColorField({
  object,
  announce,
}: {
  object: FurnitureObject;
  announce: (message: string) => void;
}) {
  const id = useId();
  const store = useEditorStoreApi();
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const inUse = object.color ?? null;
  const shownColor = inUse ?? typeOf(object.type).defaultColor;

  async function apply(color: string | null) {
    if (isBusy) return;
    setIsBusy(true);
    setMessage(null);
    try {
      const result = await applyEdit(
        store,
        { type: "object-color", objectId: object.id, color },
        paintedLabel(object.name),
      );
      if (!result.ok) {
        const { house } = store.getState();
        setMessage(
          "rejection" in result
            ? editRejectionMessage(result.rejection, {
                project: house.project,
                names: elementNamesOf(house.project, house.analysis),
              })
            : withNothingChanged(COLOR_TEXT),
        );
        return;
      }
      setCode("");
      announce(
        result.unchanged
          ? SAME_COLOR
          : paintedAnnouncement(
              object.name,
              color === null ? DEFAULT_TEXT : swatchNameOf(color),
            ),
      );
    } finally {
      setIsBusy(false);
    }
  }

  const submitCode = () => {
    const color = parseColor(code);
    if (color === null) {
      setMessage(withNothingChanged(COLOR_TEXT));
      return;
    }
    void apply(color);
  };
  const onCodeKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      submitCode();
    }
  };

  const messageId = `${id}-message`;
  return (
    <div
      role="group"
      aria-labelledby={`${id}-legend`}
      className="mt-5 border-t border-border pt-4"
    >
      <h4 id={`${id}-legend`} className="text-sm font-semibold">
        Cor
      </h4>
      <p className="mt-1 text-sm text-muted-foreground" data-testid="color-now">
        <span className="sr-only">Cor atual: </span>
        {inUse === null
          ? `${DEFAULT_TEXT}, ${shownColor}`
          : `${swatchNameOf(inUse)}${swatchNameOf(inUse) === inUse ? "" : `, ${inUse}`}`}
      </p>
      <ul className="mt-3 grid grid-cols-6 gap-2">
        {OBJECT_SWATCHES.map(({ name, color }) => {
          const isOn = color === inUse;
          return (
            <li key={color}>
              <button
                type="button"
                title={`${name}, ${color}`}
                aria-label={`${name}, ${color}`}
                aria-pressed={isOn}
                disabled={isBusy}
                onClick={() => {
                  void apply(color);
                }}
                className={cn(
                  "relative flex size-10 items-center justify-center rounded-md border border-input transition-colors hover:border-primary-text",
                  isOn && "border-2 border-foreground",
                )}
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 16 16"
                  className="size-full forced-color-adjust-none"
                >
                  <rect width="16" height="16" rx="3" fill={color} />
                </svg>
                {isOn && (
                  <Check
                    aria-hidden="true"
                    className={cn(
                      "absolute size-5",
                      needsLightMark(color) ? "text-white" : "text-foreground",
                    )}
                    strokeWidth={3}
                  />
                )}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="mt-3">
        <label
          htmlFor={`${id}-code`}
          className="block text-sm text-muted-foreground"
        >
          Código da cor
        </label>
        <div className="mt-1 flex items-center gap-2">
          <input
            id={`${id}-code`}
            type="text"
            autoComplete="off"
            spellCheck={false}
            placeholder="Ex.: #c3d9e8"
            maxLength={40}
            value={code}
            aria-invalid={message ? true : undefined}
            aria-describedby={message ? messageId : undefined}
            onChange={(event) => {
              setCode(event.target.value);
              setMessage(null);
            }}
            onKeyDown={onCodeKeyDown}
            className="min-h-10 w-full min-w-0 max-w-40 rounded-md border border-input bg-card px-3 font-medium tabular-nums transition-colors hover:border-primary-text aria-[invalid=true]:border-destructive"
          />
          {code !== "" && (
            <Button
              type="button"
              size="sm"
              disabled={isBusy}
              onClick={submitCode}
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
            <CircleAlert
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0"
            />
            {message}
          </p>
        )}
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="mt-3"
        disabled={isBusy}
        onClick={() => {
          void apply(null);
        }}
      >
        {DEFAULT_TEXT}
        <span className="sr-only"> para {object.name}</span>
      </Button>
    </div>
  );
}
