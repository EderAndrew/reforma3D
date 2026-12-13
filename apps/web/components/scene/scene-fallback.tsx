import { TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";

/**
 * Alternativa visual de uma cena 3D (SPEC-001 FR-070, SPEC-003 FR-141). Quem usa escolhe o texto, que
 * nunca recebe o erro original nem detalhes técnicos (SEC-012). Preenche a caixa do contêiner.
 */
export function SceneFallback({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
      <TriangleAlert
        aria-hidden="true"
        className="size-10 text-warning-decorative"
      />
      <p role="alert" className="max-w-sm text-balance text-foreground">
        {message}
      </p>
      {onRetry && <Button onClick={onRetry}>Tentar novamente</Button>}
    </div>
  );
}
