import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { instrumentWebGL, waitForIdle } from "./webgl-probe";

/**
 * O layout do editor por tamanho de janela (docs/design-system.md, layout do editor). Em toda janela, a cena e a
 * descrição dela podem ser vistas inteiras: nada fica cortado sem rolagem.
 */
const region = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const scene = (page: Page) => region(page, "Casa em 3D");
const controls = (page: Page) => region(page, "Controles de visualização");
const list = (page: Page) => region(page, "Elementos da casa");
const check = (page: Page) => region(page, "Conferência do espaço");

async function open(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(scene(page).locator("canvas")).toBeVisible({ timeout: 15_000 });
  await waitForIdle(page);
}

const boxOf = async (target: ReturnType<typeof region>) => {
  const box = await target.boundingBox();
  if (!box) throw new Error("Elemento sem caixa na página");
  return box;
};

const pageScroll = (page: Page) =>
  page.evaluate(() => ({
    x: document.documentElement.scrollWidth - innerWidth,
    y: document.documentElement.scrollHeight - innerHeight,
  }));

for (const [width, height] of [
  [1024, 500],
  [1024, 768],
  [1279, 800],
  [1280, 600],
  [1280, 703],
  [1280, 704],
  [1440, 900],
] as const) {
  test(`${String(width)} × ${String(height)}: a cena e a descrição cabem na seção, e o que passa da janela tem rolagem`, async ({
    page,
  }) => {
    await open(page, width, height);
    const section = await boxOf(scene(page));
    const canvas = await boxOf(scene(page).locator("canvas"));
    const description = await boxOf(
      scene(page).getByText(/^Casa com 5 ambientes/),
    );
    const bottom = section.y + section.height + 1;
    expect(canvas.y + canvas.height).toBeLessThanOrEqual(bottom);
    expect(description.y + description.height).toBeLessThanOrEqual(bottom);

    const scroll = await pageScroll(page);
    expect(scroll.x).toBeLessThanOrEqual(0);
    expect(section.y + section.height).toBeLessThanOrEqual(
      height + scroll.y + 1,
    );

    // O resumo da conferência está à vista: em três colunas, no topo da coluna da direita; nas demais, sob a cena.
    const summary = await boxOf(check(page));
    if (width >= 1280 && height >= 704) {
      expect(summary.x).toBeGreaterThanOrEqual(section.x + section.width - 1);
      expect(summary.y + summary.height).toBeLessThanOrEqual(height + 1);
      expect((await boxOf(list(page))).y).toBeGreaterThanOrEqual(
        summary.y + summary.height - 1,
      );
    } else {
      expect(summary.y).toBeGreaterThanOrEqual(section.y + section.height - 1);
      expect(summary.x).toBeLessThan(section.x + section.width);
      expect(summary.y + summary.height).toBeLessThanOrEqual(
        height + scroll.y + 1,
      );
    }
    await expect(check(page)).toBeVisible();
  });
}

test("três colunas a partir de 1280 por 704 px: controles, cena e painel, sem rolagem da página", async ({
  page,
}) => {
  await open(page, 1280, 704);
  const left = await boxOf(controls(page));
  const middle = await boxOf(scene(page));
  const right = await boxOf(list(page));
  expect(left.x + left.width).toBeLessThanOrEqual(middle.x + 1);
  expect(middle.x + middle.width).toBeLessThanOrEqual(right.x + 1);
  expect((await pageScroll(page)).y).toBeLessThanOrEqual(0);
});

test("duas colunas abaixo disso: controles sob a cena, e o painel rola sem tirar a cena da vista", async ({
  page,
}) => {
  await open(page, 1024, 768);
  const before = await boxOf(scene(page));
  const below = await boxOf(controls(page));
  expect(before.width).toBeGreaterThanOrEqual(560);
  expect(below.y).toBeGreaterThanOrEqual(before.y + before.height);
  expect((await boxOf(list(page))).x).toBeGreaterThanOrEqual(
    before.x + before.width,
  );

  const title = page.getByRole("heading", { name: "Sobre a casa" });
  await title.hover();
  const start = await boxOf(title);
  await page.mouse.wheel(0, 200);
  await expect
    .poll(async () => (await boxOf(title)).y)
    .toBeLessThan(start.y - 100);
  expect((await boxOf(scene(page))).y).toBe(before.y);
});
