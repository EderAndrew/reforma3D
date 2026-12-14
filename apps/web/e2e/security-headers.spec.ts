import type { APIResponse } from "@playwright/test";

import { expect, test } from "./fixtures";
import { openFixture } from "./verification";

// contracts/security-headers.md (SEC-001–SEC-004, SC-013).
const STATIC_HEADERS = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "permissions-policy":
    "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
  "x-frame-options": "DENY",
  "cross-origin-opener-policy": "same-origin",
  "strict-transport-security": "max-age=63072000; includeSubDomains",
};

const ROUTES = [
  { path: "/", status: 200 },
  { path: "/visualizacao", status: 200 },
  { path: "/verificacao", status: 200 },
  { path: "/nao-existe", status: 404 },
];

// EXC-002 (SECURITY.md): único relaxamento aceito em produção.
const STYLE_ATTR_EXCEPTION = "style-src-attr 'unsafe-inline'";

const MIN_NONCE_BYTES = 16;

function cspOf(response: APIResponse): string {
  return response.headers()["content-security-policy"] ?? "";
}

function nonceOf(csp: string): string {
  return /'nonce-([^']+)'/.exec(csp)?.[1] ?? "";
}

function expectedCsp(nonce: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    `style-src 'self' 'nonce-${nonce}'`,
    STYLE_ATTR_EXCEPTION,
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

for (const { path, status } of ROUTES) {
  test.describe(`cabeçalhos de segurança em ${path}`, () => {
    test("cabeçalhos estáticos têm o valor exato do contrato", async ({
      request,
    }) => {
      const response = await request.get(path);
      const headers = response.headers();

      expect(response.status()).toBe(status);
      expect(headers).toMatchObject(STATIC_HEADERS);
      expect(headers).not.toHaveProperty("x-powered-by");
    });

    test("a CSP é a do contrato, sem origens nem diretivas inseguras", async ({
      request,
    }) => {
      const csp = cspOf(await request.get(path));

      expect(csp).toBe(expectedCsp(nonceOf(csp)));
      expect(csp.replace(STYLE_ATTR_EXCEPTION, "")).not.toMatch(
        /unsafe-eval|unsafe-inline|\*|https?:/,
      );
    });

    test("o nonce é forte, muda a cada requisição e chega aos scripts", async ({
      request,
    }) => {
      const first = await request.get(path);
      const second = await request.get(path);
      const nonce = nonceOf(cspOf(first));

      expect(Buffer.from(nonce, "base64").length).toBeGreaterThanOrEqual(
        MIN_NONCE_BYTES,
      );
      expect(nonceOf(cspOf(second))).not.toBe(nonce);

      const scripts = (await first.text()).match(/<script\b[^>]*>/g) ?? [];
      expect(scripts.length).toBeGreaterThan(0);
      for (const script of scripts) {
        expect(script).toContain(`nonce="${nonce}"`);
      }
    });
  });
}

// Páginas HTML cujo caminho só se parece com o de um asset: não podem escapar do matcher do proxy.
for (const path of [
  "/icon.svgabc",
  "/icon.svg/x",
  "/iconXsvg",
  "/_next/staticabc",
  "/_next/imagex",
]) {
  test(`a 404 em ${path} também recebe a CSP (SC-013)`, async ({ request }) => {
    const response = await request.get(path);
    const csp = cspOf(response);

    expect(response.status()).toBe(404);
    expect(response.headers()["content-type"]).toContain("text/html");
    expect(nonceOf(csp)).not.toBe("");
    expect(csp).toBe(expectedCsp(nonceOf(csp)));
  });
}

test("o ícone continua servido como asset, fora do proxy", async ({
  request,
}) => {
  const response = await request.get("/icon.svg");

  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("image/svg+xml");
  expect(cspOf(response)).toBe("");
});

test("a cena 3D renderiza sob a CSP sem nenhuma violação", async ({
  page,
  problems,
}) => {
  const response = await page.goto("/");
  expect(response?.headers()).toHaveProperty("content-security-policy");

  const canvas = page
    .getByRole("region", { name: "Cena 3D" })
    .locator("canvas");
  await expect(canvas).toBeVisible();
  await page.getByRole("radio", { name: "Madeira" }).click();
  await expect(page.getByText("Cor atual: Madeira")).toBeVisible();

  // A fixture repete esta verificação ao final, junto com console e rede.
  expect(problems.cspViolations).toEqual([]);
});

test("a visualização da casa funciona por inteiro sob a CSP, sem nenhuma violação (SPEC-003, SEC-006)", async ({
  page,
  problems,
}) => {
  const response = await page.goto("/verificacao");
  const csp = response?.headers()["content-security-policy"] ?? "";
  expect(csp).toBe(expectedCsp(nonceOf(csp)));

  const canvas = page
    .getByRole("region", { name: "Casa em 3D" })
    .locator("canvas");
  const mode = (name: string) => page.getByRole("radio", { name });
  await expect(canvas).toBeVisible({ timeout: 15_000 });
  for (const name of ["Vista superior", "Visão interna", "Visão 3D"]) {
    await mode(name).click();
    await expect(mode(name)).toBeChecked();
  }
  await page.getByRole("switch", { name: "Sombras" }).click();
  await page.getByRole("button", { name: "Restaurar câmera" }).click();
  await openFixture(page, "G1: parede de comprimento zero");
  await expect(canvas).toHaveCount(0);
  await openFixture(page, "I: Medida diferente do desenho");
  await expect(canvas).toBeVisible();

  // A fixture repete esta verificação ao final, junto com console e rede.
  expect(problems.cspViolations).toEqual([]);
  expect(problems.crossOriginRequests).toEqual([]);
});
