"use client";

import { parseColor, type Color } from "@repo/editor/appearance";
import { Check, CircleAlert } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { SWATCHES } from "../scene/palette";

import { applyEdit } from "./apply-edit";
import { describeColor, type ColorSection } from "./color-sections";
import { useEditorStoreApi } from "./editor-store-provider";
import { elementNamesOf } from "./element-names";
import {
  COLOR_TEXT,
  editRejectionMessage,
  withNothingChanged,
} from "./rejection-texts";

const SAME_COLOR = "Nada mudou: a cor já é esta.";

/**
 * Um seletor de cor (SPEC-004, FR-091, FR-093, FR-098, EC-39 a EC-41, contracts/ui-editor.md § Cores): doze amostras com
 * nome, a cor própria, o código em texto e "Restaurar a cor padrão". Cada escolha é uma só alteração. No arraste do
 * campo de cor própria, a cena mostra a prévia e o histórico só recebe a cor em que o arraste termina (EC-41). A amostra
 * em uso tem uma marca além da cor, e a cor atual é sempre dita em texto, com nome ou código.
 */
export function ColorPicker({
  section,
  announce,
}: {
  section: ColorSection;
  announce: (message: string) => void;
}) {
  const id = useId();
  const store = useEditorStoreApi();
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  /** A cor do campo nativo durante o arraste: sem ela, o React a devolveria à cor anterior a cada movimento. */
  const [draft, setDraft] = useState<Color | null>(null);
  const custom = useRef<HTMLInputElement>(null);
  const sectionRef = useRef(section);
  useEffect(() => {
    sectionRef.current = section;
  });
  const { current } = section;
  const inUse = current.kind === "color" ? current.color : null;
  const isDefault = current.kind === "default";

  async function apply(color: Color | null) {
    if (isBusy) return;
    setIsBusy(true);
    setMessage(null);
    try {
      const result = await applyEdit(
        store,
        section.edit(color),
        section.label(color),
      );
      // Com ou sem mudança, a prévia termina aqui.
      setDraft(null);
      store.getState().setPaintPreview(null);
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
          : color === null
            ? "Cor padrão restaurada."
            : "Cor aplicada.",
      );
    } finally {
      setIsBusy(false);
    }
  }
  const applyRef = useRef(apply);
  useEffect(() => {
    applyRef.current = apply;
  });

  // O fim do arraste do campo nativo é o evento `change`, que o React não distingue do `input` (EC-41).
  useEffect(() => {
    const field = custom.current;
    if (!field) return;
    const onEnd = () => {
      const color = parseColor(field.value);
      if (color) void applyRef.current(color);
    };
    field.addEventListener("change", onEnd);
    return () => {
      field.removeEventListener("change", onEnd);
    };
  }, []);

  // Sair do seletor, ou trocar o elemento, nunca deixa uma prévia na cena.
  useEffect(
    () => () => {
      store.getState().setPaintPreview(null);
    },
    [store],
  );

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
        {section.legend}
      </h4>
      <p className="mt-1 text-sm text-muted-foreground" data-testid="color-now">
        <span className="sr-only">Cor atual: </span>
        {describeColor(current)}
      </p>
      <ul className="mt-3 grid grid-cols-6 gap-2">
        {SWATCHES.map(({ name, color }) => {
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
                  "relative flex size-10 items-center justify-center rounded-md border border-input transition-colors hover:border-primary-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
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
                    className="absolute size-5 text-foreground"
                    strokeWidth={3}
                  />
                )}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <div>
          <label
            htmlFor={`${id}-custom`}
            className="block text-sm text-muted-foreground"
          >
            Cor própria
          </label>
          <input
            ref={custom}
            id={`${id}-custom`}
            type="color"
            value={draft ?? inUse ?? section.fallback}
            disabled={isBusy}
            onChange={(event) => {
              const color = parseColor(event.target.value);
              if (!color) return;
              setDraft(color);
              store
                .getState()
                .setPaintPreview(sectionRef.current.preview(color));
            }}
            className="mt-1 h-10 w-14 cursor-pointer rounded-md border border-input bg-card p-1"
          />
        </div>
        <div className="min-w-0 flex-1">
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
              inputMode="text"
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
        </div>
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
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="mt-3"
        disabled={isBusy || isDefault}
        onClick={() => {
          void apply(null);
        }}
      >
        Restaurar a cor padrão
      </Button>
    </div>
  );
}
