"use client";

import { Eye, EyeOff, RotateCcw } from "lucide-react";
import { useId } from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";

import { DIAGNOSTIC_CONFIG } from "./diagnostic-config";
import { useDiagnosticStore } from "./diagnostic-store-provider";

const { palette } = DIAGNOSTIC_CONFIG;

/**
 * Controles convencionais da cena, fora do canvas (FR-062, FR-063, FR-065).
 * contracts/ui-diagnostic-page.md § Controles.
 */
export function DiagnosticPanel() {
  const id = useId();
  const color = useDiagnosticStore((state) => state.color);
  const visible = useDiagnosticStore((state) => state.visible);
  const interaction = useDiagnosticStore((state) => state.interaction);
  const setColor = useDiagnosticStore((state) => state.setColor);
  const setVisible = useDiagnosticStore((state) => state.setVisible);
  const reset = useDiagnosticStore((state) => state.reset);

  const current = palette.find((entry) => entry.hex === color);
  const colorsLabelId = `${id}-colors`;
  const visibilityId = `${id}-visible`;

  return (
    <div className="mt-6 flex flex-col gap-6">
      <div>
        <p id={colorsLabelId} className="text-sm font-semibold">
          Cor do objeto
        </p>
        <RadioGroup
          aria-labelledby={colorsLabelId}
          value={current?.id}
          onValueChange={(entryId) => {
            const entry = palette.find((item) => item.id === entryId);
            if (entry) setColor(entry.hex);
          }}
          className="mt-3 gap-1"
        >
          {palette.map((entry) => {
            const itemId = `${id}-color-${entry.id}`;
            return (
              <div key={entry.id} className="flex items-center gap-3">
                <RadioGroupItem value={entry.id} id={itemId} />
                <Label htmlFor={itemId} className="min-h-8 flex-1 font-normal">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 16 16"
                    className="size-4"
                  >
                    <circle
                      cx="8"
                      cy="8"
                      r="7.5"
                      fill={entry.hex}
                      stroke="var(--input)"
                    />
                  </svg>
                  {entry.label}
                </Label>
              </div>
            );
          })}
        </RadioGroup>
      </div>

      <div className="flex items-center justify-between gap-4 border-t border-border pt-5">
        <Label htmlFor={visibilityId} className="text-sm font-semibold">
          Mostrar objeto
        </Label>
        <Switch
          id={visibilityId}
          checked={visible}
          onCheckedChange={(checked) => setVisible(checked)}
        />
      </div>

      <Button variant="outline" onClick={reset} className="w-full">
        <RotateCcw aria-hidden="true" />
        Restaurar configuração inicial
      </Button>

      {/* Status sempre com ícone e texto, nunca só cor (docs/design/README.md, regra 4). */}
      <div
        role="status"
        aria-live="polite"
        className="flex gap-2 rounded-md bg-secondary px-3 py-2 text-sm text-foreground"
      >
        {visible ? (
          <Eye aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        ) : (
          <EyeOff aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        )}
        <p>
          Cor atual: {current?.label ?? "desconhecida"} ·{" "}
          {visible ? "Objeto visível" : "Objeto oculto"} ·{" "}
          {interaction === "idle" ? "Câmera parada" : "Câmera em movimento"}
        </p>
      </div>
    </div>
  );
}
