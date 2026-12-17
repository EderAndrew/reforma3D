import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";

import { forbiddenWordsIn } from "../features/house-viewer/review-texts";

import { expect, test } from "./fixtures";
import { instrumentWebGL, waitForIdle } from "./webgl-probe";

/**
 * O editor só com o teclado, com leitor de tela e sem a cena (SPEC-004, US-010, NFR-003, SC-013, SC-030, FR-085, EC-51,
 * V16), na Fixture F. O fluxo vai de selecionar a refazer sem mouse: o foco é levado a cada controle por `Tab`, e a
 * ação é feita por `Enter` ou `Espaço`. Cada tela nova passa pelo axe e pelo vocabulário da tela.
 */
const region = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const panel = (page: Page) => region(page, "Elemento selecionado");
const list = (page: Page) => region(page, "Elementos da casa");
const scene = (page: Page) => region(page, "Casa em 3D");
const announced = (page: Page) => page.locator('[role="status"]');
const dialog = (page: Page) => page.getByRole("dialog");

const MIDDLE = "Parede entre Sala de estar / Cozinha e Quarto / Lavanderia";
const NO_WEBGL = "Seu navegador ou dispositivo não suporta a visualização 3D.";

const undoButton = (page: Page) =>
  page.getByRole("button", { name: /^Desfazer/ });
const redoButton = (page: Page) =>
  page.getByRole("button", { name: /^Refazer/ });
const nameField = (page: Page) =>
  page.getByRole("textbox", { name: "Nome do projeto" });
const field = (page: Page, label: string) =>
  panel(page).getByRole("textbox", { name: new RegExp(`^${label},`) });

/** Simula um navegador sem WebGL 2. */
function disableWebGL2() {
  type GetContext = (
    this: HTMLCanvasElement,
    ...args: unknown[]
  ) => RenderingContext | null;
  const original = Reflect.get(
    HTMLCanvasElement.prototype,
    "getContext",
  ) as GetContext;
  HTMLCanvasElement.prototype.getContext = function (
    this: HTMLCanvasElement,
    ...args: unknown[]
  ) {
    if (args[0] === "webgl2") return null;
    return original.apply(this, args);
  } as typeof HTMLCanvasElement.prototype.getContext;
}

/** Leva o foco ao controle só com `Tab`, e falha se ele não estiver no caminho (WCAG 2.1.1). */
async function tabTo(page: Page, target: Locator, limit = 120) {
  const handle = await target.elementHandle();
  for (let step = 0; step < limit; step += 1) {
    const reached = await handle.evaluate(
      (element) => element === document.activeElement,
    );
    if (reached) {
      await expectVisibleFocus(page);
      return;
    }
    await page.keyboard.press("Tab");
  }
  throw new Error(
    `O foco não chegou ao controle em ${String(limit)} passos de Tab.`,
  );
}

/** O foco aparece: o elemento tem contorno ou sombra de foco, e está dentro da janela (WCAG 2.4.7, 2.4.11). */
async function expectVisibleFocus(page: Page) {
  const outline = await page.evaluate(() => {
    const active = document.activeElement;
    if (!active || active === document.body) return null;
    const style = getComputedStyle(active);
    const box = active.getBoundingClientRect();
    return {
      shown:
        (style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0) ||
        style.boxShadow !== "none",
      inside: box.bottom > 0 && box.top < window.innerHeight,
    };
  });
  expect(outline, "o foco precisa estar em um controle").not.toBeNull();
  expect(outline?.shown, "foco visível").toBe(true);
  expect(outline?.inside, "foco dentro da janela").toBe(true);
}

/** Uma tela sem violação do axe nem palavra proibida (contracts/ui-editor.md § Nunca, SC-030). */
async function expectClean(page: Page) {
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  const text = await page.evaluate(() => document.body.innerText);
  expect(forbiddenWordsIn(text)).toEqual([]);
  // Nomes acessíveis também entram no vocabulário.
  const names = await page.evaluate(() =>
    [...document.querySelectorAll("[aria-label]")]
      .map((element) => element.getAttribute("aria-label") ?? "")
      .join("\n"),
  );
  expect(forbiddenWordsIn(names)).toEqual([]);
}

/** Seleciona pelo item da lista, só com o teclado. */
async function selectByKeyboard(page: Page, name: string) {
  const item = list(page).getByRole("button", { name, exact: true }).first();
  await tabTo(page, item);
  await page.keyboard.press("Enter");
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(name);
  // O foco não sai da lista (FR-023).
  await expect(item).toBeFocused();
}

async function open(page: Page, { withScene }: { withScene: boolean }) {
  if (withScene) await page.addInitScript(instrumentWebGL);
  else await page.addInitScript(disableWebGL2);
  await page.goto("/visualizacao");
  await expect(nameField(page)).toBeVisible({ timeout: 15_000 });
  if (withScene) {
    await expect(scene(page).locator("canvas")).toBeVisible({
      timeout: 15_000,
    });
    await waitForIdle(page);
  } else {
    await expect(scene(page).getByRole("alert")).toContainText(NO_WEBGL, {
      timeout: 15_000,
    });
    await expect(scene(page).locator("canvas")).toHaveCount(0);
  }
}

/** Digita no campo em foco e aplica com `Enter`, sem tirar o foco dele (FR-050). */
async function typeAndApply(page: Page, input: Locator, text: string) {
  await tabTo(page, input);
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type(text);
  await page.keyboard.press("Enter");
  await expect(input).toHaveValue(text);
  await expect(input).toBeFocused();
}

for (const withScene of [true, false]) {
  test.describe(withScene ? "com a cena 3D" : "sem WebGL", () => {
    test.beforeEach(async ({ page }) => {
      await open(page, { withScene });
    });

    test("do selecionar ao refazer, só com o teclado, com foco visível e um só anúncio (US-010, SC-013)", async ({
      page,
    }) => {
      test.slow();
      await expectClean(page);

      // 1. Selecionar uma parede pela lista.
      await selectByKeyboard(page, MIDDLE);
      await expect(
        announced(page).filter({ hasText: "selecionado" }),
      ).toHaveText(`${MIDDLE}, selecionado`);
      await expectClean(page);

      // 2. Mudar a altura. O resultado é anunciado uma vez, e o foco fica no campo.
      const height = field(page, "Altura");
      await typeAndApply(page, height, "3,00");
      await expect(
        announced(page).filter({ hasText: "Mudança aplicada." }),
      ).toHaveCount(1);
      await expectClean(page);

      // 3. Uma recusa é anunciada e continua ligada ao campo, com o foco nele.
      await tabTo(page, height);
      await page.keyboard.press("ControlOrMeta+A");
      await page.keyboard.type("99");
      await page.keyboard.press("Enter");
      const alert = panel(page).getByRole("alert").first();
      await expect(alert).toContainText("Nada foi alterado.");
      await expect(height).toHaveAttribute("aria-invalid", "true");
      await expect(height).toBeFocused();
      await expectClean(page);
      // `Esc` descarta o valor digitado.
      await page.keyboard.press("Escape");
      await expect(height).toHaveValue("3,00");

      // 4. Pintar um lado da parede, com as setas e o `Espaço` ou `Enter`.
      const side = list(page)
        .getByRole("button", { name: new RegExp(`^${MIDDLE}, lado: Quarto`) })
        .first();
      await tabTo(page, side);
      await page.keyboard.press("Enter");
      const swatch = panel(page)
        .getByRole("group", { name: "Cor deste lado", exact: true })
        .getByRole("button", { name: /^Azul claro,/ });
      await tabTo(page, swatch);
      await page.keyboard.press("Space");
      await expect(swatch).toHaveAttribute("aria-pressed", "true");
      await expect(swatch).toBeFocused();
      await expectClean(page);

      // 5. Desfazer e refazer, pelos botões e depois pelos atalhos.
      await tabTo(page, undoButton(page));
      await expect(undoButton(page)).toHaveAccessibleName(/^Desfazer: cor/);
      await page.keyboard.press("Enter");
      await expect(swatch).toHaveAttribute("aria-pressed", "false");
      await expect(redoButton(page)).toBeEnabled();
      await tabTo(page, redoButton(page));
      await page.keyboard.press("Enter");
      await expect(swatch).toHaveAttribute("aria-pressed", "true");

      // Fora de um campo de texto, os atalhos valem.
      await page.locator("body").press("Escape");
      await page.keyboard.press("ControlOrMeta+Z");
      await expect(
        announced(page).filter({ hasText: "Desfeito:" }),
      ).toBeVisible();
      await page.keyboard.press("ControlOrMeta+Shift+Z");
      await expect(
        announced(page).filter({ hasText: "Refeito:" }),
      ).toBeVisible();
      await expectClean(page);

      // O texto da altura segue o que foi aplicado, com ou sem a cena.
      await selectByKeyboard(page, MIDDLE);
      await expect(field(page, "Altura")).toHaveValue("3,00");
      await expect(undoButton(page)).toHaveAccessibleName(
        /^Desfazer: cor de Parede entre Sala de estar/,
      );
    });

    test("cada janela devolve o foco ao controle que a abriu, e `Esc` é a saída segura", async ({
      page,
    }) => {
      // Valor pendente: "Aplicar a mudança?", aberta ao trocar de elemento com um valor digitado.
      await selectByKeyboard(page, MIDDLE);
      const height = field(page, "Altura");
      await tabTo(page, height);
      await page.keyboard.press("ControlOrMeta+A");
      await page.keyboard.type("2,90");
      const other = list(page)
        .getByRole("button", { name: "Parede externa (Sala de estar, Quarto)" })
        .first();
      await tabTo(page, other);
      await page.keyboard.press("Enter");
      await expect(dialog(page)).toBeVisible();
      await expect(
        dialog(page).getByRole("heading", { name: "Aplicar a mudança?" }),
      ).toBeVisible();
      // "Continuar editando" recebe o foco, e é o `Esc`.
      await expect(
        dialog(page).getByRole("button", { name: "Continuar editando" }),
      ).toBeFocused();
      await expectClean(page);
      await page.keyboard.press("Escape");
      await expect(dialog(page)).toHaveCount(0);
      // O foco volta ao controle que abriu a janela, e o valor digitado continua no campo.
      await expect(other).toBeFocused();
      await expect(height).toHaveValue("2,90");
      await tabTo(page, height);
      await page.keyboard.press("Escape");
      await expect(height).toHaveValue("2,70");

      // O menu "Arquivo": "Voltar ao exemplo original" pede confirmação, com o foco em "Cancelar".
      const menu = page.getByText("Arquivo", { exact: true });
      await tabTo(page, menu);
      await page.keyboard.press("Enter");
      const restore = page.getByRole("button", {
        name: "Voltar ao exemplo original",
      });
      await tabTo(page, restore);
      await page.keyboard.press("Enter");
      await expect(dialog(page)).toBeVisible();
      await expect(
        dialog(page).getByRole("button", { name: "Cancelar" }),
      ).toBeFocused();
      await expectClean(page);
      await page.keyboard.press("Escape");
      await expect(dialog(page)).toHaveCount(0);
      // O foco volta ao botão "Arquivo", que abriu o caminho, e nunca ao começo da página.
      await expect(menu).toBeFocused();
    });

    test("a edição continua conferindo a casa, com ou sem a cena (FR-085, EC-51)", async ({
      page,
    }) => {
      await selectByKeyboard(page, MIDDLE);
      const thickness = field(page, "Espessura");
      // Uma faixa fora do aceito é recusada com o texto, e nada muda.
      await tabTo(page, thickness);
      await page.keyboard.press("ControlOrMeta+A");
      await page.keyboard.type("5");
      await page.keyboard.press("Enter");
      await expect(panel(page).getByRole("alert").first()).toContainText(
        "Nada foi alterado.",
      );
      await expect(undoButton(page)).toBeDisabled();
      await page.keyboard.press("Escape");

      // Uma mudança aceita atualiza o texto das medidas e entra no histórico.
      await typeAndApply(page, thickness, "0,20");
      await expect(undoButton(page)).toBeEnabled();
      await expect(
        announced(page).filter({ hasText: "Mudança aplicada." }),
      ).toHaveCount(1);
      await expectClean(page);
    });
  });
}

test.describe("movimento reduzido", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("nada anima, e o fluxo funciona do mesmo jeito (WCAG 2.3.3)", async ({
    page,
  }) => {
    await open(page, { withScene: true });
    const animated = await page.evaluate(() =>
      document
        .getAnimations()
        .filter((animation) => animation.playState === "running")
        .map((animation) => animation.id || animation.constructor.name),
    );
    expect(animated).toEqual([]);

    await selectByKeyboard(page, MIDDLE);
    await typeAndApply(page, field(page, "Altura"), "2,80");
    await expect(undoButton(page)).toBeEnabled();
    await expectClean(page);
  });
});
