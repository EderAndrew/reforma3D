"use client";

import { ChevronDown } from "lucide-react";
import { useRef } from "react";

import { Button } from "@/components/ui/button";

import { FILE_MENU_NOTE } from "./storage/save-texts";

/**
 * O menu "Arquivo" (SPEC-004, contracts/ui-editor.md § Regiões). Um `<details>`: abre e fecha com o teclado e o leitor de
 * tela, sem código. `Esc` e sair do menu com o foco o fecham. Ações que apagam ou trocam nunca recebem o foco inicial:
 * o foco fica no botão "Arquivo". Em tela estreita o painel entra no fluxo, abaixo do botão, e a página não rola para o
 * lado. Em tela larga ele flutua, alinhado à direita do botão.
 */
export function FileMenu({ onErase }: { onErase: () => void }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const close = () => {
    if (menu.current) menu.current.open = false;
  };
  return (
    <details
      ref={menu}
      className="group/menu relative min-w-0 open:w-full sm:open:w-auto"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !menu.current?.open) return;
        event.stopPropagation();
        close();
        menu.current.querySelector("summary")?.focus();
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) close();
      }}
    >
      <summary className="inline-flex h-9 cursor-pointer list-none items-center justify-center gap-2 rounded-md border border-input bg-background px-4 text-sm font-medium shadow-xs transition-colors select-none hover:bg-accent hover:text-accent-foreground active:bg-border [&::-webkit-details-marker]:hidden">
        Arquivo
        <ChevronDown aria-hidden="true" className="size-4" />
      </summary>
      {/* No Safari, clicar num botão não lhe dá o foco: o foco sairia do menu para lugar nenhum, o `onBlur` acima o
          fecharia e o clique se perderia. Apertar dentro do painel não move o foco; o teclado segue igual. */}
      <div
        onMouseDown={(event) => {
          event.preventDefault();
        }}
        className="mt-2 w-full max-w-80 rounded-xl sm:absolute sm:top-full sm:right-0 sm:z-10 sm:w-80 border border-border bg-card p-4 text-card-foreground shadow-card"
      >
        <p className="text-sm text-pretty text-muted-foreground">
          {FILE_MENU_NOTE}
        </p>
        <ul className="mt-3 flex flex-col gap-1">
          <li>
            <Button
              type="button"
              variant="ghost"
              className="w-full justify-start"
              onClick={() => {
                close();
                onErase();
              }}
            >
              Apagar dados salvos
            </Button>
          </li>
        </ul>
      </div>
    </details>
  );
}
