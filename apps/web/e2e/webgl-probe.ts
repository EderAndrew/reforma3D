import { expect, type Locator, type Page } from "@playwright/test";

/** Recursos gráficos contados, pelo sufixo de `create…` e `delete…` no WebGL 2. */
export type Resource = "Buffer" | "Texture" | "Program";
type Counts = Record<Resource, number>;

interface Probe {
  draws: number;
  contexts: WebGL2RenderingContext[];
  /** Desde que a página abriu, em todos os contextos. */
  created: Counts;
  deleted: Counts;
  /** Os que cada contexto criou e ainda não apagou. */
  live: Map<WebGL2RenderingContext, Record<Resource, Set<unknown>>>;
}

/**
 * Instrumentação caixa-preta do WebGL 2 (research R-08, contracts § Ganchos de teste permitidos).
 * Conta chamadas de desenho, guarda os contextos criados, para saber quantos seguem vivos, e conta buffers, texturas e
 * programas criados e apagados. Só usa APIs públicas do navegador; a aplicação não expõe nada para os testes.
 */
export function instrumentWebGL() {
  const probe: Probe = {
    draws: 0,
    contexts: [],
    created: { Buffer: 0, Texture: 0, Program: 0 },
    deleted: { Buffer: 0, Texture: 0, Program: 0 },
    live: new Map(),
  };
  (window as unknown as { __webglProbe: Probe }).__webglProbe = probe;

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

  for (const resource of ["Buffer", "Texture", "Program"] as const) {
    const liveOf = (context: WebGL2RenderingContext) => {
      const live = probe.live.get(context) ?? {
        Buffer: new Set(),
        Texture: new Set(),
        Program: new Set(),
      };
      probe.live.set(context, live);
      return live[resource];
    };
    const create = Reflect.get(proto, `create${resource}`) as (
      this: WebGL2RenderingContext,
    ) => unknown;
    const remove = Reflect.get(proto, `delete${resource}`) as (
      this: WebGL2RenderingContext,
      item: unknown,
    ) => void;
    Object.defineProperty(proto, `create${resource}`, {
      configurable: true,
      writable: true,
      value: function (this: WebGL2RenderingContext) {
        const item = create.call(this);
        if (item) {
          probe.created[resource] += 1;
          liveOf(this).add(item);
        }
        return item;
      },
    });
    Object.defineProperty(proto, `delete${resource}`, {
      configurable: true,
      writable: true,
      value: function (this: WebGL2RenderingContext, item: unknown) {
        if (liveOf(this).delete(item)) probe.deleted[resource] += 1;
        remove.call(this, item);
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
  /** Criados e apagados desde que a página abriu, e os em uso nos contextos vivos. */
  resources: { created: Counts; deleted: Counts; inUse: Counts };
}

export function readProbe(page: Page): Promise<ProbeSnapshot> {
  return page.evaluate(() => {
    const probe = (window as unknown as { __webglProbe: Probe }).__webglProbe;
    const alive = probe.contexts.filter((c) => !c.isContextLost());
    const inUse = (resource: Resource) =>
      alive.reduce(
        (sum, c) => sum + (probe.live.get(c)?.[resource].size ?? 0),
        0,
      );
    return {
      draws: probe.draws,
      created: probe.contexts.length,
      alive: alive.length,
      resources: {
        created: { ...probe.created },
        deleted: { ...probe.deleted },
        inUse: {
          Buffer: inUse("Buffer"),
          Texture: inUse("Texture"),
          Program: inUse("Program"),
        },
      },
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

/**
 * Imagem da cena, para comparar com outra da mesma execução, byte a byte. Sem os cantos arredondados do cartão: às vezes
 * o navegador os suaviza com um nível de cor de diferença, e isso não é o desenho.
 */
export async function imageOfScene(canvas: Locator) {
  // Direto no elemento: a opção `style` da captura insere um `<style>`, que a CSP da página bloqueia.
  await canvas.evaluate((element) => {
    element.closest("section")?.style.setProperty("border-radius", "0");
  });
  return canvas.screenshot();
}
