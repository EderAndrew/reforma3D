import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";

import { forbiddenWordsIn } from "../features/house-viewer/review-texts";

import { expect, test } from "./fixtures";
import { instrumentWebGL, waitForIdle } from "./webgl-probe";

/**
 * O editor em 360 px, por toque (SPEC-004, NFR-004, SC-025, V16), na Fixture F: ver, selecionar pela lista, pintar, mudar
 * uma medida, ler o erro e desfazer, sem rolagem lateral e com o campo em uso à vista. Todo gesto é um toque.
 */
const NARROW = { width: 360, height: 740 };
/** Um teclado de aparelho cobre mais ou menos metade desta altura. */
const KEYBOARD = 300;

test.use({ viewport: NARROW, hasTouch: true, isMobile: true });

const region = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const panel = (page: Page) => region(page, "Elemento selecionado");
const list = (page: Page) => region(page, "Elementos da casa");
const canvas = (page: Page) => region(page, "Casa em 3D").locator("canvas");
const field = (page: Page, label: string) =>
  panel(page).getByRole("textbox", { name: new RegExp(`^${label},`) });
const undoButton = (page: Page) =>
  page.getByRole("button", { name: /^Desfazer/ });

const MIDDLE = "Parede entre Sala de estar / Cozinha e Quarto / Lavanderia";

/** A página não rola para o lado (WCAG 1.4.10). */
async function expectNoSidewaysScroll(page: Page) {
  const { scroll, client } = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }));
  expect(scroll).toBeLessThanOrEqual(client);
}

/** O alvo de toque tem ao menos 24 por 24 px (WCAG 2.5.8), medido no que a pessoa toca. */
async function expectTargetSize(target: Locator) {
  const box = await target.boundingBox();
  expect(box?.width ?? 0).toBeGreaterThanOrEqual(24);
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(24);
}

/** O campo está inteiro dentro da janela, depois de levado à vista (NFR-004). A faixa do teclado é conferida no teste seguinte. */
async function expectInWindow(page: Page, target: Locator) {
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  expect(box).not.toBeNull();
  expect(box?.y ?? -1).toBeGreaterThanOrEqual(0);
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(NARROW.height);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
  await waitForIdle(page);
});

test("ver, selecionar pela lista, pintar, mudar uma medida, ler o erro e desfazer, só por toque (NFR-004, SC-025)", async ({
  page,
}) => {
  test.slow();
  await expectNoSidewaysScroll(page);

  // Ver: a cena cabe na largura, e a barra tem o nome e a situação.
  const sceneBox = await canvas(page).boundingBox();
  expect(sceneBox?.width ?? 0).toBeGreaterThan(0);
  expect(sceneBox?.width ?? 0).toBeLessThanOrEqual(NARROW.width);
  await expect(
    page.getByRole("textbox", { name: "Nome do projeto" }),
  ).toBeVisible();

  // Selecionar pela lista.
  const item = list(page)
    .getByRole("button", { name: MIDDLE, exact: true })
    .first();
  await item.scrollIntoViewIfNeeded();
  await expectTargetSize(item);
  await item.tap();
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(
    MIDDLE,
  );
  await expectNoSidewaysScroll(page);

  // Pintar um lado.
  const side = list(page)
    .getByRole("button", { name: new RegExp(`^${MIDDLE}, lado: Quarto`) })
    .first();
  await side.scrollIntoViewIfNeeded();
  await side.tap();
  const swatch = panel(page)
    .getByRole("group", { name: "Cor deste lado", exact: true })
    .getByRole("button", { name: /^Azul claro,/ });
  await swatch.scrollIntoViewIfNeeded();
  await expectTargetSize(swatch);
  await swatch.tap();
  await expect(swatch).toHaveAttribute("aria-pressed", "true");
  await expectNoSidewaysScroll(page);

  // Mudar uma medida: o campo em uso fica à vista.
  await item.scrollIntoViewIfNeeded();
  await item.tap();
  const height = field(page, "Altura");
  await height.scrollIntoViewIfNeeded();
  await height.tap();
  await expect(height).toBeFocused();
  await expectInWindow(page, height);
  await height.fill("3,00");
  await height.press("Enter");
  await expect(height).toHaveValue("3,00");
  // O aviso vem quando a alteração termina: o próximo valor só vale depois disso, e o gerador da cena pode chegar na hora.
  await expect(
    page.getByRole("status").filter({ hasText: "Mudança aplicada." }),
  ).toHaveCount(1);
  await expectNoSidewaysScroll(page);

  // Ler o erro: está ligado ao campo, à vista, e o foco continua nele.
  await height.fill("99");
  await height.press("Enter");
  const alert = panel(page).getByRole("alert").first();
  await expect(alert).toContainText("Nada foi alterado.");
  await expect(height).toHaveAttribute("aria-invalid", "true");
  await expect(height).toBeFocused();
  const alertBox = await alert.boundingBox();
  expect(alertBox?.x ?? -1).toBeGreaterThanOrEqual(0);
  expect((alertBox?.x ?? 0) + (alertBox?.width ?? 0)).toBeLessThanOrEqual(
    NARROW.width,
  );
  await expectNoSidewaysScroll(page);
  await height.press("Escape");
  await expect(height).toHaveValue("3,00");

  // Desfazer: o botão tem alvo de toque, e os dois passos se desfazem.
  await undoButton(page).scrollIntoViewIfNeeded();
  await expectTargetSize(undoButton(page));
  await undoButton(page).tap();
  await expect(height).toHaveValue("2,70");
  await undoButton(page).tap();
  await expect(undoButton(page)).toBeDisabled();
  await expectNoSidewaysScroll(page);

  // A tela de cada passo é acessível e sem palavra proibida.
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(
    forbiddenWordsIn(await page.evaluate(() => document.body.innerText)),
  ).toEqual([]);
});

test("com o teclado do aparelho aberto, o campo em uso continua à vista (NFR-004)", async ({
  page,
}) => {
  await list(page)
    .getByRole("button", { name: MIDDLE, exact: true })
    .first()
    .tap();
  const thickness = field(page, "Espessura");
  await thickness.tap();
  await expect(thickness).toBeFocused();
  // O teclado do aparelho encolhe a janela visível: a página faz o campo ficar dentro da faixa que sobra.
  await page.setViewportSize({
    width: NARROW.width,
    height: NARROW.height - KEYBOARD,
  });
  await thickness.scrollIntoViewIfNeeded();
  const box = await thickness.boundingBox();
  expect(box?.y ?? -1).toBeGreaterThanOrEqual(0);
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(
    NARROW.height - KEYBOARD,
  );
  await expectNoSidewaysScroll(page);
});

test("a barra, o menu Arquivo e as janelas cabem em 360 px", async ({
  page,
}) => {
  await page.getByText("Arquivo", { exact: true }).tap();
  await expect(
    page.getByRole("button", { name: "Exportar para arquivo" }),
  ).toBeVisible();
  await expectNoSidewaysScroll(page);
  await page.getByRole("button", { name: "Voltar ao exemplo original" }).tap();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const box = await dialog.boundingBox();
  expect(box?.x ?? -1).toBeGreaterThanOrEqual(0);
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(NARROW.width);
  await expectNoSidewaysScroll(page);
  await dialog.getByRole("button", { name: "Cancelar" }).tap();
  await expect(dialog).toHaveCount(0);
});
