"use client";

import { useEffect } from "react";

/** Os lugares onde Delete remove o objeto: a cena, a lista e o painel (marcados com este atributo). */
export const DELETE_CONTEXT = "data-deletes-object";

/** Onde está o foco, para a regra do P-18. */
export type FocusPlace =
  | "text-field"
  | "dialog"
  /** Dentro da cena, da lista ou do painel, ou em nada (o corpo da página). */
  | "allowed"
  | "elsewhere";

/** O que a tela sabe no momento da tecla. */
export interface DeleteContext {
  /** Há um objeto selecionado. */
  readonly hasSelectedObject: boolean;
  readonly isCatalogOpen: boolean;
  /** Um arraste de objeto em andamento (a tela de arraste chega com a US-005). */
  readonly isDragging: boolean;
  readonly focus: FocusPlace;
}

interface KeyLike {
  readonly key: string;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly altKey: boolean;
  readonly shiftKey: boolean;
  readonly defaultPrevented: boolean;
}

/** Classifica o alvo do evento. Precisa do DOM: a regra em si, `shouldRemove`, não precisa. */
export function focusPlaceOf(target: EventTarget | null): FocusPlace {
  if (!(target instanceof Element)) return "elsewhere";
  if (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
  )
    return "text-field";
  if (target.closest("dialog")) return "dialog";
  return target === document.body ||
    target.closest(`[${DELETE_CONTEXT}]`) !== null
    ? "allowed"
    : "elsewhere";
}

/**
 * Delete só remove com um objeto selecionado e o foco na cena, na lista ou no painel, fora de campos, e nunca com
 * diálogo, catálogo ou arraste (SPEC-005, FR-122, P-18, EC-54). Sem confirmação: desfazer devolve.
 */
export function shouldRemove(event: KeyLike, context: DeleteContext): boolean {
  if (event.key !== "Delete" || event.defaultPrevented) return false;
  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey)
    return false;
  return (
    context.hasSelectedObject &&
    !context.isCatalogOpen &&
    !context.isDragging &&
    context.focus === "allowed"
  );
}

export function useDeleteKey(
  context: Omit<DeleteContext, "focus">,
  onRemove: () => void,
) {
  const { hasSelectedObject, isCatalogOpen, isDragging } = context;
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        !shouldRemove(event, {
          hasSelectedObject,
          isCatalogOpen,
          isDragging,
          focus: focusPlaceOf(event.target),
        })
      )
        return;
      event.preventDefault();
      onRemove();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [hasSelectedObject, isCatalogOpen, isDragging, onRemove]);
}
