import type { Locator, Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import {
  imageOfScene,
  instrumentWebGL,
  isSameScene,
  readProbe,
  waitForIdle,
} from "./webgl-probe";

/**
 * Aberturas e nomes em `/visualizacao` (SPEC-004, US-007, FR-064, FR-065, FR-067, FR-100, FR-109, SEC-006), na Fixture
 * F. Os valores são os de `contracts/fixtures.md` (E5 e E8), feitos à mão: a janela da sala a 1,40 do canto com a
 * divisória, e a porta do quarto a 0,50 do canto com a parede externa.
 */
const region = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const canvas = (page: Page) => region(page, "Casa em 3D").locator("canvas");
const panel = (page: Page) => region(page, "Elemento selecionado");
const list = (page: Page) => region(page, "Elementos da casa");
const item = (page: Page, name: string) =>
  list(page).getByRole("button", { name, exact: true }).first();

const WINDOW = "Janela em Sala de estar";
const DOOR = "Porta entre Sala de estar e Quarto";
const PASSAGE = "Passagem entre Cozinha e Lavanderia";
const BAR = "Casa de exemplo";
const MARKUP = '<b>Suíte</b><img src="x" onerror="document.title=\'x\'">';

const select = async (page: Page, name: string) => {
  await item(page, name).click();
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(name);
};
const field = (page: Page, label: string) =>
  panel(page).getByRole("textbox", { name: new RegExp(`^${label},`) });
/** O nome da parede do canto tem vírgula: o rótulo termina em "medida de entrada, em metros". */
const gapField = (page: Page) =>
  panel(page).getByRole("textbox", {
    name: /^Distância até o canto com .*, medida de entrada, em metros$/,
  });
const nameField = (page: Page, label: string) =>
  page.getByRole("textbox", { name: label, exact: true });
const announced = (page: Page) => page.locator('[role="status"]');
const undoButton = (page: Page) =>
  page.getByRole("button", { name: /^Desfazer/ });

async function apply(input: Locator, text: string) {
  await input.fill(text);
  await input.press("Enter");
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
  await waitForIdle(page);
});

test("mover uma janela pelo canto: a distância, o tamanho e o tipo (E8, FR-064, FR-065)", async ({
  page,
}) => {
  await select(page, WINDOW);
  const gap = gapField(page);
  // O canto é citado pelo nome da parede, sem coordenadas nem "início da parede".
  await expect(gap).toHaveValue("1,40");
  await expect(panel(page)).not.toContainText(/início da parede|coordenad/i);
  const width = await field(page, "Largura").inputValue();
  const before = await imageOfScene(canvas(page));

  await apply(gap, "1,50");
  await expect(gap).toHaveValue("1,50");
  await expect(field(page, "Largura")).toHaveValue(width);
  await waitForIdle(page);
  expect(
    await isSameScene(page, before, await imageOfScene(canvas(page))),
  ).toBe(false);
  await expect(
    announced(page).filter({ hasText: "Mudança aplicada." }),
  ).toContainText("ainda não foi revisada");

  await undoButton(page).click();
  await expect(gap).toHaveValue("1,40");
});

test("a distância do chão é só da janela, e a janela não passa da parede (E5)", async ({
  page,
}) => {
  await select(page, WINDOW);
  const elevation = field(page, "Distância do chão");
  await apply(elevation, "1,00");
  await expect(elevation).toHaveValue("1,00");
  // O botão some quando a alteração termina: o próximo valor só vale depois disso, e o gerador da cena pode chegar na hora.
  await expect(page.getByRole("button", { name: "Aplicar" })).toHaveCount(0);
  await expect(panel(page).getByRole("alert")).toHaveCount(0);

  // 1,60 + 1,20 de altura chega a 2,80, acima das paredes de 2,70.
  await elevation.fill("1,60");
  await elevation.press("Enter");
  const alert = panel(page).getByRole("alert");
  await expect(alert).toContainText("Nada foi alterado.");
  await expect(elevation).toHaveValue("1,60");
  await elevation.press("Escape");
  await expect(elevation).toHaveValue("1,00");

  // Porta e passagem ficam na base da parede: não há campo para isso.
  for (const name of [DOOR, PASSAGE]) {
    await select(page, name);
    await expect(field(page, "Distância do chão")).toHaveCount(0);
  }
});

test("levar a porta do quarto ao trecho da cozinha e da lavanderia é recusado, e nada muda (E5, P-26, EC-55)", async ({
  page,
}) => {
  await select(page, DOOR);
  const gap = gapField(page);
  await expect(gap).toHaveValue("0,50");
  await waitForIdle(page);
  const before = await imageOfScene(canvas(page));
  await gap.fill("5,00");
  await gap.press("Enter");
  await expect(panel(page).getByRole("alert")).toHaveText(
    `${DOOR} passaria a ligar outros ambientes. Nada foi alterado.`,
  );
  await expect(gap).toHaveAttribute("aria-invalid", "true");
  await expect(gap).toHaveValue("5,00");
  await expect(undoButton(page)).toBeDisabled();
  await gap.press("Escape");
  await gap.blur();
  await waitForIdle(page);
  expect(
    await isSameScene(page, before, await imageOfScene(canvas(page))),
  ).toBe(true);
});

test("renomear um ambiente: lista, painel, cena e histórico, sem refazer a cena (FR-100, FR-101)", async ({
  page,
}) => {
  await select(page, "Quarto");
  const name = nameField(page, "Nome do ambiente");
  await expect(name).toHaveValue("Quarto");
  const buffers = (await readProbe(page)).resources.deleted.Buffer;

  await apply(name, "Suíte");
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(
    "Suíte",
  );
  await expect(item(page, "Suíte")).toBeVisible();
  await expect(
    region(page, "Casa em 3D")
      .locator("[aria-hidden=true]")
      .getByText("Suíte", { exact: true }),
  ).toBeVisible();
  await expect(
    announced(page).filter({ hasText: "Nome alterado." }),
  ).toHaveCount(1);
  // Um nome não muda o desenho: a cena é a mesma, sem malhas novas.
  await waitForIdle(page);
  expect((await readProbe(page)).resources.deleted.Buffer).toBe(buffers);
  await expect(undoButton(page)).toHaveAccessibleName(
    "Desfazer: nome do ambiente Quarto",
  );

  await undoButton(page).click();
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(
    "Quarto",
  );
  await expect(name).toHaveValue("Quarto");
});

test("nomes inválidos são recusados com o motivo, e nomes repetidos são aceitos (EC-12)", async ({
  page,
}) => {
  await select(page, "Quarto");
  const name = nameField(page, "Nome do ambiente");
  for (const text of ["", "   ", "a".repeat(101)]) {
    await name.fill(text);
    await name.press("Enter");
    await expect(panel(page).getByRole("alert")).toHaveText(
      "Digite um nome de 1 a 100 caracteres. Nada foi alterado.",
    );
    await expect(name).toHaveAttribute("aria-invalid", "true");
    await expect(name).toHaveValue(text);
  }
  await expect(undoButton(page)).toBeDisabled();

  await apply(name, "Cozinha");
  await expect(panel(page).getByRole("alert")).toHaveCount(0);
  await expect(
    list(page).getByRole("button", { name: /^Cozinha/ }),
  ).not.toHaveCount(0);
  await expect(undoButton(page)).toBeEnabled();
});

test("o nome do projeto: editável, com 'Casa de exemplo' sempre ao lado, e desfeito pela tela (FR-015, FR-109)", async ({
  page,
}) => {
  const heading = page.getByRole("heading", { level: 1, name: BAR });
  const name = nameField(page, "Nome do projeto");
  const original = await name.inputValue();
  expect(original).not.toBe("");
  await expect(heading).toBeVisible();

  await apply(name, "Reforma da casa");
  await expect(name).toHaveValue("Reforma da casa");
  await expect(heading).toBeVisible();
  await expect(undoButton(page)).toHaveAccessibleName(
    "Desfazer: nome do projeto",
  );

  // O mesmo nome não é passo; um nome inválido é recusado.
  await apply(name, "Reforma da casa");
  await name.fill("  ");
  await name.press("Enter");
  await expect(
    page.getByRole("alert").filter({ hasText: "1 a 100" }),
  ).toBeVisible();
  await name.press("Escape");

  await undoButton(page).click();
  await expect(name).toHaveValue(original);
  await expect(undoButton(page)).toBeDisabled();
  await expect(heading).toBeVisible();
});

test("um nome com marcação é só texto, em todas as regiões (SEC-006)", async ({
  page,
}) => {
  await select(page, "Quarto");
  await apply(nameField(page, "Nome do ambiente"), MARKUP);
  await apply(nameField(page, "Nome do projeto"), MARKUP);

  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(
    MARKUP,
  );
  await expect(item(page, MARKUP)).toBeVisible();
  await expect(
    region(page, "Casa em 3D")
      .locator("[aria-hidden=true]")
      .getByText(MARKUP, { exact: true }),
  ).toBeVisible();
  await expect(nameField(page, "Nome do projeto")).toHaveValue(MARKUP);
  await expect(
    page.getByRole("textbox", { name: "Nome do ambiente" }),
  ).toHaveValue(MARKUP);

  // Nada virou elemento, e nenhum código rodou.
  await expect(page.locator('main b, img[src="x"]')).toHaveCount(0);
  expect(await page.title()).not.toBe("x");
});
