import { TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";

/**
 * Alternativa visual da cena (contracts/ui-diagnostic-page.md § Estados, FR-070). O texto é fixo:
 * nunca recebe o erro original nem detalhes técnicos (SEC-012). Preenche a caixa do contêiner.
 */
export function SceneFallback({ onRetry }: { onRetry?: () => void }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
      <TriangleAlert
        aria-hidden="true"
        className="size-10 text-warning-decorative"
      />
      <p role="alert" className="max-w-sm text-balance text-foreground">
        Seu navegador ou dispositivo não suporta a visualização 3D. Os controles
        continuam disponíveis.
      </p>
      {onRetry && <Button onClick={onRetry}>Tentar novamente</Button>}
    </div>
  );
}
