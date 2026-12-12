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

// contracts/ui-diagnostic-page.md § Controles (US-003, FR-062, FR-063, FR-065, EC-17, SC-006).
test.describe("controles", () => {
  const INITIAL_STATUS = /Cor atual: Sálvia · Objeto visível · Câmera parada/;

  test("cor, visibilidade e restauração pelo mouse", async ({ page }) => {
    await page.goto("/");
    const panel = page.getByRole("region", {
      name: "Controles de diagnóstico",
    });
    const colors = panel.getByRole("radiogroup", { name: "Cor do objeto" });
    const status = panel.getByRole("status");
    const visibility = panel.getByRole("switch", { name: "Mostrar objeto" });

    const radios = colors.getByRole("radio");
    const names = ["Sálvia", "Madeira", "Grafite", "Creme", "Verde suave"];
    await expect(radios).toHaveCount(names.length);
    for (const [index, name] of names.entries()) {
      await expect(radios.nth(index)).toHaveAccessibleName(name);
    }
    await expect(colors.getByRole("radio", { name: "Sálvia" })).toBeChecked();
    await expect(status).toHaveText(INITIAL_STATUS);
    await expect(status).toHaveAttribute("aria-live", "polite");

    await colors.getByRole("radio", { name: "Madeira" }).click();
    await expect(colors.getByRole("radio", { name: "Madeira" })).toBeChecked();
    await expect(status).toContainText("Cor atual: Madeira");

    await expect(visibility).toHaveAttribute("aria-checked", "true");
    await visibility.click();
    await expect(visibility).toHaveAttribute("aria-checked", "false");
    await expect(status).toContainText("Objeto oculto");

    await panel
      .getByRole("button", { name: "Restaurar configuração inicial" })
      .click();
    await expect(colors.getByRole("radio", { name: "Sálvia" })).toBeChecked();
    await expect(visibility).toHaveAttribute("aria-checked", "true");
    await expect(status).toHaveText(INITIAL_STATUS);
  });

  test("tudo operável só pelo teclado, com foco visível (EC-17)", async ({
    page,
  }) => {
    await page.goto("/");
    const panel = page.getByRole("region", {
      name: "Controles de diagnóstico",
    });
    const status = panel.getByRole("status");

    const expectFocusVisible = async (name: string) => {
      const focused = page.locator(":focus");
      await expect(focused).toHaveAccessibleName(name);
      const outline = await focused.evaluate((el) => {
        const style = getComputedStyle(el);
        return { style: style.outlineStyle, width: style.outlineWidth };
      });
      expect(outline.style).not.toBe("none");
      expect(outline.width).not.toBe("0px");
    };

    await page.keyboard.press("Tab");
    await expectFocusVisible("Sálvia");
    // O Radix só seleciona se a seta ainda estiver pressionada quando o foco chega, num setTimeout.
    // `press` solta a tecla no mesmo instante e às vezes perde essa corrida.
    await page.keyboard.down("ArrowDown");
    await expectFocusVisible("Madeira");
    await page.keyboard.up("ArrowDown");
    await expect(panel.getByRole("radio", { name: "Madeira" })).toBeChecked();
    await expect(status).toContainText("Cor atual: Madeira");

    await page.keyboard.press("Tab");
    await expectFocusVisible("Mostrar objeto");
    await page.keyboard.press("Space");
    await expect(
      panel.getByRole("switch", { name: "Mostrar objeto" }),
    ).toHaveAttribute("aria-checked", "false");
    await expect(status).toContainText("Objeto oculto");

    await page.keyboard.press("Tab");
    await expectFocusVisible("Restaurar configuração inicial");
    await page.keyboard.press("Enter");
    await expect(status).toHaveText(INITIAL_STATUS);
    await expect(panel.getByRole("radio", { name: "Sálvia" })).toBeChecked();
  });
});
