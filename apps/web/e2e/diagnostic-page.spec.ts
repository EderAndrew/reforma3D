import AxeBuilder from "@axe-core/playwright";

import { expect, test } from "./fixtures";

// contracts/ui-diagnostic-page.md § Documento e § Regiões (US-002, SC-008, SC-009, SC-012).
test.describe("estrutura", () => {
  test("documento, cabeçalho e regiões seguem o contrato", async ({ page }) => {
    const fontRequests: string[] = [];
    page.on("request", (request) => {
      if (request.resourceType() === "font") fontRequests.push(request.url());
    });

    await page.goto("/");

    await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
    await expect(page).toHaveTitle("Reforma3D — Diagnóstico da fundação");
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      /\S/,
    );

    const icon = page.locator('link[rel="icon"][type="image/svg+xml"]');
    await expect(icon).toHaveAttribute("href", /^\/icon\.svg(\?|$)/);
    const iconResponse = await page.request.get("/icon.svg");
    expect(iconResponse.status()).toBe(200);
    expect(iconResponse.headers()["content-type"]).toContain("image/svg+xml");

    await expect(
      page.getByRole("banner").getByRole("img", { name: "Reforma3D" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 1, name: "Diagnóstico da fundação" }),
    ).toBeVisible();
    await expect(page.getByRole("main")).toBeVisible();
    await expect(page.getByRole("region", { name: "Cena 3D" })).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Controles de diagnóstico" }),
    ).toBeVisible();

    // Inter servida pela própria origem (FR-003, SC-012): nada de fonts.googleapis/gstatic.
    await page.evaluate(() => document.fonts.ready);
    const appOrigin = new URL(page.url()).origin;
    expect(fontRequests.length).toBeGreaterThan(0);
    for (const url of fontRequests) {
      expect(new URL(url).origin).toBe(appOrigin);
      expect(new URL(url).pathname).toMatch(/^\/_next\/static\/media\//);
    }
  });

  test("sem violações automáticas de WCAG 2.2 AA (SC-009)", async ({
    page,
  }) => {
    await page.goto("/");
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .exclude("canvas")
      .analyze();

    expect(results.violations).toEqual([]);
  });
});
