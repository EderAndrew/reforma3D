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
    <>
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-screen-2xl items-center px-6">
          <Reforma3DLogo />
        </div>
      </header>

      <main className="mx-auto max-w-screen-2xl px-6 py-6">
        <OpenSavedHouse example={defaultProject.project} />
      </main>
    </>
  );
}
