import type { Metadata } from "next";

import { Reforma3DLogo } from "@/components/brand/reforma3d-logo";
import { OpenSavedHouse } from "@/features/house-viewer/editor/open-saved-house";
import { defaultProject } from "@/features/house-viewer/verification/default-project";

export const metadata: Metadata = {
  title: "Casa de exemplo · Reforma3D",
  description:
    "Casa de exemplo para ver em 3D, escolher paredes, aberturas e ambientes e testar mudanças.",
};

/**
 * Página do editor (SPEC-004, contracts/ui-editor.md). Continua Server Component: só o editor é de cliente. A casa de
 * exemplo é fixa até haver projetos de verdade, e a casa gravada no navegador a substitui ao abrir.
 */
export default function VisualizationPage() {
  return (
    // No layout de três colunas, a página tem a altura da janela, e só os painéis rolam (docs/design, captura 18.14.13).
    <div className="flex min-h-dvh flex-col wide:h-dvh">
      <header className="shrink-0 border-b border-border bg-card">
        <div className="flex h-14 items-center px-4 sm:px-6">
          <Reforma3DLogo />
        </div>
      </header>

      <main className="flex min-h-0 flex-1 flex-col">
        <OpenSavedHouse example={defaultProject.project} />
      </main>
    </div>
  );
}
