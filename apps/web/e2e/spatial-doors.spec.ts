import { objectAt } from "@repo/spatial-validation/fixtures";
import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { houseText, openHouseFile, region, storedHouse } from "./spatial-house";
import { instrumentWebGL, waitForIdle } from "./webgl-probe";

/**
 * O espaço em frente às portas (SPEC-006, US-003, cenários 5 e 6, FR-065 a FR-069). A casa é a de referência, e os
 * valores são os da tabela "Vãos" de fixtures.md: um armário a 50 mm da porta do quarto.
 */

const DOOR = "Porta entre Sala de estar e Quarto";
const METER = "\u00a0m";
const SENTENCE = `Atenção: Há 0,05${METER} livres em frente à porta entre Sala de estar e Quarto, do lado do ambiente Quarto. Você pediu 0,60${METER}.`;

const house = houseText([
  {
    ...objectAt({
      id: "a",
      type: "cabinet",
      at: [6325, 900],
      rotation: 90,
    }),
    name: "Alvo",
  },
]);

const scene = (page: Page) => region(page, "Casa em 3D").locator("canvas");
const list = (page: Page) => region(page, "Elementos da casa");
const panel = (page: Page) => region(page, "Elemento selecionado");
const results = (page: Page) => region(page, "Resultados da conferência");
const check = (page: Page) => region(page, "Conferência do espaço");
const field = (page: Page) =>
  check(page).getByRole("textbox", { name: /em frente a portas e passagens/ });
const tooClose = (page: Page) =>
  results(page).getByRole("button", { name: SENTENCE });

async function open(page: Page) {
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(scene(page)).toBeVisible({ timeout: 15_000 });
  await waitForIdle(page);
  await openHouseFile(page, house);
  await expect.poll(async () => (await storedHouse(page))?.text).toBe(house);
}

async function ask(page: Page, text: string) {
  await field(page).fill(text);
  await field(page).press("Enter");
}

test("o painel da porta diz a distância livre de cada lado (cenário 5)", async ({
  page,
}) => {
  await open(page);
  // A porta aparece nos dois ambientes da lista.
  await list(page)
    .getByRole("button", { name: DOOR, exact: true })
    .first()
    .click();
  const sides = panel(page).getByRole("region", { name: "Espaço em frente" });
  await expect(sides.getByRole("term")).toHaveText([
    "Lado do ambiente Sala de estar",
    "Lado do ambiente Quarto",
  ]);
  await expect(sides.getByRole("definition")).toHaveText([
    /^4,30\sm livres até: divisória em Sala de estar\.$/,
    /^0,05\sm livres até: Armário "Alvo"\.$/,
  ]);
  await expect(panel(page)).toContainText(
    "A abertura da folha não é conferida.",
  );
  await expect(panel(page)).not.toContainText(/cabe|passa livre|suficiente/i);
});

test("sem valor não há aviso, e com o valor há uma atenção, sem gravar nem refazer a análise (cenário 6)", async ({
  page,
}) => {
  await open(page);
  await expect(field(page)).toHaveValue("");
  await expect(tooClose(page)).toHaveCount(0);
  const stored = await storedHouse(page);
  const runs = await check(page).getAttribute("data-runs");
  const attentions = Number(await check(page).getAttribute("data-attentions"));

  await field(page).fill("0,6");
  await check(page).getByRole("button", { name: "Aplicar" }).click();
  // O botão sai da tela, e o foco não se perde.
  await expect(field(page)).toBeFocused();
  await expect(tooClose(page)).toBeVisible();
  await expect(check(page)).toHaveAttribute(
    "data-attentions",
    String(attentions + 1),
  );
  await expect(field(page)).toHaveValue("0,60");

  // Recusado: o valor anterior continua valendo (EC-83).
  await ask(page, "0");
  await expect(check(page).getByRole("alert")).toHaveText(
    `O campo aceita valores de 0,01 a 10,00 m.`,
  );
  await expect(tooClose(page)).toBeVisible();
  await field(page).press("Escape");
  await expect(field(page)).toHaveValue("0,60");

  await ask(page, "");
  await expect(tooClose(page)).toHaveCount(0);
  await expect(check(page)).toHaveAttribute("data-runs", runs ?? "");
  await expect(page.getByRole("button", { name: /^Desfazer/ })).toBeDisabled();
  expect(await storedHouse(page)).toEqual(stored);
});

test("desfazer mantém o valor, e recarregar ou abrir outra casa o descarta (EC-88, SC-022)", async ({
  page,
}) => {
  await open(page);
  await ask(page, "0,6");
  await expect(tooClose(page)).toBeVisible();

  await list(page)
    .getByRole("button", { name: "Alvo, Armário", exact: true })
    .click();
  await panel(page)
    .getByRole("button", { name: /^Remover/ })
    .click();
  await expect(tooClose(page)).toHaveCount(0);
  await page.getByRole("button", { name: /^Desfazer/ }).click();
  await expect(tooClose(page)).toBeVisible();
  await expect(field(page)).toHaveValue("0,60");

  await openHouseFile(page, house);
  await expect(field(page)).toHaveValue("");
  await expect(tooClose(page)).toHaveCount(0);

  await ask(page, "0,6");
  await expect(tooClose(page)).toBeVisible();
  await expect.poll(async () => (await storedHouse(page))?.text).toBe(house);
  const stored = await storedHouse(page);
  await page.reload();
  await expect(check(page)).toHaveAttribute("data-spatial-status", "complete", {
    timeout: 15_000,
  });
  await expect(field(page)).toHaveValue("");
  await expect(tooClose(page)).toHaveCount(0);
  expect(await storedHouse(page)).toEqual(stored);
});
