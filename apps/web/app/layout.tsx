import type { Metadata } from "next";
import localFont from "next/font/local";
import { connection } from "next/server";
import type { ReactNode } from "react";

import "./globals.css";

// Inter versionada no repositório: sem rede no build nem em runtime (FR-003, FR-020, SEC-050).
const inter = localFont({
  src: "./fonts/InterVariable.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "Reforma3D — Diagnóstico da fundação",
  description:
    "Página de diagnóstico da fundação técnica do Reforma3D: interface, cena 3D, estado e validação.",
};

export default async function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  // O nonce da CSP só existe por requisição, então nenhuma página pode ser estática (ADR-0003).
  await connection();

  return (
    <html lang="pt-BR" className={inter.variable}>
      <body>{children}</body>
    </html>
  );
}
