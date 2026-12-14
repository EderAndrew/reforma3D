import type { Metadata } from "next";

import { Reforma3DLogo } from "@/components/brand/reforma3d-logo";
import { VerificationViewer } from "@/features/house-viewer/verification/verification-viewer";

export const metadata: Metadata = {
  title: "Verificação da casa · Reforma3D",
  description: "Casas de teste para verificar a visualização 3D.",
  robots: { index: false, follow: false },
};

/**
 * TEMPORÁRIA: a região "Verificação", que saiu de `/visualizacao` (SPEC-004, FR-012, FR-013, FR-154). Escolhe uma das
 * casas de teste e a entrega a `HouseViewer` por propriedade. Fora da indexação. Continua Server Component: só a
 * visualização é de cliente.
 */
export default function VerificationPage() {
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

        <VerificationViewer />
      </main>
    </>
  );
}
