import { objectAt } from "@repo/spatial-validation/fixtures";
import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { houseText, openHouseFile, region } from "./spatial-house";
import { instrumentWebGL, waitForIdle } from "./webgl-probe";

/** Móveis fora da casa (SPEC-006, US-004, cenários 1 e 2; FR-071, FR-077). A casa é a de referência. */
const panel = (page: Page) => region(page, "Elemento selecionado");
const check = (page: Page) => region(page, "Conferência do espaço");
const results = (page: Page) => region(page, "Resultados da conferência");

const sofa = (at: [number, number]) => ({
  ...objectAt({ id: "a", type: "sofa", at }),
  name: "Solto",
});

async function start(page: Page, objects: readonly unknown[]) {
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(region(page, "Casa em 3D").locator("canvas")).toBeVisible({
    timeout: 15_000,
  });
  await waitForIdle(page);
  await openHouseFile(page, houseText(objects));
}

test("um móvel todo fora da casa é um ponto de atenção, e dá para levá-lo a um ambiente (US-004, cenário 1)", async ({
  page,
}) => {
  await start(page, [sofa([-5000, -5000])]);
  await expect(check(page)).toHaveAttribute("data-conflicts", "0");
  await expect(check(page)).toHaveAttribute("data-attentions", "1");
  await expect(results(page)).toContainText("Móveis fora da casa: 1");

  const sentence =
    'Sofá "Solto" está fora dos ambientes e das paredes da casa.';
  await results(page).getByRole("button", { name: sentence }).click();
  await results(page)
    .getByRole("button", { name: 'Selecionar Sofá "Solto"' })
    .click();

  await panel(page)
    .getByRole("button", { name: "Levar para o ambiente…" })
    .click();
  await panel(page)
    .getByRole("group", { name: "Ambientes" })
    .getByRole("button", { name: "Sala de estar", exact: true })
    .click();

  await expect(check(page)).toHaveAttribute("data-attentions", "0");
  await expect(results(page)).not.toContainText(sentence);
});

test("um móvel que atravessa a parede externa é um conflito e uma atenção de parte fora (US-004, cenário 2)", async ({
  page,
}) => {
  await start(page, [sofa([4000, -150])]);
  await expect(check(page)).toHaveAttribute("data-conflicts", "1");
  await expect(check(page)).toHaveAttribute("data-attentions", "1");
  await expect(results(page)).toContainText('Sofá "Solto" atravessa a parede');
  await expect(results(page)).toContainText(
    'Sofá "Solto" está em parte fora dos ambientes e das paredes da casa.',
  );
});
