import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { instrumentWebGL, waitForIdle } from "./webgl-probe";

/**
 * O vidro deixa ver o que está atrás (SPEC-003, EC-47). Cada quadro é comparado com outro igual, sem os desenhos
 * translúcidos: onde há vidro, a cor tem de ser a do que está atrás com 35% da cor do vidro por cima.
 */
const GLASS = [0x9f, 0xc3, 0xcf];
const OPACITY = 0.35;

interface GlassProbe {
  hideGlass: boolean;
  image: Uint8Array | null;
  /** Desenhos opacos depois de um translúcido, no mesmo quadro, e translúcidos que gravam profundidade. */
  wrongOrder: number;
  writesDepth: number;
}

function instrumentGlass() {
  const probe: GlassProbe = {
    hideGlass: false,
    image: null,
    wrongOrder: 0,
    writesDepth: 0,
  };
  (window as unknown as { __glass: GlassProbe }).__glass = probe;
  let frame: { sawGlass: boolean } | null = null;
  const proto = WebGL2RenderingContext.prototype;
  const original = Reflect.get(proto, "drawArrays") as (
    this: WebGL2RenderingContext,
    ...args: unknown[]
  ) => void;
  Object.defineProperty(proto, "drawArrays", {
    configurable: true,
    writable: true,
    value: function (this: WebGL2RenderingContext, ...args: unknown[]) {
      if (!frame) {
        frame = { sawGlass: false };
        queueMicrotask(() => {
          frame = null;
          const image = new Uint8Array(
            this.drawingBufferWidth * this.drawingBufferHeight * 4,
          );
          this.readPixels(
            0,
            0,
            this.drawingBufferWidth,
            this.drawingBufferHeight,
            this.RGBA,
            this.UNSIGNED_BYTE,
            image,
          );
          probe.image = image;
        });
      }
      // Só o vidro se mistura com o que já foi desenhado.
      if (this.isEnabled(this.BLEND)) {
        frame.sawGlass = true;
        if (this.getParameter(this.DEPTH_WRITEMASK)) probe.writesDepth += 1;
        if (probe.hideGlass) return;
      } else if (frame.sawGlass) probe.wrongOrder += 1;
      original.apply(this, args);
    },
  });
}

/** Desenha de novo a mesma vista, com ou sem vidro: mudar o tamanho da janela e voltar refaz o quadro. */
async function redraw(page: Page, hideGlass: boolean) {
  await page.evaluate((hide) => {
    const probe = (window as unknown as { __glass: GlassProbe }).__glass;
    probe.hideGlass = hide;
  }, hideGlass);
  const size = page.viewportSize() ?? { width: 1280, height: 720 };
  await page.setViewportSize({ ...size, width: size.width - 40 });
  await waitForIdle(page);
  await page.setViewportSize(size);
  await waitForIdle(page);
}

/** Pixels com vidro, e quantos têm a cor do que está atrás com um vidro por cima. */
async function compareGlass(page: Page) {
  await redraw(page, true);
  await page.evaluate(() => {
    const target = window as unknown as {
      __glass: GlassProbe;
      __behind: Uint8Array | null;
    };
    target.__behind = target.__glass.image;
  });
  await redraw(page, false);
  return page.evaluate(
    ([glass, opacity]) => {
      const target = window as unknown as {
        __glass: GlassProbe;
        __behind: Uint8Array;
      };
      const behind = target.__behind;
      const seen = target.__glass.image;
      if (seen?.length !== behind.length)
        throw new Error("tamanhos diferentes");
      let covered = 0;
      let seenThrough = 0;
      const backgrounds = new Set<number>();
      for (let i = 0; i < seen.length; i += 4) {
        const channels = [0, 1, 2].map((c) => ({
          now: seen[i + c] ?? 0,
          before: behind[i + c] ?? 0,
          glass: glass[c] ?? 0,
        }));
        if (channels.every(({ now, before }) => now === before)) continue;
        covered += 1;
        if (
          channels.every(
            ({ now, before, glass: color }) =>
              Math.abs(now - (before * (1 - opacity) + color * opacity)) <= 2,
          )
        ) {
          seenThrough += 1;
          backgrounds.add(
            ((behind[i] ?? 0) << 16) |
              ((behind[i + 1] ?? 0) << 8) |
              (behind[i + 2] ?? 0),
          );
        }
      }
      return { covered, seenThrough, backgrounds: backgrounds.size };
    },
    [GLASS, OPACITY] as const,
  );
}

test("o que está atrás do vidro aparece de qualquer lado, com a cor certa (EC-47)", async ({
  page,
}) => {
  test.slow();
  await page.addInitScript(instrumentWebGL);
  await page.addInitScript(instrumentGlass);
  await page.goto("/visualizacao");
  await waitForIdle(page);
  const controls = page.getByRole("region", {
    name: "Controles de visualização",
  });
  // Com todas as paredes, há janelas de todos os lados. Mais baixo, vê-se a casa através delas.
  await controls
    .getByRole("switch", { name: "Ocultar paredes da frente" })
    .click();
  for (let step = 0; step < 3; step += 1)
    await controls.getByRole("button", { name: "Inclinar para baixo" }).click();

  for (let side = 0; side < 4; side += 1) {
    const { covered, seenThrough, backgrounds } = await compareGlass(page);
    expect(covered, `vidro à vista no lado ${String(side)}`).toBeGreaterThan(
      200,
    );
    // Na borda do vidro, a suavização mistura mais de uma cor.
    expect(seenThrough / covered).toBeGreaterThan(0.85);
    expect(backgrounds).toBeGreaterThan(1);
    for (let step = 0; step < 6; step += 1)
      await controls
        .getByRole("button", { name: "Girar para a esquerda" })
        .click();
  }

  const { wrongOrder, writesDepth } = await page.evaluate(
    () => (window as unknown as { __glass: GlassProbe }).__glass,
  );
  expect({ wrongOrder, writesDepth }).toEqual({
    wrongOrder: 0,
    writesDepth: 0,
  });
});
