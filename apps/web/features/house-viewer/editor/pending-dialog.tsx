"use client";

import { useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";

import { isNameTarget, type Choice, type PendingValue } from "./pending-value";

/** O valor como foi digitado, com a unidade quando é uma medida ou um giro. */
const shownValue = ({ text, target }: PendingValue) => {
  if (isNameTarget(target)) return text;
  return target.type === "object-rotation" ? `${text}°` : `${text} m`;
};

/**
 * O aviso de valor digitado e não aplicado (SPEC-004, FR-059, contracts/ui-editor.md § Valor pendente, data-model.md § Ciclo de uma alteração). Aplicar, descartar
 * ou continuar editando, e fechar sem escolher é continuar editando: o que nunca acontece é perder o valor sem a pessoa
 * saber. `<dialog>` nativo: ele dá o foco contido, o `Esc` e a volta do foco.
 */
export function PendingDialog({
  values,
  onChoose,
}: {
  values: readonly PendingValue[];
  onChoose: (choice: Choice) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const safe = useRef<HTMLButtonElement>(null);
  const only = values.length === 1 ? values[0] : undefined;

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    // `autoFocus` do React age antes de abrir, e o navegador focaria "Descartar": um `Enter` apagaria o valor.
    safe.current?.focus();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="pending-title"
      onClose={(event) => {
        // `Esc` e a volta do navegador fecham sem valor: continuar editando é o que não perde nada.
        const chosen = event.currentTarget.returnValue;
        event.currentTarget.returnValue = "";
        onChoose(
          chosen === "apply" || chosen === "discard" ? chosen : "keep-editing",
        );
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-border bg-card p-6 text-card-foreground shadow-card backdrop:bg-foreground/40 backdrop:overflow-hidden backdrop:overscroll-contain [&:modal]:overscroll-contain"
    >
      <h1 id="pending-title" className="text-lg font-semibold text-balance">
        {values.length === 1 ? "Aplicar a mudança?" : "Aplicar as mudanças?"}
      </h1>
      {only ? (
        <p className="mt-3 text-sm text-pretty wrap-anywhere">
          Você digitou{" "}
          <span className="font-medium tabular-nums">{shownValue(only)}</span>{" "}
          em <span className="font-medium">{only.label}</span>, {only.where}, e
          ainda não aplicou.
        </p>
      ) : (
        <>
          <p className="mt-3 text-sm text-pretty">
            Você tem {String(values.length)} mudanças digitadas e não aplicadas:
          </p>
          <ul className="mt-2 flex flex-col gap-2 text-sm">
            {values.map((value) => (
              <li key={value.key} className="wrap-anywhere">
                <span className="font-medium">{value.label}</span>,{" "}
                {value.where}:{" "}
                <span className="font-medium tabular-nums">
                  {shownValue(value)}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="mt-3 text-sm text-pretty text-muted-foreground">
        Aplicar muda a casa com estes valores. Descartar apaga o que foi
        digitado.
      </p>
      <form method="dialog" className="mt-5 flex flex-wrap justify-end gap-2">
        <Button type="submit" value="apply" variant="outline">
          Aplicar
        </Button>
        <Button type="submit" value="discard" variant="outline">
          Descartar
        </Button>
        <Button type="submit" value="keep-editing" ref={safe}>
          Continuar editando
        </Button>
      </form>
    </dialog>
  );
}
