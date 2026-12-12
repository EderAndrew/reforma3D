"use client";

import "./globals.css";

import { ErrorMessage } from "@/components/errors/error-message";

/**
 * Substitui o layout raiz quando ele próprio falha, por isso declara `<html lang="pt-BR">`.
 * Usa a fonte do sistema: o layout com a Inter não está disponível aqui.
 */
export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="pt-BR">
      <body>
        <title>Algo deu errado · Reforma3D</title>
        <ErrorMessage onRetry={retry} />
      </body>
    </html>
  );
}
