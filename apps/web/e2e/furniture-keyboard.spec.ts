import type { Locator, Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { instrumentWebGL, waitForIdle } from "./webgl-probe";

/**
 * Tudo sem mouse e sem ver a cena (SPEC-005, US-011, NFR-003, NFR-004, SC-018), na Casa F. O primeiro teste percorre as
 * US-001 a US-009 só com `Tab`, `Enter` e digitação: nenhum clique, nenhum gesto sobre a cena, e cada controle é alcançado
 * pela ordem de tabulação, com o foco visível. O segundo faz o mesmo por toque a 360 px, sem arraste e sem rolagem lateral.
 * O que o teste lê vem da tela e dos anúncios: a aplicação não expõe nada para os testes.
 */
const region = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const canvas = (page: Page) => region(page, "Casa em 3D").locator("canvas");
const panel = (page: Page) => region(page, "Elemento selecionado");
const list = (page: Page) => region(page, "Elementos da casa");
const catalog = (page: Page) => region(page, "Catálogo de objetos");
const title = (page: Page) => panel(page).getByRole("heading", { level: 3 });
const undo = (page: Page) => page.getByRole("button", { name: /^Desfazer/ });
const announced = (page: Page, text: string | RegExp) =>
  page.getByRole("status").filter({ hasText: text });
const field = (page: Page, label: string) =>
  panel(page).getByRole("textbox", { name: new RegExp(`^${label},`) });
const add = (page: Page) =>
  page.getByRole("button", { name: "Adicionar objeto", exact: true });
const roomButton = (page: Page, name: string) =>
  list(page).getByRole("button", { name, exact: true }).first();
const objectButton = (page: Page, name: string | RegExp) =>
  list(page).getByRole("button", { name });
const move = (page: Page) => panel(page).getByRole("group", { name: "Mover" });
const rotate = (page: Page) =>
  panel(page).getByRole("group", { name: "Girar" });
const swatch = (page: Page, name: string) =>
  panel(page).getByRole("button", { name: new RegExp(`^${name},`) });
const nameField = (page: Page) =>
  panel(page).getByRole("textbox", { name: "Nome do objeto" });

/** Quantas vezes `Tab` é apertado, em cada sentido, até o controle receber o foco. */
const MAX_TABS = 150;

const isFocused = (target: Locator) =>
  target.evaluate((element) => element === document.activeElement);

/** O foco está visível: o navegador o trata como `:focus-visible` e há contorno ou anel em volta do controle. */
const hasVisibleFocus = (target: Locator) =>
  target.evaluate((element) => {
    if (!element.matches(":focus-visible")) return false;
    const style = getComputedStyle(element);
    const outline =
      style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0;
    return outline || style.boxShadow !== "none";
  });

/**
 * Leva o foco ao controle só com `Tab` (e `Shift+Tab` quando ele está antes do foco atual), sem clique. Falha se o
 * controle não for alcançável, e confere que o foco fica visível nele.
 */
async function reach(page: Page, target: Locator) {
  await expect(target).toBeVisible();
  // O Safari do macOS só põe botões e links na ordem de tabulação com `Option+Tab`, a não ser que a pessoa ligue a opção
  // "Pressionar Tab para destacar cada item" nos ajustes dele. O WebKit do Playwright se comporta como ele.
  const prefix =
    page.context().browser()?.browserType().name() === "webkit" ? "Alt+" : "";
  for (const key of [`${prefix}Tab`, `${prefix}Shift+Tab`]) {
    for (let step = 0; step < MAX_TABS; step += 1) {
      if (await isFocused(target)) {
        expect(await hasVisibleFocus(target), "foco visível").toBe(true);
        return;
      }
      await page.keyboard.press(key);
    }
  }
  throw new Error("o controle não foi alcançado pela tabulação");
}

/** Alcança o controle e o aciona com `Enter`. */
async function activate(page: Page, target: Locator) {
  await reach(page, target);
  await page.keyboard.press("Enter");
}

/** Alcança o campo, digita o valor e aplica com `Enter`. */
async function typeInto(page: Page, target: Locator, text: string) {
  await reach(page, target);
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type(text);
  await page.keyboard.press("Enter");
}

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
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  expect(box?.width ?? 0).toBeGreaterThanOrEqual(24);
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(24);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
  await waitForIdle(page);
});

test("inserir, medir, mover, girar, pintar, renomear, duplicar, remover e desfazer, só com o teclado e sem a cena (US-011 cenários 1 e 2, SC-018)", async ({
  page,
}) => {
  test.slow();

  // US-001: o catálogo e a busca, depois a inserção no ambiente escolhido pela lista (US-002).
  await activate(page, roomButton(page, "Sala de estar"));
  await expect(title(page)).toHaveText("Sala de estar");
  await activate(page, add(page));
  await expect(add(page)).toHaveAttribute("aria-expanded", "true");
  await expect(catalog(page)).toBeVisible();
  await typeInto(page, catalog(page).getByLabel("Buscar objeto"), "Sofá");
  await activate(
    page,
    catalog(page).getByRole("button", { name: "Inserir Sofá", exact: true }),
  );
  await expect(title(page)).toHaveText("Sofá");
  await expect(announced(page, /Sofá/).first()).toBeVisible();

  // US-003: uma medida.
  await typeInto(page, field(page, "Largura"), "2,15");
  await expect(field(page, "Largura")).toHaveValue("2,15");
  await expect(announced(page, /^Sofá, largura: 2,15\u00a0m$/)).toHaveCount(1);

  // US-004: mover, e o anúncio diz o que mudou em palavras, sem coordenadas.
  await activate(
    page,
    move(page).getByRole("button", { name: "Para a frente" }),
  );
  await expect(announced(page, "Sofá movido 10 cm para a frente")).toHaveCount(
    1,
  );
  await activate(
    page,
    move(page).getByRole("button", { name: "Para a direita" }),
  );
  await expect(announced(page, "Sofá movido 10 cm para a direita")).toHaveCount(
    1,
  );

  // US-004: levar para outro ambiente, pela lista de ambientes.
  await activate(
    page,
    panel(page).getByRole("button", { name: "Levar para o ambiente…" }),
  );
  await activate(
    page,
    panel(page)
      .getByRole("group", { name: "Ambientes" })
      .getByRole("button", { name: "Quarto" }),
  );
  await expect(
    panel(page).locator('dt:text-is("Ambiente:") + dd'),
  ).toContainText("Quarto");

  // US-005: girar, pelo botão e pelo campo em graus.
  await activate(
    page,
    rotate(page).getByRole("button", { name: "Girar 90° para a esquerda" }),
  );
  await expect(announced(page, "Sofá girado para 90°")).toHaveCount(1);
  await expect(panel(page)).toContainText("Giro atual: 90°");
  await typeInto(
    page,
    panel(page).getByRole("textbox", { name: "Giro em graus", exact: true }),
    "45",
  );
  await expect(panel(page)).toContainText("Giro atual: 45°");

  // US-008: cor e nome.
  await activate(page, swatch(page, "Azul petróleo"));
  await expect(swatch(page, "Azul petróleo")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(announced(page, "Sofá, cor: Azul petróleo")).toHaveCount(1);
  await typeInto(page, nameField(page), "Sofá da sala");
  await expect(announced(page, "Nome alterado para Sofá da sala")).toHaveCount(
    1,
  );
  await expect(title(page)).toHaveText("Sofá da sala");

  // US-009: duplicar. O foco vai para o título da cópia, e não se perde. O nome da cópia segue o do tipo (FR-112).
  const items = () => list(page).getByRole("listitem");
  const total = await items().count();
  await activate(page, panel(page).getByRole("button", { name: /^Duplicar/ }));
  await expect(announced(page, /^Cópia criada: /)).toHaveCount(1);
  await expect(title(page)).toBeFocused();
  const copy = (await title(page).textContent()) ?? "";
  expect(copy).not.toBe("Sofá da sala");
  await expect(items()).toHaveCount(total + 1);

  // US-009: remover a cópia, e o foco vai para o botão que abre o catálogo.
  await activate(page, panel(page).getByRole("button", { name: /^Remover/ }));
  await expect(
    announced(page, `${copy} removido. Use Desfazer para trazer de volta`),
  ).toHaveCount(1);
  await expect(add(page)).toBeFocused();
  await expect(items()).toHaveCount(total);

  // Desfazer, também só com o teclado: a cópia volta, e o objeto renomeado continua.
  await activate(page, undo(page));
  await expect(items()).toHaveCount(total + 1);
  await expect(objectButton(page, /^Sofá da sala/)).toHaveCount(1);
});

test("cada controle do painel e da lista tem nome acessível e entra na ordem de tabulação (NFR-003, US-011 cenário 1)", async ({
  page,
}) => {
  await activate(page, roomButton(page, "Sala de estar"));
  await activate(page, add(page));
  await activate(
    page,
    catalog(page).getByRole("button", { name: "Inserir Sofá", exact: true }),
  );
  await expect(title(page)).toHaveText("Sofá");

  const controls = panel(page).locator("button, input, select, textarea");
  const count = await controls.count();
  expect(count).toBeGreaterThan(10);
  for (let index = 0; index < count; index += 1) {
    const control = controls.nth(index);
    // Todo controle do painel tem nome acessível, e nenhum fica fora da ordem de tabulação.
    const named = await control.evaluate(
      (element) =>
        (element.getAttribute("aria-label") ?? "") !== "" ||
        (element.getAttribute("aria-labelledby") ?? "") !== "" ||
        element.textContent.trim() !== "" ||
        ((element as HTMLInputElement).labels?.length ?? 0) > 0,
    );
    expect(named, `controle ${String(index)} sem nome`).toBe(true);
    expect(await control.getAttribute("tabindex")).not.toBe("-1");
  }
});

test.describe("a 360 px, por toque", () => {
  test.use({
    viewport: { width: 360, height: 740 },
    hasTouch: true,
    isMobile: true,
  });

  test("abrir o catálogo, inserir, selecionar pela lista, mudar medidas, mover, girar, pintar, duplicar, remover e desfazer, sem arraste e sem rolagem lateral (US-011 cenário 3, NFR-004, SC-018)", async ({
    page,
  }) => {
    test.slow();
    await expectNoSidewaysScroll(page);

    // Escolher o ambiente pela lista e abrir o catálogo.
    const room = roomButton(page, "Sala de estar");
    await room.scrollIntoViewIfNeeded();
    await expectTargetSize(room);
    await room.tap();
    await expect(title(page)).toHaveText("Sala de estar");
    await add(page).scrollIntoViewIfNeeded();
    await expectTargetSize(add(page));
    await add(page).tap();
    await expect(catalog(page)).toBeVisible();
    await expectNoSidewaysScroll(page);

    // Inserir pela busca.
    const search = catalog(page).getByLabel("Buscar objeto");
    await search.fill("Sofá");
    const insert = catalog(page).getByRole("button", {
      name: "Inserir Sofá",
      exact: true,
    });
    await expectTargetSize(insert);
    await insert.tap();
    await expect(title(page)).toHaveText("Sofá");
    await expectNoSidewaysScroll(page);

    // Selecionar o ambiente e voltar ao objeto, pela lista.
    await room.scrollIntoViewIfNeeded();
    await room.tap();
    await expect(title(page)).toHaveText("Sala de estar");
    const sofa = objectButton(page, /^Sofá/).first();
    await sofa.scrollIntoViewIfNeeded();
    await expectTargetSize(sofa);
    await sofa.tap();
    await expect(title(page)).toHaveText("Sofá");

    // Medidas.
    const width = field(page, "Largura");
    await width.scrollIntoViewIfNeeded();
    await width.tap();
    await width.fill("2,15");
    await width.press("Enter");
    await expect(width).toHaveValue("2,15");
    await expectNoSidewaysScroll(page);

    // Mover e girar pelo painel.
    const front = move(page).getByRole("button", { name: "Para a frente" });
    await front.scrollIntoViewIfNeeded();
    await expectTargetSize(front);
    await front.tap();
    await expect(
      announced(page, "Sofá movido 10 cm para a frente"),
    ).toHaveCount(1);
    const turn = rotate(page).getByRole("button", {
      name: "Girar 90° para a esquerda",
    });
    await turn.scrollIntoViewIfNeeded();
    await expectTargetSize(turn);
    await turn.tap();
    await expect(announced(page, "Sofá girado para 90°")).toHaveCount(1);
    await expectNoSidewaysScroll(page);

    // Cor, duplicar e remover.
    const color = swatch(page, "Azul petróleo");
    await color.scrollIntoViewIfNeeded();
    await expectTargetSize(color);
    await color.tap();
    await expect(color).toHaveAttribute("aria-pressed", "true");
    const items = () => list(page).getByRole("listitem");
    const total = await items().count();
    const duplicate = panel(page).getByRole("button", { name: /^Duplicar/ });
    await duplicate.scrollIntoViewIfNeeded();
    await expectTargetSize(duplicate);
    await duplicate.tap();
    await expect(announced(page, /^Cópia criada: /)).toHaveCount(1);
    await expect(items()).toHaveCount(total + 1);
    const copy = (await title(page).textContent()) ?? "";
    const remove = panel(page).getByRole("button", { name: /^Remover/ });
    await remove.scrollIntoViewIfNeeded();
    await expectTargetSize(remove);
    await remove.tap();
    await expect(
      announced(page, `${copy} removido. Use Desfazer para trazer de volta`),
    ).toHaveCount(1);
    await expect(items()).toHaveCount(total);
    await expectNoSidewaysScroll(page);

    // Desfazer, e a cópia volta.
    await undo(page).scrollIntoViewIfNeeded();
    await expectTargetSize(undo(page));
    await undo(page).tap();
    await expect(items()).toHaveCount(total + 1);
    await expectNoSidewaysScroll(page);
  });
});
