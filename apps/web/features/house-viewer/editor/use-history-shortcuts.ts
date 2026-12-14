"use client";

import { useEffect } from "react";

import type { Direction } from "./travel-history";

/** Dentro de um campo de texto, o atalho é do texto (EC-45). */
const isTextTarget = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

/** A direção que a tecla pede: `Ctrl`/`⌘`+`Z` desfaz, e com `Shift` refaz (contracts/ui-editor.md § Histórico). */
export function directionOf(event: {
  readonly key: string;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly altKey: boolean;
  readonly shiftKey: boolean;
}): Direction | null {
  if (event.key.toLowerCase() !== "z" || event.altKey) return null;
  if (event.ctrlKey === event.metaKey) return null;
  return event.shiftKey ? "redo" : "undo";
}

export function useHistoryShortcuts(onTravel: (direction: Direction) => void) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || isTextTarget(event.target)) return;
      // Na janela de escolha, as teclas são dela.
      if (event.target instanceof Element && event.target.closest("dialog"))
        return;
      const direction = directionOf(event);
      if (direction === null) return;
      event.preventDefault();
      onTravel(direction);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [onTravel]);
}
