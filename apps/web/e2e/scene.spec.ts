import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";

/**
 * Instrumentação caixa-preta do WebGL 2 (research R-08, contracts § Ganchos de teste permitidos).
 * Conta chamadas de desenho e guarda os contextos criados, para saber quantos seguem vivos.
 * Só usa APIs públicas do navegador; a aplicação não expõe nada para os testes.
 */
function instrumentWebGL() {
  const probe = { draws: 0, contexts: [] as WebGL2RenderingContext[] };
  (window as unknown as { __webglProbe: typeof probe }).__webglProbe = probe;

  const proto = WebGL2RenderingContext.prototype;
  for (const name of [
    "drawElements",
    "drawArrays",
    "drawElementsInstanced",
    "drawArraysInstanced",
    "drawRangeElements",
  ] as const) {
    // Reflect.get: o método é sempre reaplicado com `apply(this, …)`, nunca chamado solto.
    const original = Reflect.get(proto, name) as (
      this: WebGL2RenderingContext,
      ...args: unknown[]
    ) => void;
    Object.defineProperty(proto, name, {
      configurable: true,
      writable: true,
      value: function (this: WebGL2RenderingContext, ...args: unknown[]) {
        probe.draws += 1;
        original.apply(this, args);
      },
    });
  }

  const originalGetContext = Reflect.get(
    HTMLCanvasElement.prototype,
    "getContext",
  ) as (this: HTMLCanvasElement, ...args: unknown[]) => RenderingContext | null;
  HTMLCanvasElement.prototype.getContext = function (
    this: HTMLCanvasElement,
    ...args: unknown[]
  ) {
    const context = originalGetContext.apply(this, args);
    if (
      context instanceof WebGL2RenderingContext &&
      !probe.contexts.includes(context)
    ) {
      probe.contexts.push(context);
    }
    return context;
  } as typeof HTMLCanvasElement.prototype.getContext;
}

interface ProbeSnapshot {
  draws: number;
  created: number;
  alive: number;
}

function readProbe(page: Page): Promise<ProbeSnapshot> {
  return page.evaluate(() => {
    const probe = (
      window as unknown as {
        __webglProbe: { draws: number; contexts: WebGL2RenderingContext[] };
      }
    ).__webglProbe;
    return {
      draws: probe.draws,
      created: probe.contexts.length,
      alive: probe.contexts.filter((c) => !c.isContextLost()).length,
    };
  });
}

const EXPECTED_404_LOG =
  "Failed to load resource: the server responded with a status of 404 (Not Found)";

const draws = async (page: Page) => (await readProbe(page)).draws;

/** Espera a cena ficar parada: a contagem de desenhos não muda por 750 ms. */
async function waitForIdle(page: Page) {
  let previous = -1;
  await expect
    .poll(
      async () => {
        const current = await draws(page);
        const stable = current === previous && current > 0;
        previous = current;
        return stable;
      },
      { intervals: [750], timeout: 15_000 },
    )
    .toBe(true);
}

async function openScene(page: Page) {
  await page.goto("/");
  const canvas = page
    .getByRole("region", { name: "Cena 3D" })
    .locator("canvas");
  await expect(canvas).toBeVisible({ timeout: 15_000 });
  await waitForIdle(page);
  return canvas;
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(instrumentWebGL);
});

// contracts/ui-diagnostic-page.md § Estados da região "Cena 3D" (US-003, FR-060, FR-080).
test.describe("cena 3D", () => {
  test("o canvas aparece e ocupa a largura interna da região", async ({
    page,
  }) => {
    const region = page.getByRole("region", { name: "Cena 3D" });
    const canvas = await openScene(page);
    // A cena ocupa toda a largura interna da região (sem a borda).
    const regionWidth = await region.evaluate((el) => el.clientWidth);
    const canvasBox = await canvas.boundingBox();
    expect(canvasBox?.width).toBeCloseTo(regionWidth, 0);
    await expect(region).toHaveAttribute("aria-describedby", /\S/);
  });

  test("cena estática por 5 s não desenha quadros novos (SC-010)", async ({
    page,
  }) => {
    await openScene(page);
    const before = await draws(page);
    await page.waitForTimeout(5_000);
    expect(await draws(page)).toBe(before);
  });

  test("arrastar e usar a roda geram quadros novos (FR-061)", async ({
    page,
  }) => {
    const canvas = await openScene(page);
    const box = await canvas.boundingBox();
    if (!box) throw new Error("canvas sem caixa");
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;

    let before = await draws(page);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 120, y + 20, { steps: 8 });
    await page.mouse.up();
    await expect.poll(() => draws(page)).toBeGreaterThan(before);

    await waitForIdle(page);
    before = await draws(page);
    await page.mouse.move(x, y);
    await page.mouse.wheel(0, -300);
    await expect.poll(() => draws(page)).toBeGreaterThan(before);
  });

  test("a troca de cor gera ao menos um quadro novo (SC-005)", async ({
    page,
  }) => {
    await openScene(page);
    const before = await draws(page);
    await page.getByRole("radio", { name: "Madeira" }).click();
    await expect.poll(() => draws(page)).toBeGreaterThan(before);
  });

  test("restaurar devolve a imagem inicial da cena, com e sem mover a câmera (SC-006)", async ({
    page,
  }) => {
    const canvas = await openScene(page);
    const reset = page.getByRole("button", {
      name: "Restaurar configuração inicial",
    });
    const initial = await canvas.screenshot();
    // Compara sem imprimir os bytes da imagem quando falha.
    const looksInitial = async () =>
      (await canvas.screenshot()).equals(initial);

    await reset.click();
    await waitForIdle(page);
    expect(await looksInitial(), "sem mover a câmera").toBe(true);

    const box = await canvas.boundingBox();
    if (!box) throw new Error("canvas sem caixa");
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 120, y + 40, { steps: 8 });
    await page.mouse.up();
    await page.mouse.wheel(0, 300);
    await page.getByRole("radio", { name: "Madeira" }).click();
    await waitForIdle(page);
    expect(await looksInitial(), "câmera e cor alteradas").toBe(false);

    await reset.click();
    await waitForIdle(page);
    expect(await looksInitial(), "depois de mover a câmera").toBe(true);
  });

  test("redimensionar mantém a proporção do canvas igual à do contêiner (EC-07)", async ({
    page,
  }) => {
    const canvas = await openScene(page);
    const ratios = () =>
      canvas.evaluate((el: HTMLCanvasElement) => {
        const box = el.getBoundingClientRect();
        return {
          buffer: el.width / el.height,
          box: box.width / box.height,
          parent:
            (el.parentElement?.clientWidth ?? 0) /
            (el.parentElement?.clientHeight ?? 1),
        };
      });

    for (const size of [
      { width: 900, height: 800 },
      { width: 1600, height: 900 },
    ]) {
      await page.setViewportSize(size);
      await expect
        .poll(async () => {
          const r = await ratios();
          return (
            Math.abs(r.buffer - r.box) < 0.02 &&
            Math.abs(r.box - r.parent) < 0.02
          );
        })
        .toBe(true);
    }
  });

  test("10 ciclos de navegação deixam no máximo 1 contexto vivo (SC-011)", async ({
    page,
    problems,
  }) => {
    // No Next 16.5, ir da 404 para "/" pelo link é navegação de documento inteiro, então o
    // navegador descarta o documento anterior. Em cada chegada à cena conferimos que ela volta
    // a desenhar e que só o contexto da cena segue vivo: o da detecção de WebGL 2 foi liberado.
    await page.goto("/");
    for (let cycle = 0; cycle < 10; cycle += 1) {
      await page.goto("/nao-existe");
      await expect(
        page.getByRole("heading", { level: 1, name: "Página não encontrada" }),
      ).toBeVisible();
      await page.getByRole("link", { name: "Voltar ao início" }).click();
      await expect(
        page.getByRole("region", { name: "Cena 3D" }).locator("canvas"),
      ).toBeVisible({ timeout: 15_000 });
      await expect.poll(() => draws(page)).toBeGreaterThan(0);
      await expect
        .poll(async () => (await readProbe(page)).alive)
        .toBeLessThanOrEqual(1);
      expect((await readProbe(page)).created).toBeLessThanOrEqual(2);
    }

    // A 404 do próprio documento é o resultado esperado (ver errors.spec.ts), não erro da app.
    problems.consoleErrors = problems.consoleErrors.filter(
      (message) => message !== EXPECTED_404_LOG,
    );
  });
});

// Perda de contexto simulada com `WEBGL_lose_context` (EC-06, FR-072, US-005 cenário 3).
test.describe("perda de contexto", () => {
  const INTERRUPTED = "A visualização 3D foi interrompida. Tentando recuperar…";

  /** Guarda a extensão antes da perda: num contexto perdido `getExtension` retorna `null`. */
  const loseContext = (page: Page) =>
    page.evaluate(() => {
      const state = window as unknown as {
        __webglProbe: { contexts: WebGL2RenderingContext[] };
        __loseExtension?: WEBGL_lose_context | null;
      };
      const alive = state.__webglProbe.contexts.find((c) => !c.isContextLost());
      state.__loseExtension = alive?.getExtension("WEBGL_lose_context");
      if (!state.__loseExtension) throw new Error("sem contexto vivo");
      state.__loseExtension.loseContext();
    });

  const restoreContext = (page: Page) =>
    page.evaluate(() => {
      (
        window as unknown as { __loseExtension: WEBGL_lose_context }
      ).__loseExtension.restoreContext();
    });

  test("informa a interrupção e volta a desenhar quando o contexto é restaurado", async ({
    page,
  }) => {
    const canvas = await openScene(page);
    const scene = page.getByRole("region", { name: "Cena 3D" });

    await loseContext(page);
    await expect(scene.getByRole("status")).toHaveText(INTERRUPTED);
    await expect(scene.getByRole("alert")).toHaveCount(0);

    const before = await draws(page);
    await restoreContext(page);
    await expect(page.getByText(INTERRUPTED)).toHaveCount(0);
    await expect.poll(() => draws(page)).toBeGreaterThan(before);

    // A recuperação cancela o prazo de 5 s: a alternativa visual não aparece depois.
    await page.waitForTimeout(5_500);
    await expect(canvas).toBeVisible();
    await expect(scene.getByRole("alert")).toHaveCount(0);
  });

  test("sem recuperação em 5 s, mostra a alternativa visual", async ({
    page,
  }) => {
    await openScene(page);
    const scene = page.getByRole("region", { name: "Cena 3D" });

    await loseContext(page);
    await expect(scene.getByRole("status")).toHaveText(INTERRUPTED);
    await page.waitForTimeout(3_000);
    await expect(scene.getByRole("alert")).toHaveCount(0);

    await expect(scene.getByRole("alert")).toHaveText(
      "Seu navegador ou dispositivo não suporta a visualização 3D. Os controles continuam disponíveis.",
      { timeout: 5_000 },
    );
    await expect(scene.locator("canvas")).toHaveCount(0);
    await expect(page.getByText(INTERRUPTED)).toHaveCount(0);

    await page.getByRole("radio", { name: "Madeira" }).click();
    await expect(
      page
        .getByRole("region", { name: "Controles de diagnóstico" })
        .getByRole("status"),
    ).toContainText("Cor atual: Madeira");
  });
});
