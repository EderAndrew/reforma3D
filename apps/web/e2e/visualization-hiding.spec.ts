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
 * Ocultação das paredes da frente e sombras em `/visualizacao` (SPEC-003, US-007, SC-012). Que paredes somem em cada
 * ângulo é conferido sem GPU, em `packages/renderer`. Aqui, as imagens são comparadas com outras da mesma execução.
 */
const controls = (page: Page) =>
  page.getByRole("region", { name: "Controles de visualização" });
const canvas = (page: Page) =>
  page.getByRole("region", { name: "Casa em 3D" }).locator("canvas");
const walls = (page: Page) =>
  controls(page).getByRole("switch", { name: "Ocultar paredes da frente" });
const shadows = (page: Page) =>
  controls(page).getByRole("switch", { name: "Sombras" });
const hidingStatus = (page: Page) =>
  controls(page).getByRole("status").filter({ hasText: "Ocultação" });
const choose = (page: Page, mode: string) =>
  controls(page).getByRole("radio", { name: mode }).click();
const press = (page: Page, name: string) =>
  controls(page).getByRole("button", { name, exact: true }).click();

async function imageOf(page: Page) {
  await waitForIdle(page);
  return imageOfScene(canvas(page));
}

/** Quantos pixels da cena têm a cor da moldura, que só portas e janelas têm. */
async function framePixels(page: Page) {
  const image = (await imageOf(page)).toString("base64");
  return page.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes]));
    const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext(
      "2d",
    );
    if (!context) throw new Error("sem canvas 2D");
    context.drawImage(bitmap, 0, 0);
    const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height);
    let count = 0;
    for (let at = 0; at < data.length; at += 4) {
      const [r = 0, g = 0, b = 0] = data.subarray(at, at + 3);
      // Cinza escuro, sem o verde do topo das paredes.
      if (g > 40 && g < 110 && g - r < 16 && Math.abs(g - b) < 16) count += 1;
    }
    return count;
  }, image);
}

// Alta o bastante para a página caber inteira: rolar move a cena na tela, e isso já muda a captura.
test.use({ viewport: { width: 1280, height: 1900 } });

test.describe("exibição", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(instrumentWebGL);
    await page.goto("/visualizacao");
    await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
    await expect(walls(page)).toBeEnabled();
  });

  test("começa ligada. Desligar e ligar muda a imagem e volta à inicial, com o estado em texto", async ({
    page,
  }) => {
    await expect(walls(page)).toBeChecked();
    await expect(hidingStatus(page)).toHaveText("Ocultação ligada");
    const start = await imageOf(page);

    await walls(page).click();
    await expect(walls(page)).not.toBeChecked();
    await expect(hidingStatus(page)).toHaveText("Ocultação desligada");
    expect((await imageOf(page)).equals(start)).toBe(false);

    await walls(page).click();
    await expect(hidingStatus(page)).toHaveText("Ocultação ligada");
    expect(await isSameScene(page, await imageOf(page), start)).toBe(true);
  });

  test("as molduras de uma parede oculta somem com ela (FR-122)", async ({
    page,
  }) => {
    const hidden = await framePixels(page);
    await walls(page).click();
    expect(await framePixels(page)).toBeGreaterThan(hidden * 1.2);
  });

  test("acompanha a câmera: depois de meia volta, a imagem também muda ao desligar", async ({
    page,
  }) => {
    test.slow();
    const start = await imageOf(page);
    for (let turn = 0; turn < 12; turn += 1)
      await press(page, "Girar para a esquerda");
    const behind = await imageOf(page);
    await walls(page).click();
    expect((await imageOf(page)).equals(behind)).toBe(false);
    await walls(page).click();
    expect(await isSameScene(page, await imageOf(page), behind)).toBe(true);

    // A volta inteira devolve as mesmas paredes, e restaurar, a mesma imagem.
    await press(page, "Restaurar câmera");
    expect(await isSameScene(page, await imageOf(page), start)).toBe(true);
  });

  test("restaurar mantém a escolha de não ocultar (FR-116)", async ({
    page,
  }) => {
    await walls(page).click();
    const start = await imageOf(page);
    await press(page, "Girar para a direita");
    expect((await imageOf(page)).equals(start)).toBe(false);
    await press(page, "Restaurar câmera");
    expect(await isSameScene(page, await imageOf(page), start)).toBe(true);
    await expect(walls(page)).not.toBeChecked();
  });

  for (const isOn of [true, false])
    test(`nos outros modos fica desabilitada e mantém o valor (${isOn ? "ligada" : "desligada"}, FR-125)`, async ({
      page,
    }) => {
      const text = isOn ? "Ocultação ligada" : "Ocultação desligada";
      if (!isOn) await walls(page).click();
      const overview = await imageOf(page);
      for (const mode of ["Vista superior", "Visão interna"]) {
        await choose(page, mode);
        await expect(walls(page)).toBeDisabled();
        await expect(walls(page)).toBeChecked({ checked: isOn });
        await expect(walls(page)).toHaveAccessibleDescription(
          "Só vale na visão 3D. Neste modo, todas as paredes aparecem.",
        );
        await expect(hidingStatus(page)).toHaveText(text);
      }
      await choose(page, "Visão 3D");
      await expect(walls(page)).toBeEnabled();
      expect(await isSameScene(page, await imageOf(page), overview)).toBe(true);
    });

  test("a escolha não muda a vista superior nem a interna (FR-125)", async ({
    page,
  }) => {
    test.slow();
    const images: Buffer[] = [];
    for (const isOn of [true, false]) {
      await choose(page, "Visão 3D");
      if (!isOn) await walls(page).click();
      for (const mode of ["Vista superior", "Visão interna"]) {
        await choose(page, mode);
        images.push(await imageOf(page));
      }
    }
    const [topOn, insideOn, topOff, insideOff] = images;
    expect(
      topOn && topOff && (await isSameScene(page, topOn, topOff)),
      "vista superior",
    ).toBe(true);
    expect(
      insideOn && insideOff && (await isSameScene(page, insideOn, insideOff)),
      "interna",
    ).toBe(true);
  });

  test("as informações da casa não mudam (SC-012)", async ({ page }) => {
    const summary = page.getByRole("region", { name: "Sobre a casa" });
    const before = await summary.innerText();
    await walls(page).click();
    await press(page, "Girar para a esquerda");
    await walls(page).click();
    await press(page, "Inclinar para baixo");
    expect(await summary.innerText()).toBe(before);
  });

  for (const mode of ["Visão 3D", "Vista superior", "Visão interna"])
    test(`${mode}: desligar as sombras muda a imagem, e ligar a devolve (FR-091)`, async ({
      page,
    }) => {
      await choose(page, mode);
      await expect(shadows(page)).toBeChecked();
      const start = await imageOf(page);
      await shadows(page).click();
      // De cima, sem luz inclinada na imagem, a sombra sobre os pisos ainda aparece.
      expect((await imageOf(page)).equals(start)).toBe(false);
      await shadows(page).click();
      expect(await isSameScene(page, await imageOf(page), start)).toBe(true);
    });

  test("com as sombras desligadas, mudar as paredes e religar dá a sombra certa", async ({
    page,
  }) => {
    test.slow();
    await walls(page).click();
    const allWalls = await imageOf(page);
    await walls(page).click();
    await shadows(page).click();
    await walls(page).click();
    await waitForIdle(page);
    await shadows(page).click();
    expect(await isSameScene(page, await imageOf(page), allWalls)).toBe(true);
  });

  test("volta igual, com as paredes ocultas, depois de perder o contexto (EC-41)", async ({
    page,
  }) => {
    await press(page, "Girar para a esquerda");
    const before = await imageOf(page);
    const restored = await page.evaluate(async () => {
      const gl = document.querySelector("canvas")?.getContext("webgl2");
      const extension = gl?.getExtension("WEBGL_lose_context");
      if (!gl || !extension) return false;
      extension.loseContext();
      await new Promise((resolve) => setTimeout(resolve, 300));
      extension.restoreContext();
      await new Promise((resolve) => setTimeout(resolve, 300));
      return !gl.isContextLost();
    });
    expect(restored).toBe(true);
    expect(await isSameScene(page, await imageOf(page), before)).toBe(true);
  });

  test("só com o teclado: alterna os dois interruptores (NFR-003)", async ({
    page,
  }) => {
    await controls(page)
      .getByRole("button", { name: "Restaurar câmera" })
      .focus();
    await page.keyboard.press("Tab");
    await expect(walls(page)).toBeFocused();
    await page.keyboard.press("Space");
    await expect(walls(page)).not.toBeChecked();
    await page.keyboard.press("Tab");
    await expect(shadows(page)).toBeFocused();
    await page.keyboard.press("Space");
    await expect(shadows(page)).not.toBeChecked();
  });

  test("parada, não desenha quadros novos (FR-150)", async ({ page }) => {
    await walls(page).click();
    await waitForIdle(page);
    const before = await draws(page);
    await page.waitForTimeout(2_000);
    expect(await draws(page)).toBe(before);
  });
});

test("sem cena, os interruptores ficam desabilitados", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto("/visualizacao");
  await expect(
    page.getByText("não suporta a visualização 3D").first(),
  ).toBeVisible();
  await expect(walls(page)).toBeDisabled();
  await expect(shadows(page)).toBeDisabled();
});
