import { expect, type Locator, type Page } from "@playwright/test";

import { CAPTURE_FLAG } from "./fixtures";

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

/** Dois quadros do navegador: um desenho já pedido é feito antes disto, mesmo com a máquina ocupada. */
const pendingFrames = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            resolve();
          }),
        );
      }),
  );

/** Espera a cena ficar parada: a contagem de desenhos não muda por 750 ms, sem nenhum quadro à espera. */
export async function waitForIdle(page: Page) {
  let previous = -1;
  await expect
    .poll(
      async () => {
        await pendingFrames(page);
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
  // Sempre na mesma posição da tela: a captura rolaria a página só o necessário, cada vez a uma altura, e o Firefox
  // desenha os nomes, que são texto sobre o canvas, conforme a fração de pixel em que caem (1 px de diferença, com a
  // cena igual). O canvas vai para o topo, em um pixel inteiro, e a rolagem volta depois, com as coordenadas do teste.
  const scrolled = await canvas.evaluate((element, flag) => {
    (window as unknown as Record<string, boolean>)[flag] = true;
    element.closest("section")?.style.setProperty("border-radius", "0");
    const before = window.scrollY;
    window.scrollTo({
      top: Math.round(before + element.getBoundingClientRect().top),
      behavior: "instant",
    });
    return before;
  }, CAPTURE_FLAG);
  const image = await canvas.screenshot();
  await canvas.evaluate(
    async (_, [top, flag]) => {
      window.scrollTo({ top, behavior: "instant" });
      // A violação chega numa tarefa depois da inserção do estilo: a marca sai só depois dela.
      await new Promise((resolve) => setTimeout(resolve, 0));
      (window as unknown as Record<string, boolean>)[flag] = false;
    },
    [scrolled, CAPTURE_FLAG] as const,
  );
  return image;
}

/**
 * A mesma imagem, a menos de um nível de cor em poucos valores. A captura junta o canvas e os nomes dos ambientes, que
 * são HTML sobre ele, e o navegador arredonda o texto dos nomes de outro modo quando recompõe a página: na CI, 14 e 16
 * valores, todos no texto, com a cena igual. Um pixel na borda de uma sombra também pode mudar um nível
 * (SPEC-004, validation/stage-1.md). O limite que separa isso de um movimento é o do nível, e não o da quantidade.
 */
export async function isSameScene(page: Page, a: Buffer, b: Buffer) {
  if (a.equals(b)) return true;
  const { changed, largest } = await page.evaluate(
    async (images) => {
      const [first, second] = await Promise.all(
        images.map(async (base64) => {
          const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
          const bitmap = await createImageBitmap(new Blob([bytes]));
          const context = new OffscreenCanvas(
            bitmap.width,
            bitmap.height,
          ).getContext("2d");
          if (!context) throw new Error("sem canvas 2D");
          context.drawImage(bitmap, 0, 0);
          return context.getImageData(0, 0, bitmap.width, bitmap.height).data;
        }),
      );
      if (first?.length !== second?.length || !first || !second)
        return { changed: Infinity, largest: Infinity };
      let changed = 0;
      let largest = 0;
      first.forEach((value, index) => {
        const difference = Math.abs(value - (second[index] ?? 0));
        if (difference > 0) changed += 1;
        largest = Math.max(largest, difference);
      });
      return { changed, largest };
    },
    [a.toString("base64"), b.toString("base64")],
  );
  return largest <= 1 && changed <= 64;
}
