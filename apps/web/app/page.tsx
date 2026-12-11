import { Box } from "lucide-react";

import { Reforma3DLogo } from "@/components/brand/reforma3d-logo";

/**
 * Página de diagnóstico (contracts/ui-diagnostic-page.md). Desktop-first: cena e painel lado a
 * lado em telas largas, empilhados em telas estreitas (NFR-007). A cena 3D e os controles
 * interativos chegam em US3; aqui a região da cena é um placeholder estático de dimensões fixas.
 */
export default function DiagnosticPage() {
  return (
    <>
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-6xl items-center px-6">
          <Reforma3DLogo />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10 lg:py-14">
        <p className="text-[0.8125rem] font-bold tracking-[0.08em] text-primary-text uppercase">
          Fundação técnica
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-balance sm:text-4xl">
          Diagnóstico da fundação
        </h1>
        <p className="mt-3 max-w-2xl text-pretty text-muted-foreground">
          Esta página confirma que interface, cena 3D, estado e validação
          funcionam juntos antes do desenvolvimento do produto.
        </p>

        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <section
            aria-labelledby="scene-title"
            aria-describedby="scene-description"
            className="overflow-hidden rounded-xl border border-border bg-card shadow-card"
          >
            <h2 id="scene-title" className="sr-only">
              Cena 3D
            </h2>
            <div className="flex h-[26rem] flex-col items-center justify-center gap-3 bg-secondary px-6 text-center">
              <Box aria-hidden="true" className="size-10 text-primary-text" />
              <p id="scene-description" className="max-w-sm text-foreground">
                Aqui aparece um objeto 3D sobre um piso. Os controles para
                alterar a cor e a visibilidade ficam no painel Controles de
                diagnóstico.
              </p>
            </div>
          </section>

          <section
            aria-labelledby="controls-title"
            className="rounded-xl border border-border bg-card p-6 shadow-card"
          >
            <h2 id="controls-title" className="text-base font-semibold">
              Controles de diagnóstico
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Cor do objeto, visibilidade e restauração da configuração inicial.
            </p>
          </section>
        </div>
      </main>
    </>
  );
}
