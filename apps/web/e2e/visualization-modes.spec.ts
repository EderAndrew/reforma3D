import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import {
  draws,
  instrumentWebGL,
  waitForIdle,
  imageOfScene,
  isSameScene,
} from "./webgl-probe";

/**
 * Modos de visualização em `/visualizacao` (SPEC-003, US-005, SC-010). As imagens são comparadas só com outras da mesma
 * execução: o desenho por software da CI não é igual ao de uma GPU.
 */
const controls = (page: Page) =>
  page.getByRole("region", { name: "Controles de visualização" });
const scene = (page: Page) => page.getByRole("region", { name: "Casa em 3D" });
const mode = (page: Page, name: string) =>
  controls(page)
    .getByRole("radiogroup", { name: "Modo" })
    .getByRole("radio", { name });
const room = (page: Page, name: string) =>
  controls(page)
    .getByRole("radiogroup", { name: "Ambiente" })
    .getByRole("radio", { name });
const status = (page: Page) =>
  controls(page).getByRole("status").filter({ hasText: "Modo atual" });

/** O grupo de rádio só escolhe com a tecla ainda pressionada quando o foco muda, como numa pessoa digitando. */
const arrow = (page: Page, key: "ArrowDown" | "ArrowUp") =>
  page.keyboard.press(key, { delay: 80 });

async function imageOf(page: Page) {
  await waitForIdle(page);
  return imageOfScene(scene(page).locator("canvas"));
}

/** Arrasta a partir do centro da cena. */
async function drag(page: Page, dx: number, dy: number) {
  const box = await scene(page).locator("canvas").boundingBox();
  if (!box) throw new Error("sem canvas");
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 5 });
  await page.mouse.up();
}

test.describe("modos de visualização", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(instrumentWebGL);
    await page.goto("/visualizacao");
    await expect(scene(page).locator("canvas")).toBeVisible({
      timeout: 15_000,
    });
    await expect(mode(page, "Visão 3D")).toBeEnabled();
  });

  test("passa pelos três modos e pelos ambientes só com o teclado (SC-010)", async ({
    page,
  }) => {
    await expect(mode(page, "Visão 3D")).toBeChecked();
    await expect(status(page)).toHaveText("Modo atual: Visão 3D");
    const overview = await imageOf(page);

    await page.keyboard.press("Tab");
    while (
      !(await mode(page, "Visão 3D").evaluate(
        (radio) => radio === document.activeElement,
      ))
    )
      await page.keyboard.press("Tab");

    await arrow(page, "ArrowDown");
    await expect(mode(page, "Vista superior")).toBeChecked();
    await expect(status(page)).toHaveText("Modo atual: Vista superior");
    await expect(scene(page)).toHaveAccessibleDescription(/em planta/);
    const top = await imageOf(page);
    expect(top.equals(overview)).toBe(false);

    await arrow(page, "ArrowDown");
    await expect(mode(page, "Visão interna")).toBeChecked();
    await expect(status(page)).toHaveText(
      "Modo atual: Visão interna · Sala de estar",
    );
    const living = await imageOf(page);
    expect(living.equals(top)).toBe(false);

    await page.keyboard.press("Tab");
    await expect(room(page, "Sala de estar")).toBeFocused();
    const seen = [living];
    for (const name of ["Cozinha", "Quarto", "Banheiro", "Lavanderia"]) {
      await arrow(page, "ArrowDown");
      await expect(room(page, name)).toBeChecked();
      await expect(status(page)).toHaveText(
        `Modo atual: Visão interna · ${name}`,
      );
      await expect(scene(page)).toHaveAccessibleDescription(
        new RegExp(`^${name}, por dentro`),
      );
      const image = await imageOf(page);
      expect(seen.some((other) => other.equals(image))).toBe(false);
      seen.push(image);
    }

    // De volta: a mesma imagem do início, e o ambiente escolhido é mantido.
    await page.keyboard.press("Shift+Tab");
    await arrow(page, "ArrowDown");
    await expect(mode(page, "Visão 3D")).toBeChecked();
    expect(await isSameScene(page, await imageOf(page), overview)).toBe(true);
    await arrow(page, "ArrowUp");
    await expect(room(page, "Lavanderia")).toBeChecked();
  });

  test("vista superior: mostra a casa inteira, move e aproxima, e recomeça ao voltar", async ({
    page,
  }) => {
    await mode(page, "Vista superior").click();
    const start = await imageOf(page);

    await drag(page, 120, 60);
    const moved = await imageOf(page);
    expect(moved.equals(start)).toBe(false);
    await page.mouse.wheel(0, -300);
    expect((await imageOf(page)).equals(moved)).toBe(false);

    await mode(page, "Visão 3D").click();
    await mode(page, "Vista superior").click();
    expect(await isSameScene(page, await imageOf(page), start)).toBe(true);
  });

  test("visão interna: arrastar gira sem sair do lugar, e a roda não aproxima", async ({
    page,
  }) => {
    await mode(page, "Visão interna").click();
    const start = await imageOf(page);

    await drag(page, 150, 0);
    const turned = await imageOf(page);
    expect(turned.equals(start)).toBe(false);
    await page.mouse.wheel(0, -300);
    expect(await isSameScene(page, await imageOf(page), turned)).toBe(true);
    await drag(page, 0, 100);
    expect((await imageOf(page)).equals(turned)).toBe(false);
  });

  test("os nomes ficam na visão 3D e na vista superior, e não na interna", async ({
    page,
  }) => {
    const label = scene(page).getByText("Cozinha", { exact: true });
    await expect(label).toBeVisible();
    await mode(page, "Vista superior").click();
    await expect(label).toBeVisible();
    await mode(page, "Visão interna").click();
    await expect(label).toBeHidden();
    await mode(page, "Visão 3D").click();
    await expect(label).toBeVisible();
  });

  test("redimensionar mantém o modo e a proporção (FR-101)", async ({
    page,
  }) => {
    for (const name of ["Vista superior", "Visão interna"]) {
      await mode(page, name).click();
      const start = await imageOf(page);
      await page.setViewportSize({ width: 390, height: 844 });
      expect((await imageOf(page)).equals(start)).toBe(false);
      await page.setViewportSize({ width: 1280, height: 720 });
      await expect(mode(page, name)).toBeChecked();
      expect(await isSameScene(page, await imageOf(page), start)).toBe(true);
    }
  });

  test("parada, não desenha quadros novos em nenhum modo (FR-150)", async ({
    page,
  }) => {
    for (const name of ["Vista superior", "Visão interna"]) {
      await mode(page, name).click();
      await waitForIdle(page);
      const before = await draws(page);
      await page.waitForTimeout(2_000);
      expect(await draws(page)).toBe(before);
    }
  });
});

test("sem cena, os controles ficam desabilitados e as informações continuam", async ({
  page,
}) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto("/visualizacao");
  await expect(scene(page)).toContainText("não suporta a visualização 3D");
  for (const name of ["Visão 3D", "Vista superior", "Visão interna"])
    await expect(mode(page, name)).toBeDisabled();
  await expect(
    page.getByRole("region", { name: "Sobre a casa" }),
  ).toContainText("Cozinha");
});
