import type { Locator, Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import {
  imageOfScene,
  instrumentWebGL,
  isSameScene,
  waitForIdle,
} from "./webgl-probe";

/**
 * Desfazer e refazer em `/visualizacao` (SPEC-004, US-006, FR-110 a FR-117, EC-43 a EC-45, EC-59), na Fixture F. Tudo é
 * feito pela tela: botões, atalhos e a janela de escolha do valor pendente.
 */
const region = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const canvas = (page: Page) => region(page, "Casa em 3D").locator("canvas");
const panel = (page: Page) => region(page, "Elemento selecionado");
const list = (page: Page) => region(page, "Elementos da casa");
const item = (page: Page, name: string) =>
  list(page).getByRole("button", { name, exact: true }).first();

const MIDDLE = "Parede entre Sala de estar / Cozinha e Quarto / Lavanderia";
const MIDDLE_LOWERED =
  "parede entre Sala de estar / Cozinha e Quarto / Lavanderia";

const select = async (page: Page, name: string) => {
  await item(page, name).click();
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(name);
};
const field = (page: Page, label: string) =>
  panel(page).getByRole("textbox", { name: new RegExp(`^${label},`) });
const announced = (page: Page) => page.locator('[role="status"]');

/** Os botões: o nome acessível diz o passo (FR-117), e sem passos o botão fica desabilitado. */
const undoButton = (page: Page) =>
  page.getByRole("button", { name: /^Desfazer/ });
const redoButton = (page: Page) =>
  page.getByRole("button", { name: /^Refazer/ });

async function apply(input: Locator, text: string) {
  await input.fill(text);
  await input.press("Enter");
  await expect(input).toHaveValue(text);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
  await waitForIdle(page);
});

test("sem passos, os dois botões estão desabilitados", async ({ page }) => {
  await expect(undoButton(page)).toHaveAccessibleName("Desfazer");
  await expect(undoButton(page)).toBeDisabled();
  await expect(redoButton(page)).toHaveAccessibleName("Refazer");
  await expect(redoButton(page)).toBeDisabled();
});

test("ordem inversa, refazer e descarte depois de uma nova alteração (US-006, FR-112)", async ({
  page,
}) => {
  await select(page, MIDDLE);
  const height = field(page, "Altura");
  const thickness = field(page, "Espessura");
  const startHeight = await height.inputValue();
  const startThickness = await thickness.inputValue();
  const start = await imageOfScene(canvas(page));

  await apply(height, "3,00");
  // Uma alteração pedida antes de a anterior terminar é recusada, com aviso (EC-31).
  await expect(undoButton(page)).toHaveAccessibleName(
    `Desfazer: altura da ${MIDDLE_LOWERED}`,
  );
  await apply(thickness, "0,20");
  await expect(undoButton(page)).toHaveAccessibleName(
    `Desfazer: espessura da ${MIDDLE_LOWERED}`,
  );
  await expect(undoButton(page)).toBeEnabled();
  await expect(redoButton(page)).toBeDisabled();

  // O último passo sai primeiro, e a seleção continua com os valores restaurados (EC-43).
  await undoButton(page).click();
  await expect(thickness).toHaveValue(startThickness);
  await expect(height).toHaveValue("3,00");
  await expect(panel(page)).toBeVisible();
  await expect(undoButton(page)).toHaveAccessibleName(
    `Desfazer: altura da ${MIDDLE_LOWERED}`,
  );
  await expect(redoButton(page)).toHaveAccessibleName(
    `Refazer: espessura da ${MIDDLE_LOWERED}`,
  );
  await expect(announced(page).filter({ hasText: "Desfeito:" })).toHaveText(
    `Desfeito: espessura da ${MIDDLE_LOWERED}`,
  );

  await undoButton(page).click();
  await expect(height).toHaveValue(startHeight);
  await expect(undoButton(page)).toBeDisabled();
  await waitForIdle(page);
  expect(await isSameScene(page, start, await imageOfScene(canvas(page)))).toBe(
    true,
  );

  // Refazer volta na mesma ordem.
  await redoButton(page).click();
  await expect(height).toHaveValue("3,00");
  await redoButton(page).click();
  await expect(thickness).toHaveValue("0,20");
  await expect(redoButton(page)).toBeDisabled();
  await expect(announced(page).filter({ hasText: "Refeito:" })).toHaveText(
    `Refeito: espessura da ${MIDDLE_LOWERED}`,
  );

  // Uma nova alteração depois de desfazer descarta o que havia para refazer.
  await undoButton(page).click();
  await expect(redoButton(page)).toBeEnabled();
  await apply(height, "2,90");
  await expect(redoButton(page)).toBeDisabled();
  await expect(thickness).toHaveValue(startThickness);
});

test("câmera e modo ficam fora do histórico (FR-113)", async ({ page }) => {
  await select(page, MIDDLE);
  await apply(field(page, "Altura"), "3,00");
  await expect(undoButton(page)).toBeEnabled();

  await page.getByRole("radio", { name: "Vista superior" }).click();
  await page.getByRole("button", { name: "Mover para a esquerda" }).click();
  // Mudar o modo ou mover a câmera não cria passo, nem muda o nome do botão.
  await expect(undoButton(page)).toHaveAccessibleName(
    `Desfazer: altura da ${MIDDLE_LOWERED}`,
  );

  await undoButton(page).click();
  await expect(field(page, "Altura")).not.toHaveValue("3,00");
  await expect(
    page.getByRole("radio", { name: "Vista superior" }),
  ).toBeChecked();
  await expect(undoButton(page)).toBeDisabled();
});

test("uma confirmação é desfeita sozinha, e volta com o passo (EC-59)", async ({
  page,
}) => {
  await select(page, MIDDLE);
  await apply(field(page, "Altura"), "3,00");
  const review = panel(page).getByRole("button", {
    name: "Marcar como revisada",
  });
  await expect(review).toHaveCount(1);
  await review.click();
  await expect(review).toHaveCount(0);

  await undoButton(page).click();
  // Só a revisão sai: a altura continua a digitada.
  await expect(review).toHaveCount(1);
  await expect(field(page, "Altura")).toHaveValue("3,00");

  await redoButton(page).click();
  await expect(review).toHaveCount(0);
  await expect(field(page, "Altura")).toHaveValue("3,00");
});

test("valor pendente e o botão de desfazer: a pessoa escolhe antes, e nada é desfeito sem novo pedido (EC-44)", async ({
  page,
}) => {
  await select(page, MIDDLE);
  const height = field(page, "Altura");
  const thickness = field(page, "Espessura");
  const startThickness = await thickness.inputValue();
  await apply(height, "3,00");
  await thickness.fill("0,20");
  const dialog = page.getByRole("dialog");

  // Continuar editando: nada muda.
  await undoButton(page).click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Continuar editando" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(thickness).toHaveValue("0,20");
  await expect(height).toHaveValue("3,00");

  // Aplicar: o valor vira a alteração mais recente, e nada é desfeito.
  await undoButton(page).click();
  await dialog.getByRole("button", { name: "Aplicar" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(thickness).toHaveValue("0,20");
  await expect(height).toHaveValue("3,00");
  await expect(undoButton(page)).toHaveAccessibleName(
    `Desfazer: espessura da ${MIDDLE_LOWERED}`,
  );

  // Descartar: o valor se perde e a ação acontece.
  await thickness.fill("0,30");
  await undoButton(page).click();
  await dialog.getByRole("button", { name: "Descartar" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(thickness).toHaveValue(startThickness);
  await expect(height).toHaveValue("3,00");
});

test("atalhos: valem fora de um campo e, dentro dele, são do texto (EC-45)", async ({
  page,
}) => {
  await select(page, MIDDLE);
  const height = field(page, "Altura");
  const startHeight = await height.inputValue();
  await apply(height, "3,00");

  // Dentro do campo, o atalho é do texto: o histórico não se mexe.
  await height.focus();
  await page.keyboard.press("ControlOrMeta+z");
  await expect(undoButton(page)).toBeEnabled();
  await expect(redoButton(page)).toBeDisabled();
  // O texto do campo pode ter mudado, mas é só um valor digitado: Esc o descarta e volta ao aplicado.
  await height.press("Escape");
  await expect(height).toHaveValue("3,00");

  // Fora de um campo, desfaz, e com Shift refaz.
  await item(page, MIDDLE).focus();
  await page.keyboard.press("ControlOrMeta+z");
  await expect(height).toHaveValue(startHeight);
  await expect(redoButton(page)).toBeEnabled();
  await page.keyboard.press("ControlOrMeta+Shift+z");
  await expect(height).toHaveValue("3,00");
  await expect(redoButton(page)).toBeDisabled();
});
