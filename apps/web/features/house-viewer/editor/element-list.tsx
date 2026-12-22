"use client";

import { useId, useState } from "react";

import { cn } from "@/lib/utils";

import { DELETE_CONTEXT } from "./furniture/delete-key";
import type { Selection } from "./editor-store";
import type { ListSection } from "./element-list-items";
import { sameSelection } from "./selection";

/**
 * "Elementos da casa": o jeito de escolher qualquer elemento sem o ponteiro (SPEC-004, FR-020, FR-021, FR-023). Só
 * botões, na ordem da lista, e por isso o teclado basta. Escolher não move o foco. Pode ser recolhida.
 */
export function ElementList({
  sections,
  selection,
  onSelect,
}: {
  sections: readonly ListSection[];
  selection: Selection | null;
  onSelect: (selection: Selection) => void;
}) {
  const id = useId();
  const [isOpen, setIsOpen] = useState(true);
  return (
    <section
      aria-labelledby={`${id}-title`}
      {...{ [DELETE_CONTEXT]: "" }}
      className="rounded-xl border border-border bg-card p-6 shadow-card"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id={`${id}-title`} className="text-base font-semibold">
          Elementos da casa
        </h2>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={`${id}-body`}
          onClick={() => {
            setIsOpen(!isOpen);
          }}
          className="rounded-md px-2 py-1 text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {isOpen ? "Recolher" : "Mostrar"}
        </button>
      </div>
      <div
        id={`${id}-body`}
        hidden={!isOpen}
        // O Firefox põe na ordem de tabulação toda área com rolagem, e esta seria uma parada sem nome antes dos itens.
        // Os botões já a rolam quando recebem o foco.
        tabIndex={-1}
        className="relative mt-4 max-h-96 overflow-y-auto"
      >
        {sections.map((section, index) => (
          <div key={section.id} className="mb-4 last:mb-0">
            {section.group !== undefined &&
              sections[index - 1]?.group !== section.group && (
                <h3 className="mb-2 border-t border-border pt-3 text-sm font-semibold">
                  {section.group}
                </h3>
              )}
            {section.group === undefined ? (
              <h3 className="mb-1 text-sm font-semibold text-muted-foreground">
                {section.title}
              </h3>
            ) : (
              <h4 className="mb-1 text-sm font-semibold text-muted-foreground">
                {section.title}
              </h4>
            )}
            <ul className="flex flex-col gap-1">
              {section.items.map((item) => {
                const isSelected = sameSelection(item.selection, selection);
                return (
                  <li
                    key={
                      item.selection.kind === "object"
                        ? `object:${item.selection.objectId}`
                        : item.text
                    }
                  >
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => {
                        onSelect(item.selection);
                      }}
                      className={cn(
                        "w-full rounded-md border border-transparent px-3 py-2 text-left text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                        isSelected
                          ? "border-primary bg-primary/10 font-semibold"
                          : "hover:bg-muted",
                      )}
                    >
                      {item.text}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
