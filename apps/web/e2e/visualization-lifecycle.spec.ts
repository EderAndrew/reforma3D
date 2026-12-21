import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { FIXTURE_F, openFixture, picker } from "./verification";
import {
  draws,
  imageOfScene,
  instrumentWebGL,
  readProbe,
  waitForIdle,
} from "./webgl-probe";

/**
 * Estabilidade de `/verificacao` (SPEC-003, US-011, SC-016, SC-025, EC-38, EC-42). Os recursos são contados no próprio
 * WebGL, por `webgl-probe.ts`: a aplicação não expõe nada para os testes.
 */
const FIXTURE_A = "A: Ambiente retangular";
const EMPTY = "Vazia: Casa sem paredes";
const CYCLES = 10;
/** Acionamentos de 15° em uma volta. */
const FULL_TURN = 24;
const MODES = ["Visão 3D", "Vista superior", "Visão interna"] as const;

const region = (page: Page, name: string) => page.getByRole("region", { name });
const scene = (page: Page) => region(page, "Casa em 3D");
const canvas = (page: Page) => scene(page).locator("canvas");
const controls = (page: Page) => region(page, "Controles de visualização");
const mode = (page: Page, name: string) =>
  controls(page).getByRole("radio", { name });
const toggle = (page: Page, name: string) =>
  controls(page).getByRole("switch", { name });
const press = (page: Page, name: string) =>
  controls(page).getByRole("button", { name, exact: true }).click();

async function expectScene(page: Page) {
  await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
  await expect(mode(page, "Visão 3D")).toBeEnabled();
  await waitForIdle(page);
}

async function resources(page: Page) {
  await waitForIdle(page);
  return (await readProbe(page)).resources;
}

/** Um pedido de desenho é atendido no quadro seguinte. */
const nextFrame = (page: Page) =>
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

async function imageOf(page: Page) {
  await waitForIdle(page);
  return imageOfScene(canvas(page));
}

/** Conta os ouvintes presos à janela e ao documento, que sobrevivem à cena se ninguém os tirar. */
function countListeners() {
  const listeners = new Map<string, number>();
  const ids = new WeakMap<object, number>();
  let nextId = 0;
  const idOf = (listener: object) => {
    const id = ids.get(listener) ?? (nextId += 1);
    ids.set(listener, id);
    return id;
  };
  const proto = EventTarget.prototype;
  for (const name of ["addEventListener", "removeEventListener"] as const) {
    const original = Reflect.get(proto, name) as (
      this: EventTarget,
      ...args: unknown[]
    ) => void;
    Object.defineProperty(proto, name, {
      configurable: true,
      writable: true,
      value: function (
        this: EventTarget,
        type: string,
        listener: object | null,
        options?: boolean | AddEventListenerOptions,
      ) {
        // Sem `this`, o alvo é a janela. Os de uma vez só ou com sinal saem sem passar por aqui.
        const target = (this as EventTarget | undefined) ?? window;
        const details = typeof options === "object" ? options : {};
        if (
          listener &&
          (target === window || target === document) &&
          !details.once &&
          !details.signal
        ) {
          const capture =
            typeof options === "boolean" ? options : Boolean(details.capture);
          const key = `${target === window ? "window" : "document"} ${type} ${String(capture)} ${String(idOf(listener))}`;
          if (name === "addEventListener") listeners.set(key, 1);
          else listeners.delete(key);
        }
        original.call(target, type, listener, options);
      },
    });
  }
  Object.assign(window, { __listeners: listeners });
}
const listeners = (page: Page) =>
  page.evaluate(
    () =>
      (window as unknown as { __listeners: Map<string, number> }).__listeners
        .size,
  );

// Alta o bastante para a página caber inteira: rolar move a cena na tela, e isso já muda a captura.
test.use({ viewport: { width: 1280, height: 1900 } });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(instrumentWebGL);
  await page.addInitScript(countListeners);
  await page.goto("/verificacao");
  await expectScene(page);
});

test("10 trocas de projeto não aumentam os recursos, e a casa volta igual (SC-016)", async ({
  page,
}) => {
  test.slow();
  const start = await imageOf(page);
  const atStart = { ...(await readProbe(page)), listeners: 0 };
  atStart.listeners = await listeners(page);

  let other: unknown;
  for (let cycle = 1; cycle <= CYCLES; cycle += 1) {
    await test.step(`ciclo ${String(cycle)}`, async () => {
      await openFixture(page, FIXTURE_A);
      const { inUse } = await resources(page);
      other ??= inUse;
      expect(inUse).toEqual(other);

      await openFixture(page, FIXTURE_F);
      expect((await resources(page)).inUse).toEqual(atStart.resources.inUse);
      expect(await listeners(page)).toBe(atStart.listeners);
    });
  }

  // A mesma cena do início ao fim: nenhuma troca recria o contexto gráfico.
  const end = await readProbe(page);
  expect(end.alive).toBe(1);
  expect(end.created).toBe(atStart.created);
  // Prova que o contador funciona: cada casa trouxe a sua geometria, e a anterior foi apagada.
  expect(end.resources.deleted.Buffer).toBeGreaterThan(
    atStart.resources.inUse.Buffer,
  );
  expect((await imageOf(page)).equals(start)).toBe(true);
});

/** Cem inserções e remoções de objetos (SPEC-005, SC-017, NFR-006, SEC-010), em `/visualizacao`. */
const OBJECT_CYCLES = 100;

for (const view of ["Visão 3D", "Vista superior"])
  test(`100 inserções e remoções de objetos na ${view} devolvem os recursos ao início, sem dado de objeto na rede nem no console (SC-017, NFR-006, SEC-010)`, async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const requests: string[] = [];
    const messages: string[] = [];
    page.on("request", (request) => {
      requests.push(`${request.url()} ${request.postData() ?? ""}`);
    });
    page.on("console", (message) => {
      messages.push(message.text());
    });

    await page.goto("/visualizacao");
    await expect(region(page, "Casa em 3D").locator("canvas")).toBeVisible({
      timeout: 15_000,
    });
    await waitForIdle(page);
    if (view !== "Visão 3D") {
      await page.getByRole("radio", { name: view }).click();
      await waitForIdle(page);
    }
    const start = (await readProbe(page)).resources.inUse;
    const created = (await readProbe(page)).created;
    const listenersAtStart = await listeners(page);
    requests.length = 0;
    messages.length = 0;

    const add = page.getByRole("button", {
      name: "Adicionar objeto",
      exact: true,
    });
    const selected = region(page, "Elemento selecionado");
    const types = ["Sofá", "Cama", "Geladeira", "Tapete", "Mesa"];
    for (let cycle = 0; cycle < OBJECT_CYCLES; cycle += 1) {
      const type = types[cycle % types.length] ?? "Sofá";
      // A inserção pede um ambiente escolhido, e a remoção limpa a escolha.
      await region(page, "Elementos da casa")
        .getByRole("button", { name: "Sala de estar", exact: true })
        .first()
        .click();
      await add.click();
      await region(page, "Catálogo de objetos")
        .getByRole("button", { name: `Inserir ${type}`, exact: true })
        .click();
      await selected.getByRole("button", { name: /^Remover/ }).click();
      await expect(selected).toHaveCount(0);
      if (cycle % 25 === 24) {
        // A geometria de cada objeto removido foi apagada: o que está em uso é o mesmo do início.
        expect((await resources(page)).inUse).toEqual(start);
      }
    }

    expect((await resources(page)).inUse).toEqual(start);
    expect(await listeners(page)).toBe(listenersAtStart);
    const end = await readProbe(page);
    expect(end.alive).toBe(1);
    expect(end.created).toBe(created);
    // Prova que o contador funciona: os objetos criaram geometria, e ela foi apagada.
    expect(end.resources.deleted.Buffer).toBeGreaterThan(start.Buffer);
    // Nada dos objetos saiu do navegador, foi para o console ou entrou no endereço.
    const objectData = /sofa|bed|fridge|rug|"objects"|Sofá|Geladeira/i;
    expect(requests.filter((line) => objectData.test(line))).toEqual([]);
    expect(messages.filter((line) => objectData.test(line))).toEqual([]);
    expect(page.url()).not.toMatch(objectData);
  });

/** Duas formas de a cena sair da página e voltar, no mesmo documento. */
const REMOUNTS = {
  "abrindo uma casa sem cena": {
    leave: async (page: Page) => {
      await openFixture(page, EMPTY);
      await expect(canvas(page)).toHaveCount(0);
      await expect.poll(async () => (await readProbe(page)).alive).toBe(0);
    },
    comeBack: (page: Page) => openFixture(page, FIXTURE_F),
  },
  "saindo da página": {
    leave: async (page: Page) => {
      await goTo(page, "/");
      await expect(region(page, "Cena 3D").locator("canvas")).toBeVisible({
        timeout: 15_000,
      });
      await expect.poll(async () => (await readProbe(page)).alive).toBe(1);
    },
    comeBack: (page: Page) => goTo(page, "/verificacao"),
  },
};

/**
 * Navega sem trocar de documento, como um `<Link>`. Nenhuma página tem ainda um link para esta, e por isso o teste usa
 * o roteador que o Next.js deixa na janela.
 */
const goTo = (page: Page, path: string) =>
  page.evaluate((to) => {
    (
      window as unknown as { next: { router: { push: (p: string) => void } } }
    ).next.router.push(to);
  }, path);

for (const [name, { leave, comeBack }] of Object.entries(REMOUNTS))
  test(`10 remontagens ${name} não aumentam os recursos (SC-016, EC-42)`, async ({
    page,
  }) => {
    test.slow();
    const start = await imageOf(page);
    const contexts = (await readProbe(page)).created;
    let first: unknown;
    for (let cycle = 1; cycle <= CYCLES; cycle += 1) {
      await test.step(`ciclo ${String(cycle)}`, async () => {
        await leave(page);
        await comeBack(page);
        await expectScene(page);
        await expect.poll(async () => (await readProbe(page)).alive).toBe(1);
        const inUse = {
          ...(await resources(page)).inUse,
          listeners: await listeners(page),
        };
        first ??= inUse;
        expect(inUse).toEqual(first);
      });
    }
    // Prova que houve remontagem: cada volta criou um contexto novo.
    expect((await readProbe(page)).created).toBeGreaterThanOrEqual(
      contexts + CYCLES,
    );
    expect((await imageOf(page)).equals(start)).toBe(true);
  });

test("modo, ambiente, ocultação, sombras e câmera não refazem a geometria (FR-134)", async ({
  page,
}) => {
  test.slow();
  // Aciona e espera o quadro que mostra o resultado, para cada vista ser mesmo desenhada.
  const turn = async (name: string, steps: number) => {
    for (let step = 0; step < steps; step += 1) {
      await press(page, name);
      await nextFrame(page);
    }
  };
  const seeEverything = async () => {
    await mode(page, "Visão interna").click();
    for (const name of ["Cozinha", "Quarto", "Banheiro", "Sala de estar"]) {
      await mode(page, name).click();
      await turn("Girar para a direita", FULL_TURN);
    }
    await mode(page, "Vista superior").click();
    await nextFrame(page);
    await turn("Aproximar", 1);
    await turn("Mover para a direita", 1);
    await mode(page, "Visão 3D").click();
    await nextFrame(page);
    for (const name of ["Ocultar paredes da frente", "Sombras"])
      for (let change = 0; change < 2; change += 1) {
        await toggle(page, name).click();
        await nextFrame(page);
      }
    // Uma volta completa, para cada parede sair e voltar.
    await turn("Girar para a esquerda", FULL_TURN);
    await turn("Restaurar câmera", 1);
    return resources(page);
  };

  // O Three.js só envia à GPU o que aparece pela primeira vez, como as marcas dos vãos. Refazer a geometria também
  // apagaria a anterior: na primeira volta, nada pode ser apagado.
  const atStart = await resources(page);
  const first = await seeEverything();
  expect(first.deleted.Buffer).toBe(atStart.deleted.Buffer);

  // Com tudo já visto, nada é criado nem apagado.
  const second = await seeEverything();
  expect(second.created.Buffer).toBe(first.created.Buffer);
  expect(second.deleted.Buffer).toBe(first.deleted.Buffer);
  expect(second.inUse).toEqual(first.inUse);
});

for (const name of MODES)
  test(`${name}: parada por 5 s, não desenha nenhum quadro (SC-025)`, async ({
    page,
  }) => {
    await mode(page, name).click();
    await waitForIdle(page);
    const before = await draws(page);
    await page.waitForTimeout(5_000);
    expect(await draws(page)).toBe(before);
  });

test("em trocas rápidas vale a última, sem mistura nem sobra de outra casa (EC-38)", async ({
  page,
}) => {
  test.slow();
  await openFixture(page, FIXTURE_A);
  const alone = await imageOf(page);
  const { inUse } = await resources(page);

  // Inclui casas sem cena: ela é desmontada antes de terminar de abrir.
  const order = ["F", "Vazia", "D", "G1", "F", "L", "H", "Vazia", "F", "A"];
  for (const pause of ["nenhuma", "um quadro"]) {
    await test.step(`pausa: ${pause}`, async () => {
      await picker(page).evaluate(
        async (select: HTMLSelectElement, { ids, waits }) => {
          for (const id of [...ids, ...ids, ...ids]) {
            select.value = id;
            select.dispatchEvent(new Event("change", { bubbles: true }));
            // Uma tarefa basta para o React aplicar a troca.
            await new Promise((resolve) => {
              if (waits) requestAnimationFrame(resolve);
              else setTimeout(resolve);
            });
          }
        },
        { ids: order, waits: pause === "um quadro" },
      );
      await expect(region(page, "Sobre a casa")).toContainText(
        "Ambiente retangular",
      );
      await expectScene(page);
      await expect(canvas(page)).toHaveCount(1);
      await expect.poll(async () => (await readProbe(page)).alive).toBe(1);
      const left = (await resources(page)).inUse;
      expect(left.Buffer).toBe(inUse.Buffer);
      expect(left.Texture).toBe(inUse.Texture);
      // O programa do vidro é da cena, e não da casa: só existe se uma casa com vidro chegou a ser desenhada nela.
      expect(left.Program).toBeLessThanOrEqual(inUse.Program);
      expect((await imageOf(page)).equals(alone)).toBe(true);
    });
  }
});

test("sair durante uma perda de contexto não deixa prazo pendente (EC-42)", async ({
  page,
}) => {
  await page.evaluate(() => {
    document
      .querySelector("canvas")
      ?.getContext("webgl2")
      ?.getExtension("WEBGL_lose_context")
      ?.loseContext();
  });
  await expect(scene(page).getByText(/foi interrompida/)).toBeVisible();
  await openFixture(page, EMPTY);
  await openFixture(page, FIXTURE_F);
  await expectScene(page);
  // O prazo da cena anterior era de 5 s: se continuasse, trocaria a cena nova pela alternativa em texto.
  await page.waitForTimeout(5_500);
  await expect(canvas(page)).toBeVisible();
  await expect(scene(page).getByRole("alert")).toHaveCount(0);
  await expect(scene(page).getByText(/foi interrompida/)).toHaveCount(0);
});

/** Largura dividida pela altura do que não é fundo, e as do canvas na tela e na memória. */
async function proportionsOf(page: Page) {
  const image = (await imageOf(page)).toString("base64");
  const house = await page.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes]));
    const { width, height } = bitmap;
    const context = new OffscreenCanvas(width, height).getContext("2d");
    if (!context) throw new Error("sem canvas 2D");
    context.drawImage(bitmap, 0, 0);
    const { data } = context.getImageData(0, 0, width, height);
    const [xs, ys] = [new Set<number>(), new Set<number>()];
    for (let at = 0; at < data.length; at += 4) {
      const isBackground =
        data[at] === 0xf2 && data[at + 1] === 0xf4 && data[at + 2] === 0xf1;
      if (isBackground) continue;
      xs.add((at / 4) % width);
      ys.add(Math.floor(at / 4 / width));
    }
    return xs.size / ys.size;
  }, image);
  return {
    house,
    ...(await canvas(page).evaluate((element: HTMLCanvasElement) => {
      const box = element.getBoundingClientRect();
      return {
        box: box.width / box.height,
        buffer: element.width / element.height,
      };
    })),
  };
}

test("redimensionar não distorce a casa (EC-34, FR-132)", async ({ page }) => {
  await openFixture(page, FIXTURE_A);
  await mode(page, "Vista superior").click();
  // A Fixture A tem 4,30 × 5,30 m por fora, e a vista superior não tem perspectiva.
  const expected = 4.3 / 5.3;
  const seen = new Set<string>();
  for (const viewport of [
    { width: 1280, height: 1900 },
    { width: 700, height: 900 },
    { width: 320, height: 640 },
    { width: 1920, height: 1080 },
  ]) {
    await page.setViewportSize(viewport);
    const { house, box, buffer } = await proportionsOf(page);
    expect(Math.abs(house - expected), String(viewport.width)).toBeLessThan(
      0.02,
    );
    expect(Math.abs(buffer - box)).toBeLessThan(0.02);
    seen.add(box.toFixed(2));
  }
  // Prova que a forma da cena mudou de verdade.
  expect(seen.size).toBeGreaterThan(2);
});
