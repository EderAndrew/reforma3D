import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import {
  imageOfScene,
  instrumentWebGL,
  isSameScene,
  readProbe,
  waitForIdle,
} from "./webgl-probe";

/**
 * Cor e nome de um objeto em `/visualizacao` (SPEC-005, US-008, FR-036, FR-110 a FR-112, SEC-005, SEC-006, EC-48), na
 * Casa F. Cada teste insere o próprio objeto. O que o teste lê vem da tela.
 */
const region = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const canvas = (page: Page) => region(page, "Casa em 3D").locator("canvas");
const panel = (page: Page) => region(page, "Elemento selecionado");
const list = (page: Page) => region(page, "Elementos da casa");
const status = (page: Page) => page.locator("[data-save-status]");
const undo = (page: Page) => page.getByRole("button", { name: /^Desfazer/ });
const announced = (page: Page, text: string | RegExp) =>
  page.getByRole("status").filter({ hasText: text });
const nameField = (page: Page) =>
  panel(page).getByRole("textbox", { name: "Nome do objeto" });
const codeField = (page: Page) =>
  panel(page).getByRole("textbox", { name: "Código da cor" });
const swatch = (page: Page, name: string) =>
  panel(page).getByRole("button", { name: new RegExp(`^${name},`) });
const currentColor = (page: Page) => panel(page).getByTestId("color-now");
const SAVED = "Salvo neste navegador";

async function insert(page: Page, type: string) {
  await list(page)
    .getByRole("button", { name: "Sala de estar", exact: true })
    .first()
    .click();
  const add = page.getByRole("button", {
    name: "Adicionar objeto",
    exact: true,
  });
  await add.focus();
  await page.keyboard.press("Enter");
  await region(page, "Catálogo de objetos")
    .getByRole("button", { name: `Inserir ${type}`, exact: true })
    .click();
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(type);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
  await waitForIdle(page);
});

test("pintar com a paleta e com um código, voltar à cor padrão e renomear, sem mexer na forma (US-008 cenários 1 e 2, FR-036, FR-110, FR-112)", async ({
  page,
}) => {
  await insert(page, "Sofá");
  await expect(currentColor(page)).toContainText("Cor padrão do tipo");
  await waitForIdle(page);
  const before = await imageOfScene(canvas(page));
  await swatch(page, "Azul petróleo").click();
  await expect(swatch(page, "Azul petróleo")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(currentColor(page)).toContainText("Azul petróleo, #3f6e7a");
  await expect(announced(page, "Sofá, cor: Azul petróleo")).toHaveCount(1);
  await expect(undo(page)).toHaveAttribute("title", "Desfazer: cor de Sofá");
  await waitForIdle(page);
  const painted = await imageOfScene(canvas(page));
  expect(await isSameScene(page, before, painted)).toBe(false);

  // Cada alteração refaz o contorno do objeto escolhido, e isso custa alguns recursos. Pintar não pode custar mais
  // que girar, que também não refaz a forma: se refizesse a malha, o custo seria o da malha (FR-036).
  const created = async () => (await readProbe(page)).resources.created.Buffer;
  const beforePaint = await created();
  await swatch(page, "Terracota").click();
  await expect(currentColor(page)).toContainText("Terracota, #b86b4b");
  await waitForIdle(page);
  const paintCost = (await created()) - beforePaint;
  const beforeTurn = await created();
  await panel(page)
    .getByRole("button", { name: "Girar 90° para a esquerda" })
    .click();
  await waitForIdle(page);
  expect(paintCost).toBeLessThanOrEqual((await created()) - beforeTurn);
  await panel(page)
    .getByRole("button", { name: "Girar 90° para a direita" })
    .click();
  await waitForIdle(page);

  await codeField(page).fill("#C3D9E8");
  await codeField(page).press("Enter");
  await expect(currentColor(page)).toContainText("#c3d9e8");
  await expect(codeField(page)).toHaveValue("");

  await panel(page)
    .getByRole("button", { name: /^Cor padrão do tipo/ })
    .click();
  await expect(currentColor(page)).toContainText("Cor padrão do tipo");
  await expect(
    announced(page, /^Sofá voltou|Sofá, cor: Cor padrão/),
  ).toHaveCount(1);
  await waitForIdle(page);
  expect(
    await isSameScene(page, before, await imageOfScene(canvas(page))),
  ).toBe(true);

  await nameField(page).fill("Sofá da sala");
  await nameField(page).press("Enter");
  await expect(announced(page, "Nome alterado para Sofá da sala")).toHaveCount(
    1,
  );
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(
    "Sofá da sala",
  );
  await expect(
    list(page).getByRole("button", { name: /^Sofá da sala/ }),
  ).toBeVisible();

  await expect(status(page)).toHaveText(SAVED);
  await page.reload();
  await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
  await list(page)
    .getByRole("button", { name: /^Sofá da sala/ })
    .click();
  await expect(currentColor(page)).toContainText("Cor padrão do tipo");
});

test("código de cor inválido é recusado com o formato aceito, e nada muda (US-008 cenário 3, FR-111, SEC-005)", async ({
  page,
}) => {
  await insert(page, "Poltrona");
  for (const bad of ["azul", "#12345", "#gggggg", "red; x:y", "#fff"]) {
    await codeField(page).fill(bad);
    await codeField(page).press("Enter");
    await expect(panel(page).getByRole("alert")).toContainText(
      "Use um código como #c3d9e8.",
    );
    await expect(currentColor(page)).toContainText("Cor padrão do tipo");
  }
  // Nada entrou no histórico: o último passo continua sendo a inserção.
  await expect(undo(page)).toHaveAttribute(
    "title",
    "Desfazer: inserir Poltrona",
  );
});

test("nome com marcação aparece só como texto, e nome vazio ou de 101 caracteres é recusado (US-008 cenário 4, FR-112, SEC-006, EC-48)", async ({
  page,
}) => {
  await insert(page, "Sofá");
  await nameField(page).fill("<b>Sofá</b>");
  await nameField(page).press("Enter");
  const heading = panel(page).getByRole("heading", { level: 3 });
  await expect(heading).toHaveText("<b>Sofá</b>");
  expect(await heading.locator("b").count()).toBe(0);
  await expect(
    list(page).getByRole("button", { name: /^<b>Sofá<\/b>/ }),
  ).toBeVisible();

  for (const bad of ["", "   ", "x".repeat(101)]) {
    await nameField(page).fill(bad);
    await nameField(page).press("Enter");
    await expect(panel(page).getByRole("alert")).toContainText(
      "Digite um nome de 1 a 100 caracteres.",
    );
    await expect(heading).toHaveText("<b>Sofá</b>");
  }
  await nameField(page).press("Escape");
  await expect(nameField(page)).toHaveValue("<b>Sofá</b>");
});
