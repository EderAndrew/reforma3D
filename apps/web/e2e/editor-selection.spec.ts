import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import {
  draws,
  imageOfScene,
  instrumentWebGL,
  isSameScene,
  readProbe,
  waitForIdle,
} from "./webgl-probe";

/**
 * Selecionar um elemento em `/visualizacao` (SPEC-004, US-001, SC-001, SC-002, SC-022, V5, V6), na Fixture F. O que está
 * selecionado é lido no painel: a aplicação não expõe nada para os testes.
 */
const region = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const canvas = (page: Page) => region(page, "Casa em 3D").locator("canvas");
const panel = (page: Page) => region(page, "Elemento selecionado");
const selected = (page: Page) => panel(page).getByRole("heading", { level: 3 });
const list = (page: Page) => region(page, "Elementos da casa");
const item = (page: Page, name: string) =>
  list(page).getByRole("button", { name, exact: true }).first();
const mode = (page: Page, name: string) =>
  page.getByRole("radio", { name }).click();

const ROOMS = ["Sala de estar", "Cozinha", "Quarto", "Banheiro", "Lavanderia"];
const SOUTH = "Parede externa (Sala de estar, Quarto)";
const EAST = "Parede externa (Quarto, Banheiro)";
const WEST = "Parede externa (Sala de estar, Cozinha)";
const NORTH = "Parede externa (Cozinha, Lavanderia, Banheiro)";
const MIDDLE = "Parede entre Sala de estar / Cozinha e Quarto / Lavanderia";
const WALLS = [
  SOUTH,
  EAST,
  WEST,
  NORTH,
  MIDDLE,
  "Parede entre Lavanderia / Banheiro e Quarto",
  "Parede entre Lavanderia e Banheiro",
  "Divisória em Sala de estar",
];
const OPENINGS = [
  "Porta em Sala de estar",
  "Janela em Sala de estar",
  "Porta entre Sala de estar e Quarto",
  "Passagem entre Cozinha e Lavanderia",
  "Janela em Cozinha",
  "Porta entre Banheiro e Quarto",
  "Porta em Lavanderia",
  "Janela em Quarto",
  "Janela em Banheiro",
];

const boxOf = async (page: Page) => {
  const box = await canvas(page).boundingBox();
  if (!box) throw new Error("sem canvas");
  return box;
};

/** O nome no painel depois de a tela se atualizar, ou `null` sem seleção. */
const nameShown = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<string | null>((resolve) => {
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            const title = [...document.querySelectorAll("section h2")].find(
              ({ textContent }) => textContent === "Elemento selecionado",
            );
            const name = title?.closest("section")?.querySelector("h3");
            resolve(name?.textContent ?? null);
          }),
        );
      }),
  );

/** Tudo o que uma grade de cliques sobre a cena seleciona. */
async function sweep(page: Page, columns = 24, rows = 16) {
  // Usar um controle pode ter rolado a página: um ponto fora da janela não é clicado.
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  const { x, y, width, height } = await boxOf(page);
  const found = new Set<string>();
  for (let row = 0; row < rows; row += 1)
    for (let column = 0; column < columns; column += 1) {
      await page.mouse.click(
        x + ((column + 0.5) * width) / columns,
        y + ((row + 0.5) * height) / rows,
      );
      const name = await nameShown(page);
      if (name) found.add(name);
    }
  return found;
}

/** Na vista superior, um ponto da planta, em mm. O enquadramento é o de `frameTop`: a planta ocupa 84% da tela. */
async function planPoint(page: Page, xMm: number, yMm: number) {
  const { x, y, width, height } = await boxOf(page);
  const scale = Math.min((width * 0.84) / 10_300, (height * 0.84) / 6_400);
  return {
    x: x + width / 2 + (xMm - 5_000) * scale,
    y: y + height / 2 - (yMm - 3_050) * scale,
  };
}
const clickPlan = async (page: Page, xMm: number, yMm: number) => {
  const point = await planPoint(page, xMm, yMm);
  await page.mouse.click(point.x, point.y);
};

test.beforeEach(async ({ page }) => {
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
  await waitForIdle(page);
});

test("todo elemento é selecionado pela lista, só com o teclado, e o foco não sai dela (SC-001, FR-023)", async ({
  page,
}) => {
  test.slow();
  const buttons = list(page).getByRole("listitem").getByRole("button");
  const names = await buttons.evaluateAll((all) =>
    all.map(({ textContent }) => textContent),
  );
  for (const name of [...ROOMS, ...WALLS, ...OPENINGS])
    expect(names, name).toContain(name);
  // Cada lado para onde um ambiente olha, e os quatro lados de fora.
  expect(names.filter((name) => name.includes(", lado: "))).toHaveLength(20);
  expect(names.filter((name) => name.endsWith("lado de fora"))).toHaveLength(4);

  await list(page).getByRole("button", { name: "Recolher" }).focus();
  // O Safari só põe botões na ordem de tabulação com `Option+Tab` (SPEC-005, validation/browsers.md).
  const tab =
    page.context().browser()?.browserType().name() === "webkit"
      ? "Alt+Tab"
      : "Tab";
  for (const name of names) {
    await page.keyboard.press(tab);
    await page.keyboard.press("Enter");
    await expect(selected(page)).toHaveText(name);
    await expect(page.locator(":focus")).toHaveText(name);
    await expect(page.locator(":focus")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  }
  await expect(
    page.getByRole("status").filter({ hasText: "selecionado" }),
  ).toHaveText(`${names.at(-1) ?? ""}, selecionado`);
});

test("na vista superior, um clique seleciona cada ambiente, parede e abertura (SC-001)", async ({
  page,
}) => {
  // Alta o bastante para a cena caber inteira: um clique fora da janela não chega a ela.
  await page.setViewportSize({ width: 1280, height: 1000 });
  await mode(page, "Vista superior");
  await waitForIdle(page);
  const points: readonly (readonly [string, number, number])[] = [
    ["Sala de estar", 3_500, 1_800],
    ["Cozinha", 2_500, 5_000],
    ["Quarto", 8_500, 1_500],
    ["Banheiro", 9_300, 5_200],
    ["Lavanderia", 6_500, 5_700],
    [SOUTH, 9_900, -75],
    [EAST, 10_075, 200],
    [NORTH, 300, 6_175],
    [WEST, -75, 3_000],
    [MIDDLE, 5_950, 2_500],
    ["Divisória em Sala de estar", 1_550, 600],
    ["Porta em Sala de estar", 750, -75],
    ["Janela em Sala de estar", 4_000, -75],
    ["Porta entre Sala de estar e Quarto", 5_950, 900],
    ["Passagem entre Cozinha e Lavanderia", 5_950, 4_450],
  ];
  for (const [name, x, y] of points) {
    await clickPlan(page, x, y);
    await expect(selected(page), name).toHaveText(name);
  }
});

test("na visão 3D, o clique seleciona o visível mais próximo, e nunca o que está oculto (SC-001, SC-002)", async ({
  page,
}) => {
  // São 1.344 cliques, com dois quadros cada: 50 s sozinho, e bem mais junto com os outros.
  test.setTimeout(180_000);
  // A grade de cliques foi ajustada a um canvas de cerca de 856 por 530 px: a janela da Cozinha e a Lavanderia são
  // alvos pequenos. A cena agora divide a largura com duas colunas (docs/design-system.md, layout do editor), e com
  // 1280 px o canvas teria 640. Com 1496 por 720, ele volta ao tamanho de antes.
  await page.setViewportSize({ width: 1496, height: 720 });
  await waitForIdle(page);
  const found = await sweep(page);
  for (const room of ROOMS) expect(found).toContain(room);
  // O lado clicado, e não a parede inteira (FR-021), e o vidro leva à janela (EC-02).
  expect(found).toContain(`${NORTH}, lado: Cozinha`);
  expect(found).toContain(`${WEST}, lado: Sala de estar`);
  expect(found).toContain("Janela em Cozinha");
  // As paredes da frente estão ocultas: só a marca no chão leva a elas (EC-04).
  for (const name of found)
    if (name.startsWith(SOUTH) || name.startsWith(EAST))
      expect([SOUTH, EAST]).toContain(name);
  expect(found).not.toContain("Janela em Sala de estar");
  expect(found).not.toContain("Janela em Quarto");

  // Visíveis, passam a ser alcançadas.
  await page.getByRole("switch", { name: "Ocultar paredes da frente" }).click();
  await waitForIdle(page);
  // Vista de cima, a janela é uma faixa estreita: pede linhas mais próximas.
  const shown = await sweep(page, 24, 40);
  expect(shown).toContain(`${SOUTH}, lado de fora`);
  expect(shown).toContain("Janela em Sala de estar");
});

test("na visão interna, o clique seleciona o que está à vista, e a lista alcança o resto sem mover a câmera (EC-07)", async ({
  page,
}) => {
  await mode(page, "Visão interna");
  await waitForIdle(page);
  const { x, y, width, height } = await boxOf(page);
  await page.mouse.click(x + width / 2, y + height / 2);
  await expect(selected(page)).toContainText("Sala de estar");

  await page.keyboard.press("Escape");
  await page.mouse.move(1, 1);
  await waitForIdle(page);
  const before = await imageOfScene(canvas(page));
  await item(page, "Banheiro").click();
  await expect(selected(page)).toHaveText("Banheiro");
  await expect(panel(page)).toContainText("pode não estar à vista");
  await panel(page).getByRole("button", { name: "Limpar seleção" }).click();
  await waitForIdle(page);
  expect(
    await isSameScene(page, await imageOfScene(canvas(page)), before),
  ).toBe(true);
});

test("mover a câmera sobre uma parede não seleciona nem cancela (FR-025, SC-002)", async ({
  page,
}) => {
  const { x, y, width, height } = await boxOf(page);
  const [cx, cy] = [x + width / 2, y + height / 2];
  const drag = async () => {
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + 60, cy + 10, { steps: 4 });
    // Volta ao ponto de partida: o que conta é o caminho, e não só onde soltou.
    await page.mouse.move(cx, cy, { steps: 4 });
    await page.mouse.up();
  };
  for (const name of ["Visão 3D", "Vista superior", "Visão interna"]) {
    await mode(page, name);
    await waitForIdle(page);
    await drag();
    expect(await nameShown(page), name).toBeNull();
    await item(page, MIDDLE).click();
    await drag();
    await expect(selected(page), name).toHaveText(MIDDLE);
    await page.keyboard.press("Escape");
  }
});

test("do lado à parede inteira, e de volta (FR-021)", async ({ page }) => {
  await item(page, `${MIDDLE}, lado: Quarto`).click();
  await expect(panel(page)).toContainText("Lado de parede");
  await panel(page)
    .getByRole("button", { name: "Selecionar a parede inteira" })
    .click();
  await expect(selected(page)).toHaveText(MIDDLE);
  await panel(page)
    .getByRole("button", { name: "Selecionar lado: Cozinha" })
    .click();
  await expect(selected(page)).toHaveText(`${MIDDLE}, lado: Cozinha`);
});

test("cancela por clique fora da casa, por Esc e pelo botão (FR-023, EC-08)", async ({
  page,
}) => {
  const { x, y } = await boxOf(page);
  const cancel = [
    () => page.mouse.click(x + 15, y + 15),
    () => page.keyboard.press("Escape"),
    () => panel(page).getByRole("button", { name: "Limpar seleção" }).click(),
  ];
  for (const by of cancel) {
    await item(page, "Cozinha").click();
    await expect(selected(page)).toHaveText("Cozinha");
    await by();
    await expect(panel(page)).toHaveCount(0);
    await expect(region(page, "Sobre a casa")).toBeVisible();
    await expect(
      page.getByRole("status").filter({ hasText: "Seleção limpa" }),
    ).toHaveCount(1);
  }
});

test("parede oculta: selecionada pela lista, com a marca no chão e o aviso, também ao girar (EC-05, EC-06)", async ({
  page,
}) => {
  const start = await imageOfScene(canvas(page));
  await item(page, SOUTH).click();
  await expect(panel(page)).toContainText(
    "Esta parede está oculta nesta visão. A marca no chão mostra onde ela fica.",
  );
  await waitForIdle(page);
  expect(await isSameScene(page, await imageOfScene(canvas(page)), start)).toBe(
    false,
  );

  await page.getByRole("switch", { name: "Ocultar paredes da frente" }).click();
  await expect(panel(page)).not.toContainText("oculta nesta visão");
  await page.getByRole("switch", { name: "Ocultar paredes da frente" }).click();
  await expect(panel(page)).toContainText("oculta nesta visão");

  // Outra parede, visível agora, some ao girar e continua selecionada.
  await item(page, WEST).click();
  await expect(panel(page)).not.toContainText("oculta nesta visão");
  const right = page.getByRole("button", { name: "Girar para a direita" });
  const notice = panel(page).getByText("oculta nesta visão");
  for (let turn = 0; turn < 24 && (await notice.count()) === 0; turn += 1) {
    await right.click();
    await waitForIdle(page);
  }
  await expect(notice).toBeVisible();
  await expect(selected(page)).toHaveText(WEST);
});

test("o destaque aparece nos três modos e some com a seleção, sem deixar nada (FR-030, FR-032)", async ({
  page,
}) => {
  for (const name of ["Visão 3D", "Vista superior", "Visão interna"]) {
    await mode(page, name);
    await waitForIdle(page);
    const before = await imageOfScene(canvas(page));
    const { inUse } = (await readProbe(page)).resources;
    await item(page, "Sala de estar").click();
    await waitForIdle(page);
    expect(
      await isSameScene(page, await imageOfScene(canvas(page)), before),
      name,
    ).toBe(false);
    await page.keyboard.press("Escape");
    await waitForIdle(page);
    expect(
      await isSameScene(page, await imageOfScene(canvas(page)), before),
      name,
    ).toBe(true);
    expect((await readProbe(page)).resources.inUse.Buffer, name).toBe(
      inUse.Buffer,
    );
  }
});

test("selecionar não refaz a geometria, e a cena parada não desenha, com e sem seleção (SC-022, ADR-0002)", async ({
  page,
}) => {
  test.slow();
  const model = (await readProbe(page)).resources.inUse.Buffer;
  const still = async (label: string) => {
    await waitForIdle(page);
    const before = await draws(page);
    await page.waitForTimeout(5_000);
    expect(await draws(page), label).toBe(before);
  };
  await still("sem seleção");

  const { deleted } = (await readProbe(page)).resources;
  await item(page, MIDDLE).click();
  await waitForIdle(page);
  // Nenhum buffer do modelo foi apagado: refazer a cena apagaria todos.
  const after = (await readProbe(page)).resources;
  expect(after.deleted.Buffer).toBe(deleted.Buffer);
  expect(after.inUse.Buffer - model).toBeLessThan(model / 2);
  await still("com seleção");

  // O ponteiro parado sobre um elemento também não mantém a cena desenhando.
  const { x, y, width, height } = await boxOf(page);
  await page.mouse.move(x + width / 2, y + height / 2);
  await still("com o ponteiro sobre a casa");
});
