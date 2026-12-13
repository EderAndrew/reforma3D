import { Reforma3DLogo } from "@/components/brand/reforma3d-logo";
import { DiagnosticPanel } from "@/features/diagnostic/diagnostic-panel";
import { DiagnosticStoreProvider } from "@/features/diagnostic/diagnostic-store-provider";
import { DiagnosticSceneSlot } from "@/features/diagnostic/scene/diagnostic-scene-slot";

/**
 * Página de diagnóstico (contracts/ui-diagnostic-page.md). Desktop-first: cena e painel lado a
 * lado em telas largas, empilhados em telas estreitas (NFR-007). Continua Server Component: só a
 * cena, o painel e o Provider da store de diagnóstico são componentes de cliente.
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

        <DiagnosticStoreProvider>
          <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <section
              aria-labelledby="scene-title"
              aria-describedby="scene-description"
              className="group/scene flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-card"
            >
              <h2 id="scene-title" className="sr-only">
                Cena 3D
              </h2>
              <DiagnosticSceneSlot />
              <p
                id="scene-description"
                className="border-t border-border px-5 py-3 text-sm text-muted-foreground"
              >
                {/* Some, inclusive da descrição acessível, quando a alternativa visual substitui a cena. */}
                <span className="group-has-[[role=alert]]/scene:hidden">
                  Um objeto de cantos arredondados sobre um piso. Arraste para
                  girar a câmera e use a roda do mouse ou o gesto de pinça para
                  aproximar.
                </span>{" "}
                Cor e visibilidade ficam no painel Controles de diagnóstico.
              </p>
            </section>

            <section
              aria-labelledby="controls-title"
              className="rounded-xl border border-border bg-card p-6 shadow-card"
            >
              <h2 id="controls-title" className="text-base font-semibold">
                Controles de diagnóstico
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Cor do objeto, visibilidade e restauração da configuração
                inicial.
              </p>
              <DiagnosticPanel />
            </section>
          </div>
        </DiagnosticStoreProvider>
      </main>
    </>
  );
}
