import { MapPinOff } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Página não encontrada · Reforma3D",
};

/** Rota inexistente: HTTP 404 (contracts/ui-diagnostic-page.md § Páginas de erro, FR-022). */
export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-6 py-16">
      <div className="flex max-w-md flex-col items-center gap-4 text-center">
        <MapPinOff aria-hidden="true" className="size-10 text-primary-text" />
        <h1 className="text-3xl font-semibold tracking-tight">
          Página não encontrada
        </h1>
        <p className="text-muted-foreground">
          O endereço que você abriu não existe ou foi removido.
        </p>
        <Button asChild>
          <Link href="/">Voltar ao início</Link>
        </Button>
      </div>
    </main>
  );
}
