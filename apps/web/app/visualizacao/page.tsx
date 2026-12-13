import type { Metadata } from "next";

import { Reforma3DLogo } from "@/components/brand/reforma3d-logo";
import { HouseViewer } from "@/features/house-viewer/house-viewer";

export const metadata: Metadata = {
  title: "Visualização da casa · Reforma3D",
  description: "Visualização 3D de uma casa a partir das medidas do projeto.",
};

/**
 * Página de visualização (SPEC-003, contracts/ui-visualization.md). Nesta etapa, só a região da cena, com a
 * casa de referência. Painel, informações e avisos chegam nas etapas 003.7 e 003.8.
 */
export default function VisualizationPage() {
  return (
    <>
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-6xl items-center px-6">
          <Reforma3DLogo />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">
        <h1 className="text-3xl font-semibold tracking-[-0.04em] text-balance sm:text-4xl">
          Visualização da casa
        </h1>

        <section
          aria-labelledby="house-title"
          aria-describedby="house-description"
          className="group/scene mt-8 flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-card"
        >
          <h2 id="house-title" className="sr-only">
            Casa em 3D
          </h2>
          <HouseViewer />
          <p
            id="house-description"
            className="border-t border-border px-5 py-3 text-sm text-muted-foreground group-has-[[role=alert]]/scene:hidden"
          >
            Casa de exemplo com cinco ambientes, vista de cima e de lado, com
            paredes, pisos, portas e janelas.
          </p>
        </section>
      </main>
    </>
  );
}
