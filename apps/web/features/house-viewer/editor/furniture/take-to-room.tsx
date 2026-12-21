"use client";

import { useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";

import { useEditorStore, useEditorStoreApi } from "../editor-store-provider";
import type { ElementNames } from "../element-names";

import { roomOptionsOf } from "./insertion-room";
import { takeObjectToRoom } from "./move-object";
import type { FurnitureObject } from "@repo/furniture/object";

/**
 * "Levar para o ambiente…" (SPEC-005, FR-088, P-27): abre a lista dos ambientes com medidas, e escolher um move o
 * objeto para o ponto de referência dele e fecha a lista. Só a posição no chão muda, em um passo, sem buscar lugar livre.
 */
export function TakeToRoom({
  object,
  names,
  announce,
}: {
  object: FurnitureObject;
  names: ElementNames;
  announce: (message: string) => void;
}) {
  const id = useId();
  const store = useEditorStoreApi();
  const house = useEditorStore((state) => state.house);
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const options = roomOptionsOf(house, names.room);

  async function choose(roomId: string, name: string) {
    const result = await takeObjectToRoom(store, object.id, roomId, name);
    if (result.ok) {
      setMessage(null);
      if (result.announcement !== "") announce(result.announcement);
    } else {
      setMessage(result.message);
      announce(result.message);
    }
    setIsOpen(false);
    trigger.current?.focus();
  }

  return (
    <div
      className="mt-5 border-t border-border pt-4"
      onKeyDown={(event) => {
        // Esc fecha só a lista, com o foco no botão que a abre: não limpa a seleção.
        if (event.key !== "Escape" || !isOpen) return;
        event.preventDefault();
        event.stopPropagation();
        setIsOpen(false);
        trigger.current?.focus();
      }}
    >
      <Button
        ref={trigger}
        type="button"
        variant="outline"
        aria-expanded={isOpen}
        aria-controls={`${id}-rooms`}
        onClick={(event) => {
          // O Safari não dá o foco ao botão clicado: sem ele, o `Esc` iria para o atalho geral e limparia a seleção.
          event.currentTarget.focus();
          setIsOpen((open) => !open);
        }}
      >
        Levar para o ambiente…
      </Button>
      {isOpen && (
        <div
          id={`${id}-rooms`}
          role="group"
          aria-label="Ambientes"
          className="mt-3 flex flex-wrap gap-2"
        >
          {options.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Esta casa ainda não tem ambientes com medidas para receber
              objetos.
            </p>
          ) : (
            options.map(({ roomId, name }) => (
              <Button
                key={roomId}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  void choose(roomId, name);
                }}
              >
                {name}
              </Button>
            ))
          )}
        </div>
      )}
      {message && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {message}
        </p>
      )}
    </div>
  );
}
