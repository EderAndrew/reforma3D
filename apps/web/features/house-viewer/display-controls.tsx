"use client";

import { useId, type Dispatch, type ReactNode } from "react";

import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

import type { ViewAction, ViewState } from "./view-state";

/**
 * O que aparece da casa: paredes da frente e sombras (FR-091, FR-123, contracts/ui-visualization.md § Controles). As
 * duas escolhas valem entre os modos, e a das paredes só tem efeito na visão 3D (FR-125).
 */
export function DisplayControls({
  view: { mode, hideWalls, shadows },
  disabled,
  onAction,
}: {
  view: ViewState;
  /** Sem cena, não há o que mostrar. */
  disabled: boolean;
  onAction: Dispatch<ViewAction>;
}) {
  const id = useId();
  const explanationId = `${id}-explanation`;
  const isOverview = mode === "overview";
  return (
    <div
      role="group"
      aria-labelledby={id}
      className="mt-5 border-t border-border pt-5"
    >
      <p id={id} className="text-sm font-semibold">
        Exibição
      </p>
      <div className="mt-2 flex flex-col gap-1">
        <Toggle
          label="Ocultar paredes da frente"
          checked={hideWalls}
          disabled={disabled || !isOverview}
          describedBy={explanationId}
          onChange={(isOn) => {
            onAction({ type: "hideWalls", isOn });
          }}
        >
          {/* Só muda com o interruptor, nunca com a câmera nem com o modo: é só isso que é anunciado (FR-123). */}
          <p role="status" className="text-sm">
            {hideWalls ? "Ocultação ligada" : "Ocultação desligada"}
          </p>
          <p
            id={explanationId}
            className="mt-0.5 text-sm text-pretty text-muted-foreground"
          >
            {isOverview
              ? "Quando ligada, as paredes entre você e a casa somem e voltam conforme a câmera gira."
              : "Só vale na visão 3D. Neste modo, todas as paredes aparecem."}
          </p>
        </Toggle>
        <Toggle
          label="Sombras"
          checked={shadows}
          disabled={disabled}
          onChange={(isOn) => {
            onAction({ type: "shadows", isOn });
          }}
        />
      </div>
    </div>
  );
}

function Toggle({
  label,
  checked,
  disabled,
  describedBy,
  onChange,
  children,
}: {
  label: string;
  checked: boolean;
  disabled: boolean;
  describedBy?: string;
  onChange: (isOn: boolean) => void;
  children?: ReactNode;
}) {
  const id = useId();
  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <Label
          htmlFor={id}
          className="min-h-8 min-w-0 flex-1 leading-snug font-normal"
        >
          {label}
        </Label>
        <Switch
          id={id}
          checked={checked}
          disabled={disabled}
          aria-describedby={describedBy}
          onCheckedChange={onChange}
        />
      </div>
      {children}
    </div>
  );
}
