import { openHouse } from "@repo/editor/house";
import { writeHouse } from "@repo/editor/house-file";
import { furnishedHouse } from "@repo/furniture/fixtures";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { instrumentWebGL, waitForIdle } from "./webgl-probe";

/**
 * Remover um objeto em `/visualizacao` (SPEC-005, US-009 parte 1, FR-122, FR-123, SC-008, EC-54), na Casa F. O que o teste
 * lê vem da tela: a aplicação não expõe nada para os testes. O arraste ainda não existe, e por isso "Delete durante o
 * arraste" é coberto só pelo teste da regra (`delete-key.test.ts`), e o diálogo também.
 */
const region = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const canvas = (page: Page) => region(page, "Casa em 3D").locator("canvas");
const panel = (page: Page) => region(page, "Elemento selecionado");
const list = (page: Page) => region(page, "Elementos da casa");
const catalog = (page: Page) => region(page, "Catálogo de objetos");
const undo = (page: Page) => page.getByRole("button", { name: /^Desfazer/ });
const announced = (page: Page, text: string) =>
  page.getByRole("status").filter({ hasText: text });
const objectButton = (page: Page, name: string) =>
  list(page).getByRole("button", { name, exact: true });
const fact = (page: Page, label: string) =>
  panel(page).locator(`dt:text-is("${label}") + dd`);

function furnishedText(): string {
  const opened = openHouse(
    JSON.parse(JSON.stringify(referenceHouse.project)),
    undefined,
    furnishedHouse.objects.map(({ object }) => object),
  );
  if (!opened.ok) throw new Error(opened.reason);
  const written = writeHouse(opened.house);
  if (!written.ok) throw new Error("a casa não foi escrita");
  return written.text;
}

async function openFurnished(page: Page) {
  await page.getByText("Arquivo", { exact: true }).click();
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page
      .getByRole("button", { name: "Abrir projeto salvo em arquivo" })
      .click(),
  ]);
  await chooser.setFiles({
    name: "casa.json",
    mimeType: "application/octet-stream",
    buffer: Buffer.from(furnishedText(), "utf8"),
  });
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Substituir" }).click();
  await expect(dialog).toHaveCount(0);
  await waitForIdle(page);
}

/** Escolhe pela lista, só com o teclado: o foco fica no botão da lista. */
async function selectFromList(page: Page, text: string) {
  const button = objectButton(page, text);
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(text);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
  await waitForIdle(page);
  await openFurnished(page);
});

test("'Remover' tira só o objeto, anuncia, e desfazer o devolve com as mesmas propriedades (FR-122, FR-123, SC-008)", async ({
  page,
}) => {
  await selectFromList(page, "Geladeira");
  const room = await fact(page, "Ambiente:").textContent();
  const measures = await panel(page).getByRole("definition").allTextContents();
  const total = await list(page).getByRole("listitem").count();
  await expect(undo(page)).toBeDisabled();

  await panel(page)
    .getByRole("button", { name: /^Remover/ })
    .click();

  await expect(
    announced(page, "Geladeira removido. Use Desfazer para trazer de volta"),
  ).toHaveCount(1);
  await expect(panel(page)).toHaveCount(0);
  await expect(objectButton(page, "Geladeira")).toHaveCount(0);
  await expect(list(page).getByRole("listitem")).toHaveCount(total - 1);
  // O foco não se perde: vai para o botão que abre o catálogo.
  await expect(
    page.getByRole("button", { name: "Adicionar objeto", exact: true }),
  ).toBeFocused();
  // Os outros objetos continuam.
  await expect(objectButton(page, "Fogão")).toHaveCount(1);

  await undo(page).click();
  await expect(objectButton(page, "Geladeira")).toHaveCount(1);
  await expect(list(page).getByRole("listitem")).toHaveCount(total);
  await selectFromList(page, "Geladeira");
  await expect(fact(page, "Ambiente:")).toHaveText(room ?? "");
  expect(await panel(page).getByRole("definition").allTextContents()).toEqual(
    measures,
  );
});

test("Delete, com o foco na lista, remove o objeto selecionado sem diálogo (FR-122, P-18)", async ({
  page,
}) => {
  await selectFromList(page, "Sofá");
  await page.keyboard.press("Delete");
  await expect(
    announced(page, "Sofá removido. Use Desfazer para trazer de volta"),
  ).toHaveCount(1);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(objectButton(page, "Sofá")).toHaveCount(0);
  await expect(panel(page)).toHaveCount(0);
  await expect(undo(page)).toHaveAttribute("title", "Desfazer: remover Sofá");
  await undo(page).click();
  await expect(objectButton(page, "Sofá")).toHaveCount(1);
});

test("Delete sem objeto selecionado, num campo ou com o catálogo aberto não remove nada (FR-122, EC-54)", async ({
  page,
}) => {
  const total = await list(page).getByRole("listitem").count();
  // Nada selecionado.
  await objectButton(page, "Sofá").focus();
  await page.keyboard.press("Delete");
  await expect(list(page).getByRole("listitem")).toHaveCount(total);
  await expect(undo(page)).toBeDisabled();

  // Com um objeto selecionado, num campo de texto: Delete é do texto.
  await selectFromList(page, "Sofá");
  await page
    .getByRole("button", { name: "Adicionar objeto", exact: true })
    .click();
  await expect(catalog(page)).toBeVisible();
  const search = catalog(page).getByLabel("Buscar objeto");
  await search.fill("sofa");
  await search.press("Delete");
  await expect(list(page).getByRole("listitem")).toHaveCount(total);

  // Com o catálogo aberto e o foco na lista, também não.
  await objectButton(page, "Sofá").focus();
  await page.keyboard.press("Delete");
  await expect(list(page).getByRole("listitem")).toHaveCount(total);
  await expect(undo(page)).toBeDisabled();
});
