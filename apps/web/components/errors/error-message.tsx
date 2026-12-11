"use client";

import { TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";

/**
 * Conteúdo comum de `error.tsx` e `global-error.tsx`. Nunca mostra `error.message`, `digest`
 * nem stack (SEC-012, FR-022).
 */
export function ErrorMessage({ onRetry }: { onRetry: () => void }) {
  return (
    <main className="grid min-h-dvh place-items-center px-6 py-16">
      <div className="flex max-w-md flex-col items-center gap-4 text-center">
        <TriangleAlert
          aria-hidden="true"
          className="size-10 text-warning-decorative"
        />
        <h1 className="text-3xl font-semibold tracking-tight">
          Algo deu errado
        </h1>
        <p className="text-muted-foreground">
          Não foi possível exibir esta página agora. Tente novamente; se o
          problema continuar, recarregue o navegador.
        </p>
        <Button onClick={onRetry}>Tentar novamente</Button>
      </div>
    </main>
  );
}
