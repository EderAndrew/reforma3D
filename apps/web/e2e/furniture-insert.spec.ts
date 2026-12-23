import { openHouse } from "@repo/editor/house";
import { writeHouse } from "@repo/editor/house-file";
import { atLimit } from "@repo/furniture/fixtures";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import {
  imageOfScene,
  instrumentWebGL,
  isSameScene,
  waitForIdle,
} from "./webgl-probe";

/**
 * Consultar o catálogo e colocar um objeto em `/visualizacao` (SPEC-005, US-001, SC-001, FR-154, A-09), na Fixture F.
 * O que o teste lê vem da tela: a aplicação não expõe nada para os testes. A lista de objetos e o painel do objeto
 * chegam com a US-002, e o teste delas (`furniture-select.spec.ts`) confere o que é dito aqui só pela cena e pelo painel
 * do elemento.
 */
const region = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const canvas = (page: Page) => region(page, "Casa em 3D").locator("canvas");
const add = (page: Page) =>
  page.getByRole("button", { name: "Adicionar objeto", exact: true });
const catalog = (page: Page) => region(page, "Catálogo de objetos");
const insertButton = (page: Page, name: string) =>
  catalog(page).getByRole("button", { name: `Inserir ${name}`, exact: true });
const search = (page: Page) => catalog(page).getByLabel("Buscar objeto");
const announced = (page: Page, text: string) =>
  page.getByRole("status").filter({ hasText: text });
const undo = (page: Page) => page.getByRole("button", { name: /^Desfazer/ });
const list = (page: Page) => region(page, "Elementos da casa");
const selectedPanel = (page: Page) => region(page, "Elemento selecionado");

const GROUPS = [
  "Sala",
  "Quarto",
  "Cozinha",
  "Banheiro e lavanderia",
  "Decoração",
];

async function openCatalog(page: Page) {
  await add(page).focus();
  await page.keyboard.press("Enter");
  await expect(add(page)).toHaveAttribute("aria-expanded", "true");
  await expect(catalog(page)).toBeVisible();
}

/** Escolhe um ambiente pela lista, só com o teclado: o foco entra no botão e `Enter` o escolhe. */
async function selectRoom(page: Page, name: string) {
  const button = list(page).getByRole("button", { name, exact: true }).first();
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(
    selectedPanel(page).getByRole("heading", { level: 3 }),
  ).toHaveText(name);
}

const opened = openHouse(
  JSON.parse(JSON.stringify(referenceHouse.project)),
  undefined,
  atLimit.objects.map(({ object }) => object),
);
if (!opened.ok) throw new Error(opened.reason);
const written = writeHouse(opened.house);
if (!written.ok) throw new Error("a casa no limite não foi escrita");
const LIMIT_TEXT = written.text;

/** A casa no limite, aberta pelo menu "Arquivo", como a pessoa faria. */
async function openLimitHouse(page: Page) {
  await page.getByText("Arquivo", { exact: true }).click();
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page
      .getByRole("button", { name: "Abrir projeto salvo em arquivo" })
      .click(),
  ]);
  await chooser.setFiles({
    name: "limite.json",
    mimeType: "application/octet-stream",
    buffer: Buffer.from(LIMIT_TEXT, "utf8"),
  });
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Substituir" }).click();
  await expect(dialog).toHaveCount(0);
  await waitForIdle(page);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
  await waitForIdle(page);
});

test("o catálogo abre só com o teclado, com cinco grupos, desenho e medidas de cada tipo (US-001 1, FR-014, FR-045)", async ({
  page,
}) => {
  await expect(add(page)).toHaveAttribute("aria-expanded", "false");
  await openCatalog(page);
  await expect(catalog(page).getByRole("heading", { level: 3 })).toHaveText(
    GROUPS,
  );
  await expect(
    catalog(page).getByText("largura × profundidade × altura"),
  ).toBeVisible();
  await expect(
    catalog(page).getByText("Você pode deixar os objetos onde quiser"),
  ).toBeVisible();
  // Os 20 tipos, cada um com o desenho, o nome e as medidas padrão em metros.
  await expect(catalog(page).getByRole("img")).toHaveCount(20);
  await expect(
    catalog(page).getByRole("img", { name: "Desenho de Sofá" }),
  ).toBeVisible();
  await expect(catalog(page).getByText("2,00 × 0,90 × 0,85 m")).toBeVisible();
  await expect(
    catalog(page).getByRole("button", { name: /^Inserir / }),
  ).toHaveCount(20);
  // Cada um dos grupos tem o que a tabela do catálogo diz dele.
  await expect(
    catalog(page)
      .getByRole("region", { name: "Cozinha" })
      .getByRole("button", { name: /^Inserir / }),
  ).toContainText(["Inserir Geladeira"]);
});

test("a busca acha 'Geladeira' sem diferenciar maiúsculas, acentos e espaços (US-001 2, EC-01, EC-02)", async ({
  page,
}) => {
  await openCatalog(page);
  for (const text of ["gela", "  GELA ", "Geladeira", "gèlá"]) {
    await search(page).fill(text);
    await expect(
      catalog(page).getByRole("button", { name: /^Inserir / }),
    ).toHaveText(["Inserir Geladeira"]);
  }
  await search(page).fill("sofa");
  await expect(insertButton(page, "Sofá")).toBeVisible();
  // Sem resultado, o texto e as categorias continuam.
  await search(page).fill("xyzzy");
  await expect(
    catalog(page).getByText("Nenhum objeto encontrado"),
  ).toBeVisible();
  await expect(catalog(page).getByRole("heading", { level: 3 })).toHaveText(
    GROUPS,
  );
});

test("com a Cozinha selecionada, 'Inserir Geladeira' põe o objeto, fecha o catálogo, leva o foco ao painel e vale um só passo (US-001 3, FR-052, EC-07)", async ({
  page,
}) => {
  await selectRoom(page, "Cozinha");
  const before = await imageOfScene(canvas(page));
  await expect(undo(page)).toBeDisabled();
  await openCatalog(page);
  await expect(
    catalog(page).getByText("Os objetos entram em: Cozinha"),
  ).toBeVisible();
  await search(page).fill("gela");
  await insertButton(page, "Geladeira").click();

  await expect(catalog(page)).toHaveCount(0);
  await expect(announced(page, "Geladeira inserido na Cozinha")).toHaveCount(1);
  const title = selectedPanel(page).getByRole("heading", { level: 3 });
  await expect(title).toBeFocused();
  await waitForIdle(page);
  expect(
    await isSameScene(page, before, await imageOfScene(canvas(page))),
  ).toBe(false);
  // Um só passo: um desfazer tira o objeto e a seleção, e refazer o devolve.
  await expect(undo(page)).toBeEnabled();
  await undo(page).click();
  await expect(undo(page)).toBeDisabled();
  await expect(selectedPanel(page)).toHaveCount(0);
  await page.getByRole("button", { name: /^Refazer/ }).click();
  await waitForIdle(page);
  // O mesmo objeto volta à cena (EC-07).
  expect(
    await isSameScene(page, before, await imageOfScene(canvas(page))),
  ).toBe(false);
});

test("sem ambiente selecionado, a pessoa escolhe um antes de inserir, e pode trocá-lo (US-001 4, EC-03)", async ({
  page,
}) => {
  await openCatalog(page);
  await expect(
    catalog(page).getByText("Escolha o ambiente onde o objeto vai entrar"),
  ).toBeVisible();
  await expect(insertButton(page, "Sofá")).toBeDisabled();
  await expect(
    catalog(page).getByText("Escolha o ambiente para poder inserir."),
  ).toBeVisible();
  await expect(undo(page)).toBeDisabled();

  await catalog(page).getByRole("radio", { name: "Quarto" }).click();
  await expect(
    catalog(page).getByText("Os objetos entram em: Quarto"),
  ).toBeVisible();
  await expect(insertButton(page, "Sofá")).toBeEnabled();
  await catalog(page).getByRole("button", { name: "Trocar ambiente" }).click();
  await catalog(page).getByRole("radio", { name: "Sala de estar" }).click();
  await insertButton(page, "Sofá").click();
  await expect(announced(page, "Sofá inserido na Sala de estar")).toHaveCount(
    1,
  );
});

test("Esc e 'Fechar catálogo' fecham sem mudar nada e devolvem o foco ao botão (US-001 5, FR-053)", async ({
  page,
}) => {
  await selectRoom(page, "Cozinha");
  const before = await imageOfScene(canvas(page));
  await openCatalog(page);
  await search(page).fill("gela");
  await page.keyboard.press("Escape");
  await expect(catalog(page)).toHaveCount(0);
  await expect(add(page)).toBeFocused();
  await expect(add(page)).toHaveAttribute("aria-expanded", "false");
  // `Esc` fechou o catálogo e não limpou a seleção da cena.
  await expect(selectedPanel(page)).toBeVisible();

  await openCatalog(page);
  await catalog(page).getByRole("button", { name: "Fechar catálogo" }).click();
  await expect(catalog(page)).toHaveCount(0);
  await expect(undo(page)).toBeDisabled();
  expect(
    await isSameScene(page, before, await imageOfScene(canvas(page))),
  ).toBe(true);
});

test("inserir o mesmo tipo duas vezes, uma confirmação de cada vez, são dois passos (US-001 6, EC-06, EC-09)", async ({
  page,
}) => {
  await selectRoom(page, "Banheiro");
  for (const name of ["Vaso sanitário", "Vaso sanitário"]) {
    await openCatalog(page);
    await insertButton(page, name).click();
    await expect(catalog(page)).toHaveCount(0);
  }
  // Duas entradas no histórico: dois desfazer, e só então o botão desativa.
  await undo(page).click();
  await expect(undo(page)).toBeEnabled();
  await undo(page).click();
  await expect(undo(page)).toBeDisabled();
  // Em nenhum momento um texto diz que o objeto cabe ou não cabe (FR-153).
  await expect(page.getByText(/\bcabe\b|\bnão cabe\b|colide/i)).toHaveCount(0);
});

test.describe("no limite de objetos (US-001 7, FR-154, A-09)", () => {
  test("os botões 'Inserir' ficam desativados com a explicação, e nada é inserido", async ({
    page,
  }) => {
    await openLimitHouse(page);

    await selectRoom(page, "Cozinha");
    await openCatalog(page);
    await expect(
      catalog(page).getByText(
        "A casa já tem 200 objetos, o máximo desta versão. Remova um para inserir outro.",
      ),
    ).toBeVisible();
    for (const button of await catalog(page)
      .getByRole("button", { name: /^Inserir / })
      .all())
      await expect(button).toBeDisabled();
  });
});
