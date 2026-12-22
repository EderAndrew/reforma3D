import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { instrumentWebGL, waitForIdle } from "./webgl-probe";

/**
 * O foco depois de aplicar uma medida em `/visualizacao`. A primeira alteração geométrica baixa o gerador da cena, e
 * termina depois do `Enter`: aqui ele demora, para a pessoa já estar em outro campo quando ela termina.
 */
const region = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const panel = (page: Page) => region(page, "Elemento selecionado");
const field = (page: Page, label: string) =>
  panel(page).getByRole("textbox", { name: new RegExp(`^${label},`) });
const undoButton = (page: Page) =>
  page.getByRole("button", { name: /^Desfazer/ });

const MIDDLE = "Parede entre Sala de estar / Cozinha e Quarto / Lavanderia";

/** Segura o próximo script até `release`, e conta quantos pediram. */
async function holdScripts(page: Page) {
  const { promise: released, resolve } = Promise.withResolvers<null>();
  let held = 0;
  await page.route("**/*.js", async (route) => {
    held += 1;
    await released;
    await route.continue();
  });
  return {
    release: () => {
      resolve(null);
    },
    count: () => held,
  };
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(region(page, "Casa em 3D").locator("canvas")).toBeVisible({
    timeout: 15_000,
  });
  await waitForIdle(page);
  await region(page, "Elementos da casa")
    .getByRole("button", { name: MIDDLE, exact: true })
    .first()
    .click();
  await expect(field(page, "Altura")).toBeVisible();
});

test("quem já passou a outro campo continua nele, e o que digita não vai para o anterior", async ({
  page,
}) => {
  const scripts = await holdScripts(page);
  await field(page, "Altura").fill("3,00");
  await field(page, "Altura").press("Enter");
  await expect.poll(scripts.count).toBeGreaterThan(0);
  await field(page, "Espessura").focus();
  await field(page, "Espessura").selectText();

  scripts.release();
  await expect(undoButton(page)).toBeEnabled();
  await expect(field(page, "Espessura")).toBeFocused();
  await page.keyboard.insertText("0,20");
  await expect(field(page, "Espessura")).toHaveValue("0,20");
  await expect(field(page, "Altura")).toHaveValue("3,00");
});

for (const way of ["Enter", "Aplicar"] as const) {
  test(`quem não saiu do campo continua nele depois de aplicar com ${way}`, async ({
    page,
  }) => {
    const scripts = await holdScripts(page);
    await field(page, "Altura").fill("3,00");
    if (way === "Enter") await field(page, "Altura").press("Enter");
    else
      await panel(page)
        .getByRole("button", { name: "Aplicar", exact: true })
        .first()
        .click();
    await expect.poll(scripts.count).toBeGreaterThan(0);

    scripts.release();
    await expect(undoButton(page)).toBeEnabled();
    await expect(field(page, "Altura")).toBeFocused();
    await expect(field(page, "Altura")).toHaveValue("3,00");
  });
}
