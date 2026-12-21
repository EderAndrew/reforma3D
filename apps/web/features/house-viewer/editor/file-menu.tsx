"use client";

import { ChevronDown } from "lucide-react";
import { useRef } from "react";

import { Button } from "@/components/ui/button";

import {
  EXPORT_NOTE,
  FILE_MENU_NOTE,
  OPEN_FILE_NOTE,
} from "./storage/save-texts";

/**
 * O menu "Arquivo" (SPEC-004, contracts/ui-editor.md § Regiões). Um `<details>`: abre e fecha com o teclado e o leitor de
 * tela, sem código. `Esc` e sair do menu com o foco o fecham. Ações que apagam ou trocam nunca recebem o foco inicial:
 * o foco fica no botão "Arquivo". Em tela estreita o painel entra no fluxo, abaixo do botão, e a página não rola para o
 * lado. Em tela larga ele flutua, alinhado à direita do botão.
 *
 * "Abrir projeto salvo em arquivo" é distinta da gravação neste navegador (FR-146): lê um arquivo exportado por este
 * editor, só no navegador, e não confere o tipo do arquivo. O campo de arquivo fica fora do `<details>`, para o seletor
 * abrir mesmo com o menu fechado.
 */
export function FileMenu({
  onExport,
  onOpenFile,
  onRestore,
  onErase,
}: {
  onExport: () => void;
  onOpenFile: (file: File) => void;
  onRestore: () => void;
  onErase: () => void;
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const close = () => {
    if (menu.current) menu.current.open = false;
  };
  /**
   * Fechar o menu esconde o botão que tinha o foco, e o foco cairia no começo da página: a janela aberta por uma ação
   * não teria para onde devolvê-lo. O foco passa antes para "Arquivo", como no `Esc` (WCAG 2.4.3).
   */
  const closeKeepingFocus = () => {
    menu.current?.querySelector("summary")?.focus();
    close();
  };
  return (
    <>
      <details
        ref={menu}
        className="group/menu relative min-w-0 open:w-full sm:open:w-auto"
        onKeyDown={(event) => {
          if (event.key !== "Escape" || !menu.current?.open) return;
          // Esc fecha só o menu: o atalho geral, que limpa a seleção, desiste quando vê `defaultPrevented`.
          event.preventDefault();
          event.stopPropagation();
          closeKeepingFocus();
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
          className="mt-2 w-full max-w-80 rounded-xl border border-border bg-card p-4 text-card-foreground shadow-card sm:absolute sm:top-full sm:right-0 sm:z-10 sm:w-80"
        >
          <p className="text-sm text-pretty text-muted-foreground">
            {FILE_MENU_NOTE}
          </p>
          <ul className="mt-3 flex flex-col gap-3">
            <li>
              <Button
                type="button"
                variant="ghost"
                className="w-full justify-start"
                onClick={() => {
                  closeKeepingFocus();
                  onExport();
                }}
              >
                Exportar para arquivo
              </Button>
              <p className="px-3 text-sm text-pretty text-muted-foreground">
                {EXPORT_NOTE}
              </p>
            </li>
            <li>
              <Button
                type="button"
                variant="ghost"
                className="w-full justify-start"
                onClick={() => {
                  // O seletor só abre dentro do gesto da pessoa: o clique vem antes de qualquer outra coisa.
                  picker.current?.click();
                  closeKeepingFocus();
                }}
              >
                Abrir projeto salvo em arquivo
              </Button>
              <p className="px-3 text-sm text-pretty text-muted-foreground">
                {OPEN_FILE_NOTE}
              </p>
            </li>
            <li>
              <Button
                type="button"
                variant="ghost"
                className="w-full justify-start"
                onClick={() => {
                  closeKeepingFocus();
                  onRestore();
                }}
              >
                Voltar ao exemplo original
              </Button>
            </li>
            <li>
              <Button
                type="button"
                variant="ghost"
                className="w-full justify-start"
                onClick={() => {
                  closeKeepingFocus();
                  onErase();
                }}
              >
                Apagar dados salvos
              </Button>
            </li>
          </ul>
        </div>
      </details>
      <input
        ref={picker}
        type="file"
        hidden
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          // Limpar permite escolher o mesmo arquivo de novo depois de uma recusa.
          event.currentTarget.value = "";
          if (file) onOpenFile(file);
        }}
      />
    </>
  );
}
