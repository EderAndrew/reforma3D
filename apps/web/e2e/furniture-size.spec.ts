import type { Locator, Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import {
  imageOfScene,
  instrumentWebGL,
  isSameScene,
  waitForIdle,
} from "./webgl-probe";

/**
 * Mudar as medidas de um objeto em `/visualizacao` (SPEC-005, US-003, FR-025 a FR-029, FR-046, FR-070 a FR-072, SC-005,
 * SC-006, SC-024, EC-10 a EC-18, EC-56, EC-58, EC-63), na Casa F. Cada teste insere o próprio objeto, com as medidas
 * padrão do tipo. O que o teste lê vem da tela: a aplicação não expõe nada para os testes.
 */
const region = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const canvas = (page: Page) => region(page, "Casa em 3D").locator("canvas");
const panel = (page: Page) => region(page, "Elemento selecionado");
const list = (page: Page) => region(page, "Elementos da casa");
const status = (page: Page) => page.locator("[data-save-status]");
const undo = (page: Page) => page.getByRole("button", { name: /^Desfazer/ });
const redo = (page: Page) => page.getByRole("button", { name: /^Refazer/ });
const announced = (page: Page, text: string | RegExp) =>
  page.getByRole("status").filter({ hasText: text });
const field = (page: Page, label: string) =>
  panel(page).getByRole("textbox", { name: new RegExp(`^${label},`) });
const SAVED = "Salvo neste navegador";
const DEFAULT_ORIGIN = "Padrão do catálogo";
const USER_ORIGIN = "Informada por você";

/** O parágrafo com a origem ligado ao campo: "Padrão do catálogo" ou "Informada por você". */
async function originOf(input: Locator): Promise<string> {
  const ids = ((await input.getAttribute("aria-describedby")) ?? "").split(" ");
  const texts = await Promise.all(
    ids.map((id) => input.page().locator(`[id="${id}"]`).first().textContent()),
  );
  return (
    texts.find((text) => text === DEFAULT_ORIGIN || text === USER_ORIGIN) ?? ""
  );
}

/** Insere um objeto na Sala de estar pelo catálogo, e o deixa selecionado. */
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

/** Digita, aplica com Enter e espera o valor aplicado aparecer no campo. */
async function apply(input: Locator, typed: string, shown: string) {
  await input.fill(typed);
  await input.press("Enter");
  await expect(input).toHaveValue(shown);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
  await waitForIdle(page);
});

test("digitar 2,15 muda só a largura, com a origem 'Informada por você' e um passo do histórico (US-003 cenários 1, 4 e 5, FR-026, FR-028)", async ({
  page,
}) => {
  await insert(page, "Sofá");
  const width = field(page, "Largura");
  const depth = field(page, "Profundidade");
  const height = field(page, "Altura");
  await expect(width).toHaveValue("2,00");
  await expect(depth).toHaveValue("0,90");
  await expect(height).toHaveValue("0,85");
  for (const input of [width, depth, height])
    expect(await originOf(input)).toBe(DEFAULT_ORIGIN);
  // A faixa do tipo é dita no campo.
  await expect(panel(page)).toContainText(/de 0,80 a 4,00 m/);
  // A origem nunca vira revisão: o painel não usa essas palavras.
  await expect(panel(page)).not.toContainText(/revisad|confirmad|verificad/i);

  await width.fill("2.15");
  await width.press("Enter");
  await expect(width).toHaveValue("2,15");
  await expect(announced(page, /^Sofá, largura: 2,15\u00a0m$/)).toHaveCount(1);
  await expect(depth).toHaveValue("0,90");
  await expect(height).toHaveValue("0,85");
  expect(await originOf(width)).toBe(USER_ORIGIN);
  expect(await originOf(depth)).toBe(DEFAULT_ORIGIN);
  await expect(undo(page)).toHaveAttribute("title", "Desfazer: Sofá, largura");

  // "2,150" é o mesmo valor entendido: nada muda e nada entra no histórico (EC-17).
  await width.fill("2,150");
  await width.press("Enter");
  await expect(announced(page, "Nada mudou: a medida já é esta.")).toHaveCount(
    1,
  );
  await expect(width).toHaveValue("2,15");

  // Desfazer e refazer levam a origem junto (FR-026, SC-005).
  await undo(page).click();
  await expect(width).toHaveValue("2,00");
  expect(await originOf(width)).toBe(DEFAULT_ORIGIN);
  await redo(page).click();
  await expect(width).toHaveValue("2,15");
  expect(await originOf(width)).toBe(USER_ORIGIN);

  // Recarregar também (SC-006).
  await expect(status(page)).toHaveText(SAVED);
  await page.reload();
  await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
  await list(page).getByRole("button", { name: "Sofá", exact: true }).click();
  await expect(field(page, "Largura")).toHaveValue("2,15");
  expect(await originOf(field(page, "Largura"))).toBe(USER_ORIGIN);
  expect(await originOf(field(page, "Profundidade"))).toBe(DEFAULT_ORIGIN);
});

test("valores inválidos ou fora da faixa são recusados com a medida, o valor e a faixa, e nada muda (US-003 cenário 3, EC-10 a EC-13, FR-046, FR-072)", async ({
  page,
}) => {
  await insert(page, "Sofá");
  const width = field(page, "Largura");
  await waitForIdle(page);
  const before = await imageOfScene(canvas(page));

  const refusals: readonly [string, RegExp][] = [
    ["abc", /Digite só números/],
    ["-1", /Digite só números/],
    ["1e1", /Digite só números/],
    ["", /Digite só números/],
    ["2,1234", /Digite só números/],
    ["0", /Sofá, largura: 0,00\u00a0m fica fora da faixa, de 0,80 a 4,00 m\./],
    ["0,5", /fica fora da faixa, de 0,80 a 4,00 m\./],
    [
      "4,01",
      /Sofá, largura: 4,01\u00a0m fica fora da faixa, de 0,80 a 4,00 m\./,
    ],
    ["9", /Sofá, largura: 9,00\u00a0m fica fora da faixa, de 0,80 a 4,00 m\./],
  ];
  for (const [typed, expected] of refusals) {
    await width.fill(typed);
    await width.press("Enter");
    const alert = panel(page).getByRole("alert");
    await expect(alert, typed).toHaveText(expected);
    await expect(alert, typed).toContainText("Nada foi alterado.");
    await expect(width).toHaveAttribute("aria-invalid", "true");
    await expect(width).toHaveValue(typed);
    // Esc descarta o que foi digitado, e a medida é a de antes.
    await width.press("Escape");
    await expect(width).toHaveValue("2,00");
  }
  expect(await originOf(width)).toBe(DEFAULT_ORIGIN);
  await expect(undo(page)).toHaveAttribute("title", /Desfazer: inserir/);
  await waitForIdle(page);
  expect(
    await isSameScene(page, before, await imageOfScene(canvas(page))),
  ).toBe(true);
});

test("o limite da faixa é aceito e nada é cortado (EC-12, EC-63, EC-58, FR-025, FR-029)", async ({
  page,
}) => {
  await insert(page, "Sofá");
  await apply(field(page, "Largura"), "4,00", "4,00");
  await apply(field(page, "Largura"), "0,8", "0,80");

  // O tapete mais baixo que a faixa permite aparece como 0,005 m.
  await insert(page, "Tapete");
  await apply(field(page, "Altura"), "0,005", "0,005");
  await expect(announced(page, /^Tapete, altura: 0,005\u00a0m$/)).toHaveCount(
    1,
  );

  // Uma televisão de 1,00 m de largura por 0,90 m de altura: nenhuma proporção é imposta.
  await insert(page, "Televisão");
  await apply(field(page, "Largura"), "1,00", "1,00");
  await apply(field(page, "Altura"), "0,90", "0,90");
  expect(await originOf(field(page, "Profundidade"))).toBe(DEFAULT_ORIGIN);
});

test("aplicar o mesmo valor do padrão passa a medida a 'informada', e é um passo (EC-56, FR-026)", async ({
  page,
}) => {
  await insert(page, "Sofá");
  const depth = field(page, "Profundidade");
  expect(await originOf(depth)).toBe(DEFAULT_ORIGIN);
  await depth.fill("0,90");
  await depth.press("Enter");
  await expect(undo(page)).toHaveAttribute(
    "title",
    "Desfazer: Sofá, profundidade",
  );
  expect(await originOf(depth)).toBe(USER_ORIGIN);
  await expect(depth).toHaveValue("0,90");
});

test("'Restaurar medidas padrão' volta as três de uma vez, em um passo, e desfazer devolve as informadas (US-003 cenário 6, FR-027)", async ({
  page,
}) => {
  await insert(page, "Sofá");
  const width = field(page, "Largura");
  const depth = field(page, "Profundidade");
  const height = field(page, "Altura");
  await apply(width, "2,40", "2,40");
  await apply(depth, "1,10", "1,10");
  await apply(height, "0,95", "0,95");

  await panel(page)
    .getByRole("button", { name: /^Restaurar medidas padrão/ })
    .click();
  await expect(
    announced(page, "Medidas padrão de Sofá restauradas"),
  ).toHaveCount(1);
  await expect(width).toHaveValue("2,00");
  await expect(depth).toHaveValue("0,90");
  await expect(height).toHaveValue("0,85");
  for (const input of [width, depth, height])
    expect(await originOf(input)).toBe(DEFAULT_ORIGIN);
  await expect(undo(page)).toHaveAttribute(
    "title",
    "Desfazer: medidas padrão de Sofá",
  );

  // Um só passo: desfazer traz as três medidas informadas de volta.
  await undo(page).click();
  await expect(width).toHaveValue("2,40");
  await expect(depth).toHaveValue("1,10");
  await expect(height).toHaveValue("0,95");
  for (const input of [width, depth, height])
    expect(await originOf(input)).toBe(USER_ORIGIN);

  // Com tudo no padrão, restaurar não muda nada nem entra no histórico.
  await redo(page).click();
  await panel(page)
    .getByRole("button", { name: /^Restaurar medidas padrão/ })
    .click();
  await expect(
    announced(page, "Nada mudou: as medidas já são as padrão."),
  ).toHaveCount(1);
});

test("uma medida digitada e não aplicada pergunta antes de trocar a seleção (EC-18)", async ({
  page,
}) => {
  await insert(page, "Sofá");
  const width = field(page, "Largura");
  await width.fill("2,30");
  await list(page)
    .getByRole("button", { name: "Sala de estar", exact: true })
    .first()
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Aplicar a mudança?");
  await dialog.getByRole("button", { name: "Aplicar", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await list(page).getByRole("button", { name: "Sofá", exact: true }).click();
  await expect(field(page, "Largura")).toHaveValue("2,30");
  expect(await originOf(field(page, "Largura"))).toBe(USER_ORIGIN);
});
