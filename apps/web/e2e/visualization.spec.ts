import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import {
  draws,
  instrumentWebGL,
  readProbe,
  waitForIdle,
  imageOfScene,
  isSameScene,
} from "./webgl-probe";

/**
 * Casa de referência em `/visualizacao` (SPEC-003, etapa 003.6, FR-175, SEC-006, SEC-007). A fixture `problems` reprova,
 * em todos os testes, violação de CSP, requisição a outra origem e erro no console.
 */
const house = (page: Page) => page.getByRole("region", { name: "Casa em 3D" });

async function openHouse(page: Page) {
  const response = await page.goto("/visualizacao");
  const canvas = house(page).locator("canvas");
  await expect(canvas).toBeVisible({ timeout: 15_000 });
  await waitForIdle(page);
  return { canvas, response };
}

test.describe("visualização da casa", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(instrumentWebGL);
  });

  test("carrega com título, região e descrição", async ({ page }) => {
    await openHouse(page);

    await expect(page).toHaveTitle("Casa de exemplo · Reforma3D");
    await expect(
      page.getByRole("heading", { level: 1, name: "Casa de exemplo" }),
    ).toBeVisible();
    await expect(house(page)).toHaveAccessibleDescription(/5 ambientes/);
  });

  test("desenha a casa, e não só o fundo", async ({ page }) => {
    const { canvas } = await openHouse(page);
    expect((await readProbe(page)).alive).toBe(1);

    // Um canvas no DOM não prova o desenho: o centro da imagem precisa ser diferente do canto, que é fundo. Sem a borda
    // arredondada do cartão: com densidade 2, como no Safari, o canto da imagem cai na curva dela.
    const image = (await imageOfScene(canvas)).toString("base64");
    const { center, corner } = await page.evaluate(async (base64) => {
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes]));
      const context = new OffscreenCanvas(
        bitmap.width,
        bitmap.height,
      ).getContext("2d");
      if (!context) throw new Error("sem canvas 2D");
      context.drawImage(bitmap, 0, 0);
      const at = (x: number, y: number) => [
        ...context.getImageData(Math.floor(x), Math.floor(y), 1, 1).data,
      ];
      return {
        center: at(bitmap.width / 2, bitmap.height / 2),
        corner: at(5, 5),
      };
    }, image);
    const difference = Math.max(
      ...center.map((value, index) => Math.abs(value - (corner[index] ?? 0))),
    );
    expect(corner).toEqual([0xf2, 0xf4, 0xf1, 255]);
    expect(difference).toBeGreaterThan(10);
  });

  test("mostra a casa inteira, com fundo em toda a margem, também depois de redimensionar (FR-100)", async ({
    page,
  }) => {
    const { canvas } = await openHouse(page);
    for (const viewport of [
      { width: 1280, height: 720 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(viewport);
      await waitForIdle(page);
      const image = (await imageOfScene(canvas)).toString("base64");
      const strays = await page.evaluate(async (base64) => {
        const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
        const bitmap = await createImageBitmap(new Blob([bytes]));
        const { width, height } = bitmap;
        const context = new OffscreenCanvas(width, height).getContext("2d");
        if (!context) throw new Error("sem canvas 2D");
        context.drawImage(bitmap, 0, 0);

        // 7% em vez de 8%, para os pixels de suavização da borda da casa. 16 px de fora, para a borda arredondada.
        const [marginX, marginY] = [width * 0.07, height * 0.07];
        const strips = [
          [16, 2, width - 32, marginY - 2],
          [16, height - marginY, width - 32, marginY - 2],
          [2, 16, marginX - 2, height - 32],
          [width - marginX, 16, marginX - 2, height - 32],
        ] as const;
        return strips
          .map(([x, y, w, h]) => context.getImageData(x, y, w, h).data)
          .flatMap((data) => [...data])
          .filter((value, at) => value !== [0xf2, 0xf4, 0xf1, 255][at % 4])
          .length;
      }, image);
      expect(strays).toBe(0);
    }
  });

  test("traz nome, ambientes e áreas úteis em texto (FR-161)", async ({
    page,
  }) => {
    await openHouse(page);
    const summary = page.getByRole("region", { name: "Sobre a casa" });
    await expect(summary).toContainText("Residência de referência");
    await expect(summary).toContainText(/Área útil\s*59,62\sm²/);
    await expect(summary.getByRole("listitem")).toHaveText([
      /Sala de estar\s*22,30\sm²/,
      /Cozinha\s*13,57\sm²/,
      /Quarto\s*14,00\sm²/,
      /Banheiro\s*5,00\sm²/,
      /Lavanderia\s*4,75\sm²/,
    ]);
    await expect(page.locator("main")).not.toContainText(
      /área total|construída/i,
    );
  });

  test("escreve o nome de cada ambiente na cena, oculto de leitores de tela (FR-043)", async ({
    page,
  }) => {
    await openHouse(page);
    const layer = house(page).locator("[aria-hidden=true]", {
      hasText: "Cozinha",
    });
    for (const name of [
      "Sala de estar",
      "Cozinha",
      "Quarto",
      "Banheiro",
      "Lavanderia",
    ])
      await expect(layer.getByText(name, { exact: true })).toBeVisible();
  });

  test("volta igual, inclusive as sombras, depois de perder o contexto", async ({
    page,
  }) => {
    const { canvas } = await openHouse(page);
    const before = await imageOfScene(canvas);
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
    await waitForIdle(page);
    expect(await isSameScene(page, await imageOfScene(canvas), before)).toBe(
      true,
    );
  });

  test("a CSP de produção vale sem exceção nova", async ({ page }) => {
    const { response } = await openHouse(page);
    const policy = response?.headers()["content-security-policy"] ?? "";

    expect(policy).toContain("'strict-dynamic'");
    expect(policy).not.toContain("unsafe-eval");
  });

  test("parada, não desenha quadros novos", async ({ page }) => {
    await openHouse(page);
    const before = await draws(page);
    await page.waitForTimeout(2_000);
    expect(await draws(page)).toBe(before);
  });
});
