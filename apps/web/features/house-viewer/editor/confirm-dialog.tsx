"use client";

import { useEffect, useRef, type ReactNode } from "react";

import { Button } from "@/components/ui/button";

export interface ConfirmAction {
  readonly value: string;
  readonly label: string;
  readonly variant?: "default" | "outline" | "destructive";
}

/**
 * Confirmação de uma ação que apaga ou troca (SPEC-004, contracts/ui-editor.md § Trocar de casa). `<dialog>` nativo, como
 * o aviso de valor pendente. O foco inicial é sempre o botão seguro, nunca o que apaga ou troca, e `Esc` cancela:
 * `onChoose(null)`.
 */
export function ConfirmDialog({
  title,
  children,
  actions,
  safeValue,
  onChoose,
}: {
  title: string;
  children?: ReactNode;
  actions: readonly ConfirmAction[];
  /** O valor do botão que recebe o foco. */
  safeValue: string;
  onChoose: (value: string | null) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const safe = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    safe.current?.focus();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="confirm-title"
      onClose={(event) => {
        const chosen = event.currentTarget.returnValue;
        event.currentTarget.returnValue = "";
        onChoose(chosen === "" ? null : chosen);
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-border bg-card p-6 text-card-foreground shadow-card backdrop:bg-foreground/40 backdrop:overflow-hidden backdrop:overscroll-contain [&:modal]:overscroll-contain"
    >
      <h1 id="confirm-title" className="text-lg font-semibold text-balance">
        {title}
      </h1>
      {children && (
        <div className="mt-3 flex flex-col gap-2 text-sm text-pretty text-muted-foreground">
          {children}
        </div>
      )}
      <form method="dialog" className="mt-5 flex flex-wrap justify-end gap-2">
        {actions.map(({ value, label, variant = "outline" }) => (
          <Button
            key={value}
            type="submit"
            value={value}
            variant={variant}
            ref={value === safeValue ? safe : undefined}
          >
            {label}
          </Button>
        ))}
      </form>
    </dialog>
  );
}
