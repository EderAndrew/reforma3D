import { objectAt } from "@repo/spatial-validation/fixtures";
import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { houseText, openHouseFile, region } from "./spatial-house";
import { instrumentWebGL, waitForIdle } from "./webgl-probe";

/** Altura e falta de contato (SPEC-006, US-005, cenário 4; FR-042, FR-043, FR-104). A casa é a de referência. */
const check = (page: Page) => region(page, "Conferência do espaço");
const results = (page: Page) => region(page, "Resultados da conferência");

async function start(page: Page, objects: readonly unknown[]) {
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(region(page, "Casa em 3D").locator("canvas")).toBeVisible({
    timeout: 15_000,
  });
  await waitForIdle(page);
  await openHouseFile(page, houseText(objects));
}

test("um guarda-roupa mais alto que as paredes é uma atenção possível, com as duas alturas (US-005, cenário 4)", async ({
  page,
}) => {
  await start(page, [
    objectAt({
      id: "g",
      type: "wardrobe",
      at: [8000, 300],
      rotation: 180,
      size: [2000, 550, 2750],
    }),
  ]);
  await expect(check(page)).toHaveAttribute("data-conflicts", "0");
  await expect(check(page)).toHaveAttribute("data-attentions", "1");
  await expect(results(page)).toContainText(
    "Móveis mais altos que as paredes: 1",
  );
  await results(page)
    .getByRole("button", {
      name: /fica acima das paredes do ambiente: 2,75\sm e 2,70\sm\. O sistema não conhece o teto\./u,
    })
    .click();
  await expect(results(page)).toContainText("Possível");
  await expect(results(page)).toContainText(
    "A comparação é só com a altura das paredes.",
  );
});

test("um quadro solto é só uma informação, com a distância do chão (EC-18)", async ({
  page,
}) => {
  await start(page, [
    objectAt({ id: "q", type: "picture", at: [3000, 1900], elevation: 1200 }),
  ]);
  await expect(check(page)).toHaveAttribute("data-conflicts", "0");
  await expect(check(page)).toHaveAttribute("data-attentions", "0");
  await results(page).getByText("Informações").click();
  await expect(results(page)).toContainText(
    /está a 1,20\sm do chão, sem nada encostado\./u,
  );
});
