"use client";

import { Eye } from "lucide-react";
import { useId, type Dispatch } from "react";

import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/utils";

import type { ReadyHouse } from "./scene/house-context";
import type { ViewAction, ViewMode, Viewpoints, ViewState } from "./view-state";

const MODES: readonly { readonly value: ViewMode; readonly label: string }[] = [
  { value: "overview", label: "Visão 3D" },
  { value: "top", label: "Vista superior" },
  { value: "interior", label: "Visão interna" },
];

const TOO_NARROW = "Ambiente estreito demais para a visão interna.";
const NO_ROOMS = "Esta casa não tem ambientes para ver por dentro.";
const ALL_TOO_NARROW =
  "Os ambientes desta casa são estreitos demais para a visão interna.";

/**
 * Modo e ambiente (FR-110, FR-118, FR-119, contracts/ui-visualization.md § Controles). Um ambiente sem ponto de
 * observação continua na lista, desabilitado e com a explicação, sem tom de erro.
 */
export function ModeControls({
  rooms,
  viewpoints,
  view,
  disabled,
  onAction,
}: {
  rooms: ReadyHouse["project"]["rooms"];
  viewpoints: Viewpoints;
  view: ViewState;
  /** Sem cena, não há o que escolher. */
  disabled: boolean;
  onAction: Dispatch<ViewAction>;
}) {
  const modeLabel = MODES.find(({ value }) => value === view.mode)?.label;
  const room = rooms.find(({ id }) => id === view.roomId);

  return (
    <div className="mt-4 flex flex-col gap-5">
      <Choice
        label="Modo"
        value={view.mode}
        disabled={disabled}
        options={MODES.map((mode) => ({
          ...mode,
          unavailable:
            mode.value === "interior" && view.roomId === null
              ? rooms.length === 0
                ? NO_ROOMS
                : ALL_TOO_NARROW
              : null,
        }))}
        onChange={(mode) => {
          onAction({ type: "mode", mode });
        }}
      />

      {view.mode === "interior" && (
        <div className="border-t border-border pt-5">
          <Choice
            label="Ambiente"
            value={view.roomId ?? ""}
            disabled={disabled}
            options={rooms.map(({ id, name }) => ({
              value: id,
              label: name,
              unavailable: viewpoints.get(id)?.available ? null : TOO_NARROW,
            }))}
            onChange={(roomId) => {
              onAction({ type: "room", roomId });
            }}
            // A lista pode ter 50 ambientes. `relative` contém os campos ocultos dos rádios.
            className="relative max-h-72 overflow-y-auto"
          />
        </div>
      )}

      {/* Existe desde o início: só a mudança é anunciada. */}
      <div
        role="status"
        className="flex gap-2 rounded-md bg-secondary px-3 py-2 text-sm"
      >
        <Eye aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        <p className="min-w-0 wrap-anywhere">
          Modo atual: {modeLabel}
          {view.mode === "interior" && room && ` · ${room.name}`}
        </p>
      </div>
    </div>
  );
}

interface Option<Value extends string> {
  readonly value: Value;
  readonly label: string;
  /** Por que não pode ser escolhida, ou `null`. */
  readonly unavailable: string | null;
}

function Choice<Value extends string>({
  label,
  value,
  options,
  disabled,
  onChange,
  className,
}: {
  label: string;
  value: Value;
  options: readonly Option<Value>[];
  disabled: boolean;
  onChange: (value: Value) => void;
  className?: string;
}) {
  const id = useId();
  return (
    <div>
      <p id={id} className="text-sm font-semibold">
        {label}
      </p>
      <RadioGroup
        aria-labelledby={id}
        value={value}
        disabled={disabled}
        onValueChange={(chosen) => {
          const option = options.find((item) => item.value === chosen);
          if (option) onChange(option.value);
        }}
        className={cn("mt-2 gap-1", className)}
      >
        {options.map((option, index) => {
          const itemId = `${id}-${String(index)}`;
          const reasonId = `${itemId}-reason`;
          return (
            <div key={option.value}>
              <div className="flex items-center gap-3">
                <RadioGroupItem
                  id={itemId}
                  value={option.value}
                  disabled={disabled || option.unavailable !== null}
                  aria-describedby={option.unavailable ? reasonId : undefined}
                />
                <Label
                  htmlFor={itemId}
                  className="min-h-8 min-w-0 flex-1 leading-snug font-normal wrap-anywhere"
                >
                  {option.label}
                </Label>
              </div>
              {option.unavailable && (
                <p
                  id={reasonId}
                  className="pb-1 pl-7 text-sm text-pretty text-muted-foreground"
                >
                  {option.unavailable}
                </p>
              )}
            </div>
          );
        })}
      </RadioGroup>
    </div>
  );
}
