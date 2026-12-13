import { expect, type Page } from "@playwright/test";

/**
 * Instrumentação caixa-preta do WebGL 2 (research R-08, contracts § Ganchos de teste permitidos).
 * Conta chamadas de desenho e guarda os contextos criados, para saber quantos seguem vivos.
 * Só usa APIs públicas do navegador; a aplicação não expõe nada para os testes.
 */
export function instrumentWebGL() {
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

export function readProbe(page: Page): Promise<ProbeSnapshot> {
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

export const draws = async (page: Page) => (await readProbe(page)).draws;

/** Espera a cena ficar parada: a contagem de desenhos não muda por 750 ms. */
export async function waitForIdle(page: Page) {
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
