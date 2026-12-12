import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const NONCE_BYTES = 16;

function createNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(NONCE_BYTES));
  return Buffer.from(bytes).toString("base64");
}

/** Política de contracts/security-headers.md. Relaxamentos: EXC-001 (dev) e EXC-002. */
function buildCsp(nonce: string): string {
  const isDev = process.env.NODE_ENV === "development";
  // Com nonce na mesma diretiva o navegador ignora 'unsafe-inline', então em dev um substitui o outro.
  const styleSource = isDev ? "'unsafe-inline'" : `'nonce-${nonce}'`;

  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' ${styleSource}`,
    // EXC-002 (SECURITY.md): o Radix emite atributos `style` no HTML do servidor.
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

/** Só define cabeçalhos: um nonce novo por requisição e a CSP que o usa (SEC-001, SEC-003). */
export function proxy(request: NextRequest): NextResponse {
  const nonce = createNonce();
  const csp = buildCsp(nonce);

  // O Next lê o nonce da CSP do request e o aplica aos scripts e estilos que gera.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    {
      // Só os assets reais ficam de fora. Um caminho parecido (/icon.svgabc) é uma página 404 e
      // precisa da CSP, por isso a `/` final, o `$` e o ponto escapado.
      source: "/((?!_next/static/|_next/image$|icon\\.svg$).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
