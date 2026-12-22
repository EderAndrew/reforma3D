import type { Locator, Page } from "@playwright/test";

import { expect, test } from "./fixtures";

// contracts/ui-diagnostic-page.md § Estados da região "Cena 3D" (US-005, SC-007, EC-04, EC-05).
const FALLBACK_TEXT =
  "Seu navegador ou dispositivo não suporta a visualização 3D. Os controles continuam disponíveis.";
// Sem cena, o resumo da região não descreve o objeto nem ensina a mover a câmera.
const FALLBACK_DESCRIPTION =
  "Cor e visibilidade ficam no painel Controles de diagnóstico.";
const CAMERA_HELP = /Arraste para girar a câmera/;
const INTERNAL_TERMS = /webgl|three|gpu|driver/i;

type GetContext = (
  this: HTMLCanvasElement,
  ...args: unknown[]
) => RenderingContext | null;

/** Simula um navegador sem WebGL 2: `getContext("webgl2")` retorna `null` ou lança exceção. */
function disableWebGL2(mode: "null" | "throw") {
  const original = Reflect.get(
    HTMLCanvasElement.prototype,
    "getContext",
  ) as GetContext;
  HTMLCanvasElement.prototype.getContext = function (
    this: HTMLCanvasElement,
    ...args: unknown[]
  ) {
    if (args[0] !== "webgl2") return original.apply(this, args);
    if (mode === "throw") throw new Error("WebGL bloqueado pelo driver da GPU");
    return null;
  } as typeof HTMLCanvasElement.prototype.getContext;
}

/** A detecção (1ª chamada) passa, e a cena falha ao inicializar até `__allowWebGL` ser ligado. */
function failSceneContext() {
  const state = window as unknown as { __allowWebGL?: boolean };
  let calls = 0;
  const original = Reflect.get(
    HTMLCanvasElement.prototype,
    "getContext",
  ) as GetContext;
  HTMLCanvasElement.prototype.getContext = function (
    this: HTMLCanvasElement,
    ...args: unknown[]
  ) {
    if (args[0] === "webgl2") {
      calls += 1;
      if (calls > 1 && !state.__allowWebGL) return null;
    }
    return original.apply(this, args);
  } as typeof HTMLCanvasElement.prototype.getContext;
}

const sceneRegion = (page: Page) =>
  page.getByRole("region", { name: "Cena 3D" });

async function expectFallback(scene: Locator) {
  await expect(scene.getByRole("alert")).toHaveText(FALLBACK_TEXT, {
    timeout: 15_000,
  });
  await expect(scene.locator("canvas")).toHaveCount(0);
  await expect(scene).toHaveAccessibleDescription(FALLBACK_DESCRIPTION);
  await expect(scene.getByText(CAMERA_HELP)).toBeHidden();
}

async function expectPanelWorks(page: Page) {
  const panel = page.getByRole("region", { name: "Controles de diagnóstico" });
  const status = panel.getByRole("status");
  await panel.getByRole("radio", { name: "Madeira" }).click();
  await expect(status).toContainText("Cor atual: Madeira");
  await panel.getByRole("switch", { name: "Mostrar objeto" }).click();
  await expect(status).toContainText("Objeto oculto");
  await panel
    .getByRole("button", { name: "Restaurar configuração inicial" })
    .click();
  await expect(status).toContainText("Cor atual: Sálvia · Objeto visível");
}

async function expectNoInternalTerms(page: Page) {
  expect(await page.locator("body").innerText()).not.toMatch(INTERNAL_TERMS);
}

test.describe("sem suporte gráfico", () => {
  for (const mode of ["null", "throw"] as const) {
    test(`getContext ${mode === "null" ? "retorna null" : "lança exceção"}: alternativa visual e painel operável`, async ({
      page,
    }) => {
      await page.addInitScript(disableWebGL2, mode);
      await page.goto("/");
      const scene = sceneRegion(page);

      await expectFallback(scene);
      // Sem suporte não há o que tentar de novo.
      await expect(scene.getByRole("button")).toHaveCount(0);
      await expectPanelWorks(page);
      await expectNoInternalTerms(page);
    });
  }
});

test.describe("erro na cena", () => {
  test("falha ao inicializar fica contida e 'Tentar novamente' recupera (FR-071)", async ({
    page,
    problems,
  }) => {
    await page.addInitScript(failSceneContext);
    await page.goto("/");
    const scene = sceneRegion(page);

    await expectFallback(scene);
    await expectPanelWorks(page);
    await expectNoInternalTerms(page);

    const retry = scene.getByRole("button", { name: "Tentar novamente" });
    // Se a causa continua, a alternativa visual volta.
    await retry.click();
    await expectFallback(scene);

    await page.evaluate(() => {
      (window as unknown as { __allowWebGL: boolean }).__allowWebGL = true;
    });
    await retry.click();
    await expect(scene.locator("canvas")).toBeVisible({ timeout: 15_000 });
    await expect(scene.getByRole("alert")).toHaveCount(0);
    await expect(scene).toHaveAccessibleDescription(
      /Arraste para girar a câmera.* aproximar\. Cor e visibilidade/,
    );

    // O three e o React registram no console a falha simulada. Nenhum `pageerror` é tolerado.
    await problems.settled();
    expect(problems.consoleErrors.length).toBeGreaterThan(0);
    problems.consoleErrors = problems.consoleErrors.filter(
      (message) => !message.includes("Error creating WebGL context"),
    );
  });

  test("falha ao baixar o código da cena fica contida e 'Tentar novamente' recupera", async ({
    page,
    problems,
  }) => {
    let blocked = true;
    let aborted = 0;
    await page.route("**/_next/static/chunks/*.js", async (route) => {
      const response = await route.fetch();
      const isSceneChunk = (await response.text()).includes("WebGLRenderer");
      if (blocked && isSceneChunk) {
        aborted += 1;
        await route.abort();
      } else {
        await route.fulfill({ response });
      }
    });
    await page.goto("/");
    const scene = sceneRegion(page);

    await expectFallback(scene);
    expect(aborted).toBeGreaterThan(0);
    await expectPanelWorks(page);

    blocked = false;
    await scene.getByRole("button", { name: "Tentar novamente" }).click();
    await expect(scene.locator("canvas")).toBeVisible({ timeout: 15_000 });

    await problems.settled();
    problems.consoleErrors = problems.consoleErrors.filter(
      (message) =>
        !message.includes("net::ERR_FAILED") &&
        !message.includes("Failed to load chunk"),
    );
  });
});
