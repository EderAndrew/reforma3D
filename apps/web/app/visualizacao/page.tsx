import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import type { Metadata } from "next";

import { Reforma3DLogo } from "@/components/brand/reforma3d-logo";
import { HouseViewer } from "@/features/house-viewer/house-viewer";

export const metadata: Metadata = {
  title: "Visualização da casa · Reforma3D",
  description: "Visualização 3D de uma casa a partir das medidas do projeto.",
};

/**
 * Página de visualização (SPEC-003, contracts/ui-visualization.md). Continua Server Component: só `HouseViewer`, que
 * recebe o projeto por propriedade, é de cliente (FR-165). Controles e avisos chegam nas etapas 003.7 e 003.8.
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

        {/* Casa fixa, temporária: a escolha de projeto chega na etapa 003.8. */}
        <HouseViewer project={referenceHouse.project} />
      </main>
    </>
  );
}
