import { typeOf } from "@repo/furniture/catalog";
import { objectAt } from "@repo/spatial-validation/fixtures";
import type { Locator, Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { houseText, openHouseFile, region } from "./spatial-house";
import {
  imageOfScene,
  instrumentWebGL,
  isSameScene,
  waitForIdle,
} from "./webgl-probe";

/**
 * Consultar os resultados da conferência do espaço (SPEC-006, US-008, cenários 1, 2 e 4, e US-001, cenários 1, 3 e 4;
 * FR-130 a FR-133, NFR-004, NFR-010 a NFR-015, SC-017, SC-019). A casa é a de referência com dois sofás com 30 cm em
 * comum, dois criados-mudos sobrepostos, uma mesa de centro sobre um tapete e dois guarda-roupas encostados. O ponto de
 * atenção (K-02) não se produz com móveis válidos: a frase dele é conferida nos testes de unidade.
 */
const scene = (page: Page) => region(page, "Casa em 3D");
const canvas = (page: Page) => scene(page).locator("canvas");
const panel = (page: Page) => region(page, "Elemento selecionado");
const check = (page: Page) => region(page, "Conferência do espaço");
const results = (page: Page) => region(page, "Resultados da conferência");
const title = (page: Page) => results(page).getByRole("heading", { level: 2 });
const items = (page: Page) => results(page).locator("button[aria-expanded]");
const item = (page: Page, text: string) =>
  items(page).filter({ hasText: text });

const TWO = "2 conflitos.";
const SOFAS = 'Sofá "Sofá" e Sofá "Sofá 2" ocupam o mesmo espaço.';
const STANDS =
  'Criado-mudo "Criado-mudo" e Criado-mudo "Criado-mudo 2" ocupam o mesmo espaço.';
const ON_RUG = 'Mesa de centro "Mesa de centro" está sobre o Tapete "Tapete".';

const sofaWidth = typeOf("sofa").width.defaultMm;
const wardrobeWidth = typeOf("wardrobe").width.defaultMm;

const house = () =>
  houseText([
    objectAt({ id: "sofa-1", type: "sofa", at: [1500, 3000] }),
    {
      ...objectAt({
        id: "sofa-2",
        type: "sofa",
        at: [1500 + sofaWidth - 300, 3000],
      }),
      name: "Sofá 2",
    },
    objectAt({ id: "stand-1", type: "nightstand", at: [6500, 2500] }),
    {
      ...objectAt({ id: "stand-2", type: "nightstand", at: [6700, 2500] }),
      name: "Criado-mudo 2",
    },
    objectAt({ id: "table", type: "coffee-table", at: [3000, 1000] }),
    objectAt({ id: "rug", type: "rug", at: [3000, 1000] }),
    objectAt({ id: "wardrobe-1", type: "wardrobe", at: [7000, 800] }),
    {
      ...objectAt({
        id: "wardrobe-2",
        type: "wardrobe",
        at: [7000 + wardrobeWidth, 800],
      }),
      name: "Guarda-roupa 2",
    },
  ]);

const tabTo = async (page: Page, target: Locator) => {
  for (let step = 0; step < 40; step += 1) {
    await page.keyboard.press("Tab");
    if (await target.evaluate((element) => element === document.activeElement))
      return;
  }
  throw new Error("o Tab não chegou ao controle");
};

async function start(page: Page) {
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
  await waitForIdle(page);
  await openHouseFile(page, house());
}

test.describe("na janela do computador", () => {
  test.beforeEach(async ({ page }) => {
    await start(page);
  });

  test("o resumo diz as quantidades, a lista as separa por categoria e as informações vêm recolhidas", async ({
    page,
  }) => {
    await expect(check(page)).toContainText(TWO);
    await expect(check(page)).toContainText("1 informação");
    await expect(results(page).getByRole("heading", { level: 3 })).toHaveText([
      "Móveis no mesmo espaço: 2",
    ]);
    await expect(items(page)).toHaveText([
      // Na ordem das identidades: `sofa-1` antes de `stand-1` (FR-112).
      `Conflito: ${SOFAS}`,
      `Conflito: ${STANDS}`,
    ]);
    // Encostados não são resultado (US-001, cenário 4).
    await expect(results(page)).not.toContainText("Guarda-roupa");
    await results(page).getByText("Informações: 1").click();
    await expect(item(page, ON_RUG)).toHaveText(`Informação: ${ON_RUG}`);
    await expect(results(page).getByRole("heading", { level: 3 })).toHaveText([
      "Móveis no mesmo espaço: 2",
      "Sobre tapete: 1",
    ]);
  });

  test("só com o teclado: ir à lista, abrir um resultado sem mexer na cena e selecionar um móvel (SC-017, SC-019)", async ({
    page,
  }) => {
    const show = check(page).getByRole("button", { name: "Ver a conferência" });
    await show.focus();
    await page.keyboard.press("Enter");
    await expect(title(page)).toBeFocused();
    await expect(title(page)).toBeInViewport();
    const before = await imageOfScene(canvas(page));

    const sofas = item(page, SOFAS);
    await tabTo(page, sofas);
    await page.keyboard.press("Enter");
    await expect(sofas).toHaveAttribute("aria-expanded", "true");
    for (const text of [
      "Ambiente",
      "Identificado",
      "Para separar, afaste 0,30 m.",
      "Vale no desenho e nas medidas da casa, e não no produto real.",
      'Usa a medida padrão do catálogo em Sofá "Sofá 2": largura, profundidade e altura.',
    ])
      await expect(results(page)).toContainText(text);
    await expect(panel(page)).toHaveCount(0);
    // Só o traço do resultado muda a cena: fechado, ela volta igual, com a mesma câmera (FR-150).
    await page.keyboard.press("Enter");
    await expect(sofas).toHaveAttribute("aria-expanded", "false");
    await waitForIdle(page);
    expect(
      await isSameScene(page, before, await imageOfScene(canvas(page))),
    ).toBe(true);
    await page.keyboard.press("Enter");

    // Um aberto por vez.
    await item(page, STANDS).press("Enter");
    await expect(sofas).toHaveAttribute("aria-expanded", "false");
    await expect(results(page)).not.toContainText("Selecionar Sofá");
    await sofas.press("Enter");

    const pick = results(page).getByRole("button", {
      name: 'Selecionar Sofá "Sofá 2"',
      exact: true,
    });
    await tabTo(page, pick);
    await page.keyboard.press("Enter");
    await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(
      "Sofá 2",
    );
    await expect(pick).toBeFocused();
    await expect(sofas).toHaveAttribute("aria-expanded", "true");
  });

  test("o foco fica quando outro resultado some, e vai para o título quando é o dele (EC-43, NFR-015)", async ({
    page,
  }) => {
    await item(page, SOFAS).click();
    await results(page)
      .getByRole("button", { name: 'Selecionar Sofá "Sofá 2"', exact: true })
      .click();
    await panel(page)
      .getByRole("group", { name: "Mover" })
      .getByRole("button", { name: "Para a direita" })
      .click();
    await panel(page)
      .getByRole("group", { name: "Mover" })
      .getByRole("button", { name: "Para a direita" })
      .click();
    await panel(page)
      .getByRole("group", { name: "Mover" })
      .getByRole("button", { name: "Para a direita" })
      .click();
    await expect(check(page)).toHaveAttribute("data-conflicts", "1");
    await expect(item(page, SOFAS)).toHaveCount(0);

    const undo = async () => {
      await page.keyboard.press("ControlOrMeta+z");
    };
    const redo = async () => {
      await page.keyboard.press("ControlOrMeta+Shift+z");
    };

    // O foco está no outro resultado: fica nele enquanto o dos sofás volta e sai.
    await item(page, STANDS).focus();
    await undo();
    await expect(check(page)).toHaveAttribute("data-conflicts", "2");
    await expect(item(page, STANDS)).toBeFocused();
    // Fechado ao sair, o resultado não volta aberto.
    await expect(item(page, SOFAS)).toHaveAttribute("aria-expanded", "false");

    await item(page, SOFAS).focus();
    await redo();
    await expect(check(page)).toHaveAttribute("data-conflicts", "1");
    await expect(title(page)).toBeFocused();
  });

  test("filtrar por gravidade e por ambiente e percorrer com Anterior e Próximo, só com o teclado (US-008, cenário 7)", async ({
    page,
  }) => {
    const severity = results(page).getByLabel("Gravidade");
    const room = results(page).getByLabel("Ambiente", { exact: true });
    const step = (name: string) =>
      results(page).getByRole("button", { name, exact: true });
    const press = async (name: string) => {
      await tabTo(page, step(name));
      await page.keyboard.press("Enter");
    };
    await results(page).getByText("Informações: 1").click();
    await expect(items(page)).toHaveCount(3);

    // Pelo teclado, a opção é escolhida pela primeira letra dela.
    await severity.focus();
    await page.keyboard.type("Conflito");
    await expect(severity).toHaveValue("conflict");
    await expect(items(page)).toHaveCount(2);
    await expect(results(page)).toContainText("Com o filtro: 2 de 3.");
    // O resumo não muda com o filtro (FR-137).
    await expect(check(page)).toContainText(TWO);
    await expect(check(page)).toContainText("1 informação");

    await tabTo(page, item(page, SOFAS));
    await page.keyboard.press("Enter");
    await expect(step("Anterior")).toBeDisabled();
    await press("Próximo");
    await expect(item(page, STANDS)).toBeFocused();
    await expect(item(page, STANDS)).toHaveAttribute("aria-expanded", "true");
    await expect(item(page, SOFAS)).toHaveAttribute("aria-expanded", "false");
    await expect(step("Próximo")).toBeDisabled();
    await press("Anterior");
    await expect(item(page, SOFAS)).toBeFocused();

    // Sem o filtro de gravidade, as informações voltam abertas, como estavam.
    await severity.focus();
    await page.keyboard.type("Todas");
    await expect(severity).toHaveValue("all");
    await expect(results(page)).not.toContainText("Com o filtro");
    await expect(items(page)).toHaveCount(3);

    // Recolhidas, "Próximo" as abre quando chega nelas.
    await results(page).getByText("Informações: 1").click();
    await expect(items(page)).toHaveCount(2);
    await item(page, STANDS).press("Enter");
    await press("Próximo");
    await expect(item(page, ON_RUG)).toBeFocused();
    await expect(item(page, ON_RUG)).toHaveAttribute("aria-expanded", "true");
    await item(page, SOFAS).press("Enter");

    // O ambiente dos criados-mudos esconde o resultado aberto, que é fechado.
    const options = await room.locator("option").allTextContents();
    expect(options[0]).toBe("Todos");
    await room.selectOption({ label: "Quarto" });
    await expect(items(page)).toHaveText([`Conflito: ${STANDS}`]);
    await expect(results(page)).toContainText("Com o filtro: 1 de 3.");
    await room.selectOption({ label: "Todos" });
    await expect(item(page, SOFAS)).toHaveAttribute("aria-expanded", "false");
    await expect(items(page)).toHaveCount(3);
  });
});

test.describe("em 360 px, por toque", () => {
  test.use({ viewport: { width: 360, height: 800 }, hasTouch: true });

  test("ler o resumo, abrir um resultado e selecionar um móvel sem rolagem lateral (NFR-004)", async ({
    page,
  }) => {
    await start(page);
    await expect(check(page)).toContainText(TWO);
    await check(page).getByRole("button", { name: "Ver a conferência" }).tap();
    await expect(title(page)).toBeFocused();
    await item(page, SOFAS).tap();
    await results(page)
      .getByRole("button", { name: 'Selecionar Sofá "Sofá"', exact: true })
      .tap();
    await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(
      "Sofá",
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(360);
  });
});

const notChecked = (page: Page) => region(page, "O que não é conferido");
const NOT_CHECKED_ITEMS = [
  "Circulação pela casa",
  "Abertura de portas e janelas",
  "Espaço de instalação",
  "Altura em relação ao teto",
  "Apoio e peso",
  "Normas técnicas",
];

async function expectNotChecked(page: Page) {
  await expect(notChecked(page).getByRole("listitem")).toHaveText(
    NOT_CHECKED_ITEMS,
  );
  await expect(notChecked(page)).toBeVisible();
}

test("o que não é conferido aparece com conflitos, sem conflitos e sem móveis (US-007, FR-090, FR-161)", async ({
  page,
}) => {
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
  await expectNotChecked(page);

  await openHouseFile(page, house());
  await expect(check(page)).toContainText(TWO);
  await expectNotChecked(page);

  // Um corredor de 30 cm entre dois móveis não gera resultado nenhum sobre a passagem (US-007, cenário 2).
  await openHouseFile(
    page,
    houseText([
      objectAt({ id: "sofa-1", type: "sofa", at: [1500, 3000] }),
      {
        ...objectAt({
          id: "sofa-2",
          type: "sofa",
          at: [1500 + sofaWidth + 300, 3000],
        }),
        name: "Sofá 2",
      },
    ]),
  );
  await expect(check(page)).toContainText(
    "Nenhum conflito encontrado no que o sistema confere.",
  );
  await expect(items(page)).toHaveCount(0);
  await expect(results(page)).not.toContainText(/passagem|circula/iu);
  await expectNotChecked(page);
});
