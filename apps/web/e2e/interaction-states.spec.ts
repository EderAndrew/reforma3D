import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";

import { expect, test } from "./fixtures";

// US-002 cenário 2: foco, hover, ativo e desabilitado consistentes (docs/design-system.md).
// O foco é coberto em diagnostic-page.spec.ts.

/** Cores resolvidas do controle, que mudam entre os estados. */
const colorsOf = (control: Locator) =>
  control.evaluate((element) => {
    const style = getComputedStyle(element);
    return `${style.backgroundColor} | ${style.borderTopColor}`;
  });

async function expectContrast(page: Page) {
  const results = await new AxeBuilder({ page })
    .withRules(["color-contrast"])
    .analyze();
  expect(results.violations).toEqual([]);
}

const CONTROLS = [
  { role: "button", name: "Restaurar configuração inicial" },
  { role: "radio", name: "Madeira" },
  { role: "radio", name: "Sálvia" },
  { role: "switch", name: "Mostrar objeto" },
] as const;

test.beforeEach(async ({ page }) => {
  // Sem transição, a cor final vale de imediato.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
});

for (const { role, name } of CONTROLS) {
  test(`${role} "${name}" distingue repouso, hover e ativo`, async ({
    page,
  }) => {
    const control = page.getByRole(role, { name });
    const rest = await colorsOf(control);

    await control.hover();
    const hover = await colorsOf(control);
    expect(hover).not.toBe(rest);
    await expectContrast(page);

    await page.mouse.down();
    const active = await colorsOf(control);
    expect(active).not.toBe(rest);
    expect(active).not.toBe(hover);
    await expectContrast(page);

    // Solta fora do controle: a ação não é disparada.
    await page.mouse.move(0, 0);
    await page.mouse.up();
  });
}

test("o switch desligado também distingue repouso, hover e ativo", async ({
  page,
}) => {
  const control = page.getByRole("switch", { name: "Mostrar objeto" });
  await control.click();
  await page.mouse.move(0, 0);
  const rest = await colorsOf(control);

  await control.hover();
  const hover = await colorsOf(control);
  await page.mouse.down();
  const active = await colorsOf(control);
  await page.mouse.up();

  expect(new Set([rest, hover, active]).size).toBe(3);
});

test("o botão de contorno usa a cor de contorno de controles (FR-031)", async ({
  page,
}) => {
  const button = page.getByRole("button", {
    name: "Restaurar configuração inicial",
  });
  // --input (#7d8a83), com contraste de pelo menos 3:1. --border é só decorativa.
  await expect(button).toHaveCSS("border-top-color", "rgb(125, 138, 131)");
});
