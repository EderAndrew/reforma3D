import { objectAt } from "@repo/spatial-validation/fixtures";
import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { houseText, openHouseFile, region } from "./spatial-house";
import { instrumentWebGL, waitForIdle } from "./webgl-probe";

/**
 * "Espaço em volta" no painel do móvel (SPEC-006, US-006, FR-080 a FR-085). A casa é a de referência, e os valores são
 * os da tabela "Distâncias" de fixtures.md, feitos à mão.
 */
const scene = (page: Page) => region(page, "Casa em 3D").locator("canvas");
const panel = (page: Page) => region(page, "Elemento selecionado");
const around = (page: Page) =>
  panel(page).getByRole("group").filter({ hasText: "Espaço em volta" });

const named = (spec: Parameters<typeof objectAt>[0]) => ({
  ...objectAt(spec),
  name: "Alvo",
});

async function open(page: Page, objects: readonly unknown[], type: string) {
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(scene(page)).toBeVisible({ timeout: 15_000 });
  await waitForIdle(page);
  await openHouseFile(page, houseText(objects));
  await region(page, "Elementos da casa")
    .getByRole("button", { name: `Alvo, ${type}`, exact: true })
    .click();
  await around(page).getByText("Espaço em volta").click();
}

/** As quatro linhas, na ordem: frente, trás, esquerda e direita. */
const lines = (page: Page) => around(page).getByRole("definition");

test("o sofá diz a distância e o obstáculo dos quatro lados (US-006, cenários 1 e 3)", async ({
  page,
}) => {
  await open(
    page,
    [named({ id: "a", type: "sofa", at: [3000, 1900] })],
    "Sofá",
  );
  await expect(around(page).getByRole("term")).toHaveText([
    "Frente",
    "Trás",
    "Esquerda",
    "Direita",
  ]);
  await expect(lines(page)).toHaveText([
    /^1,45\sm até: parede .+\.$/,
    /^3,75\sm até: parede .+\.$/,
    /^2,00\sm até: parede .+\.$/,
    /^1,90\sm até: parede .+\.$/,
  ]);
  await expect(around(page)).toContainText("a partir de cada face do móvel");
  await expect(around(page)).not.toContainText(/cabe|passa|suficiente/i);
});

test("um lado sem obstáculo dentro da casa não inventa número (US-006, cenário 2)", async ({
  page,
}) => {
  // De frente para a janela da sala, na altura dela.
  await open(
    page,
    [named({ id: "a", type: "cabinet", at: [4000, 1000], elevation: 1000 })],
    "Armário",
  );
  await expect(lines(page).first()).toHaveText(
    "Nada encontrado até o limite da casa.",
  );
});

test("o que já ocupa um lado é dito (FR-085, EC-81)", async ({ page }) => {
  await open(
    page,
    [
      named({ id: "c", type: "chair", at: [3000, 2300] }),
      objectAt({ id: "m", type: "table", at: [3000, 1900] }),
    ],
    "Cadeira",
  );
  await expect(lines(page).first()).toHaveText(
    /^0,00\sm: este lado já está ocupado por Mesa "Mesa"\.$/,
  );
});

test("os milímetros aparecem, e a distância acompanha a alteração (FR-082)", async ({
  page,
}) => {
  // A 16 mm da parede, pela esquerda.
  await open(
    page,
    [named({ id: "a", type: "cabinet", at: [416, 2000] })],
    "Armário",
  );
  const left = lines(page).nth(2);
  await expect(left).toHaveText(/^0,016\sm até: parede .+\.$/);
  await panel(page)
    .getByRole("button", { name: /direita/i })
    .first()
    .click();
  await expect(left).not.toHaveText(/^0,016\sm/);
});

test("um móvel todo fora da casa não tem distâncias (FR-085)", async ({
  page,
}) => {
  await open(
    page,
    [named({ id: "a", type: "sofa", at: [-5000, -5000] })],
    "Sofá",
  );
  await expect(around(page)).toContainText(
    "Este móvel está todo fora da casa: não há distâncias.",
  );
});
