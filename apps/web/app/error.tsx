"use client";

import { ErrorMessage } from "@/components/errors/error-message";

/**
 * Boundary de erro de rota. `retry()` (Next ≥ 16.3) busca de novo e re-renderiza; detalhes do
 * erro ficam fora da interface (SEC-012).
 */
export default function RouteError({ retry }: { retry: () => void }) {
  return <ErrorMessage onRetry={retry} />;
}
