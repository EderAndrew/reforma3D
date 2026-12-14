import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";

import { forbiddenWordsIn } from "../features/house-viewer/review-texts";

import { expect, test } from "./fixtures";
import { instrumentWebGL, waitForIdle } from "./webgl-probe";

/**
 * O painel de propriedades de `/visualizacao` (SPEC-004, US-002, FR-040 a FR-044, NFR-003, SC-003, SC-030), na Fixture F.
 * Uma medida de entrada é um campo, e o resultado do desenho é texto de só leitura: o nome acessível diz qual é qual.
 * Nada aqui muda a casa: as mudanças são de `editor-measures.spec.ts`.
 */
const region = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const canvas = (page: Page) => region(page, "Casa em 3D").locator("canvas");
const panel = (page: Page) => region(page, "Elemento selecionado");
const list = (page: Page) => region(page, "Elementos da casa");

const select = async (page: Page, name: string) => {
  await list(page).getByRole("button", { name, exact: true }).first().click();
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(name);
};

/** O valor mostrado ao lado do nome da propriedade, como a pessoa lê. */
const valueOf = (page: Page, label: string) =>
  panel(page)
    .getByRole("term")
    .filter({ hasText: new RegExp(`^${label},`) })
    .locator("xpath=..")
    .getByRole("definition")
    .first();

/** Texto visível, nomes acessíveis e anúncios da página. */
const everyText = (page: Page) =>
  page.evaluate(() => {
    const names = [...document.querySelectorAll("[aria-label]")].map(
      (element) => element.getAttribute("aria-label") ?? "",
    );
    return [document.body.innerText, ...names].join("\n");
  });

async function expectVocabulary(page: Page) {
  expect(forbiddenWordsIn(await everyText(page))).toEqual([]);
}

async function expectAccessible(page: Page) {
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
  await waitForIdle(page);
});

test("o quarto mostra 14,00 m² e 15,00 m, só leitura", async ({ page }) => {
  await select(page, "Quarto");
  await expect(valueOf(page, "Área útil")).toHaveText(/^14,00\sm²$/);
  await expect(valueOf(page, "Perímetro")).toHaveText(/^15,00\sm$/);
  await expect(
    panel(page).getByRole("term").filter({ hasText: "só leitura" }).first(),
  ).toBeVisible();
  await expect(panel(page).getByRole("spinbutton")).toHaveCount(0);
  // O único campo de texto, fora os campos de cor (FR-091), é o nome do ambiente (FR-100): nenhum resultado do desenho
  // é campo.
  await expect(
    panel(page).getByRole("textbox", {
      name: /^(?!Código da cor|Cor própria)/,
    }),
  ).toHaveCount(1);
  await expect(
    panel(page).getByRole("textbox", { name: "Nome do ambiente" }),
  ).toHaveValue("Quarto");
});

test("a parede mostra medidas de entrada como campos, e o comprimento é calculado", async ({
  page,
}) => {
  await select(page, "Divisória em Sala de estar");
  const fields = panel(page).getByRole("textbox");
  await expect(
    fields.and(page.getByLabel(/^Altura, medida de entrada/)),
  ).toHaveCount(1);
  await expect(
    fields.and(page.getByLabel(/^Espessura, medida de entrada/)),
  ).toHaveCount(1);
  await expect(fields).toHaveCount(2);
  await expect(
    panel(page)
      .getByRole("term")
      .filter({ hasText: "Comprimento, só leitura" }),
  ).toHaveCount(1);
  await expect(panel(page)).toContainText(
    /Informada no projeto · (não )?revisada/,
  );
});

test("o lado mostra comprimento e áreas, e para onde dá", async ({ page }) => {
  await select(
    page,
    "Divisória em Sala de estar, lado: Sala de estar (à esquerda)",
  );
  await expect(valueOf(page, "Dá para")).toHaveText("Sala de estar");
  for (const label of [
    "Comprimento",
    "Área bruta",
    "Área de aberturas",
    "Área líquida",
  ])
    await expect(valueOf(page, label)).not.toHaveText(/^$/);
});

test("a passagem nunca é chamada de porta, e a janela tem distância do chão", async ({
  page,
}) => {
  await select(page, "Passagem entre Cozinha e Lavanderia");
  await expect(valueOf(page, "Tipo")).toHaveText("Passagem");
  await expect(panel(page)).not.toContainText(/porta/i);
  await expect(valueOf(page, "Área do vão")).toHaveText(/^1,89\sm²$/);

  await select(page, "Janela em Sala de estar");
  await expect(
    panel(page).getByRole("textbox", { name: /^Distância do chão/ }),
  ).toHaveValue("0,90");

  await select(page, "Porta entre Sala de estar e Quarto");
  await expect(
    panel(page).getByRole("textbox", {
      name: /^Distância até o canto com .*, medida de entrada, em metros$/,
    }),
  ).toHaveValue("0,50");
  await expect(
    panel(page).getByRole("term").filter({ hasText: "Distância do chão" }),
  ).toHaveCount(0);
});

test("sem seleção, o painel mostra o resumo e as medidas", async ({ page }) => {
  await expect(region(page, "Sobre a casa")).toBeVisible();
  await expect(region(page, "Medidas")).toBeVisible();
  await expect(panel(page)).toHaveCount(0);
});

test("sem violação de acessibilidade nem palavra proibida, em cada estado", async ({
  page,
}) => {
  test.slow();
  await expectAccessible(page);
  await expectVocabulary(page);
  for (const name of [
    "Quarto",
    "Divisória em Sala de estar",
    "Divisória em Sala de estar, lado: Sala de estar (à direita)",
    "Porta entre Sala de estar e Quarto",
    "Janela em Quarto",
    "Passagem entre Cozinha e Lavanderia",
  ]) {
    await select(page, name);
    await expectAccessible(page);
    await expectVocabulary(page);
  }
});
