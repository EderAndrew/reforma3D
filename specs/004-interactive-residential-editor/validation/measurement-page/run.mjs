/**
 * Medição da T062 no Chrome instalado, com GPU. Com a página em `apps/web/app/medicao/` e `pnpm start` no ar:
 * `node app/medicao/run.mjs`, a partir de `apps/web`, ou `node app/medicao/run.mjs limit grid` só para essas casas. Tudo é feito pelos campos e botões da tela.
 */
import { chromium } from "@playwright/test";

const URL = "http://localhost:3000";
const OPENINGS = 7;
const only = process.argv.slice(2);
/** Alterações medidas por casa, depois da primeira, que é informada à parte. */
const EDITS = { F: 100, limit: 100, grid: 30 };

const at = (values, q) => {
  const list = values.toSorted((a, b) => a - b);
  return list[Math.max(0, Math.ceil(list.length * q) - 1)];
};
const summary = (values) =>
  `mediana ${at(values, 0.5).toFixed(1)}, p95 ${at(values, 0.95).toFixed(1)}, pior ${Math.max(...values).toFixed(1)} (${values.length})`;

/**
 * Registra cada quadro: quando começou, quando a GPU acabou (`readPixels` espera por ela) e quantos buffers já tinham
 * sido criados, para saber qual é o primeiro quadro com a cena nova.
 */
function probe() {
  const frames = (window.frames3d = []);
  const live = (window.live = { Buffer: 0, Texture: 0, Program: 0 });
  window.createdBuffers = 0;
  window.blocked = [];
  new PerformanceObserver((list) => {
    for (const { startTime, duration } of list.getEntries())
      window.blocked.push({ startTime, duration });
  }).observe({ entryTypes: ["longtask"] });
  const proto = WebGL2RenderingContext.prototype;
  for (const kind of ["Buffer", "Texture", "Program"]) {
    const create = proto[`create${kind}`];
    const remove = proto[`delete${kind}`];
    proto[`create${kind}`] = function (...args) {
      live[kind] += 1;
      if (kind === "Buffer") window.createdBuffers += 1;
      return create.apply(this, args);
    };
    proto[`delete${kind}`] = function (item) {
      if (item) live[kind] -= 1;
      return remove.call(this, item);
    };
  }
  let frame = null;
  const pixel = new Uint8Array(4);
  for (const name of ["drawArrays", "drawElements"]) {
    const original = proto[name];
    proto[name] = function (...args) {
      if (!frame) {
        frame = { start: performance.now() };
        const current = frame;
        queueMicrotask(() => {
          this.readPixels(0, 0, 1, 1, this.RGBA, this.UNSIGNED_BYTE, pixel);
          current.end = performance.now();
          current.buffers = window.createdBuffers;
          frames.push(current);
          frame = null;
        });
      }
      return original.apply(this, args);
    };
  }

  const nextFrame = () => new Promise(requestAnimationFrame);
  const panel = () =>
    document.querySelector('[aria-label="Histórico"]').closest("main");
  const button = (test) =>
    [...panel().querySelectorAll("button")].find((item) =>
      test(item.getAttribute("aria-label") ?? item.textContent.trim()),
    );
  window.act = {
    button,
    /** Sem nenhum quadro novo por 200 ms: o que se mede a seguir não é resto da ação anterior. */
    async quiet() {
      let count = -1;
      while (count !== frames.length) {
        count = frames.length;
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
    },
    /** Do clique ao fim do primeiro quadro que mostra o resultado. */
    async timed(element, needsNewScene) {
      await window.act.quiet();
      frames.length = 0;
      window.blocked.length = 0;
      const buffers = window.createdBuffers;
      const start = performance.now();
      element.click();
      const shows = (item) =>
        item.start >= start && (!needsNewScene || item.buffers > buffers);
      while (!frames.some(shows)) {
        if (performance.now() - start > 20_000)
          throw new Error(`Sem quadro: ${element.textContent}`);
        await nextFrame();
      }
      const ms = frames.find(shows).end - start;
      await new Promise((resolve) => setTimeout(resolve, 60));
      return {
        ms,
        blockedMs: Math.max(0, ...window.blocked.map((b) => b.duration)),
      };
    },
    /** Digita a altura como a pessoa, e devolve o botão "Aplicar". */
    async typeHeight(text) {
      const input = document.querySelector(
        'input[data-field^="wall:"][data-field$=":height"]',
      );
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      ).set.call(input, text);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      await nextFrame();
      await nextFrame();
      return button((name) => name === "Aplicar");
    },
  };
}

async function open(path) {
  const browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-precise-memory-info", "--js-flags=--expose-gc"],
  });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
  });
  page.setDefaultTimeout(60_000);
  await page.addInitScript(probe);
  await page.goto(URL + path);
  return { browser, page };
}

/** Depois de centenas de ações, `close()` às vezes não volta: a medição já acabou, e 5 s bastam. */
const close = (browser) =>
  Promise.race([
    browser.close(),
    new Promise((resolve) => setTimeout(resolve, 5_000)),
  ]);

const show = (page, plan) =>
  page.evaluate(async (name) => {
    const start = window.measure.show(name);
    while (!window.frames3d.some((frame) => frame.start >= start))
      await new Promise(requestAnimationFrame);
    return window.frames3d.find((frame) => frame.start >= start).end - start;
  }, plan);

const info = (page) =>
  page.evaluate(async () => {
    await window.act.quiet();
    window.gc();
    return {
      ...window.live,
      heapMB: Number((performance.memory.usedJSHeapSize / 1e6).toFixed(1)),
    };
  });

/** A primeira parede inteira da lista: um lado de parede não tem altura. */
const selectWall = (page) =>
  page.evaluate(async () => {
    const field = 'input[data-field^="wall:"][data-field$=":height"]';
    for (const item of document.querySelectorAll("li button")) {
      if (!item.textContent.trim().startsWith("Parede")) continue;
      item.click();
      await window.act.quiet();
      if (document.querySelector(field)) return;
    }
    throw new Error("Nenhuma parede com altura.");
  });

const applyHeight = (page, text) =>
  page.evaluate(
    async (value) => window.act.timed(await window.act.typeHeight(value), true),
    text,
  );
const press = (page, word) =>
  page.evaluate(
    (start) =>
      window.act.timed(
        window.act.button((name) => name.startsWith(start)),
        true,
      ),
    word,
  );

{
  const { browser, page } = await open("/visualizacao");
  console.log(
    await page.evaluate(() => {
      const gl = document.createElement("canvas").getContext("webgl2");
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      return gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
    }),
    browser.version(),
  );
  await close(browser);
}

console.log("\n# Abrir /visualizacao, da navegação ao primeiro desenho, em ms");
if (only.length === 0) {
  const [first, second] = [[], []];
  const drawn = async (page) => {
    await page.waitForFunction(() => window.frames3d.length > 0);
    return page.evaluate(() => window.frames3d[0].end);
  };
  for (let index = 0; index < OPENINGS; index += 1) {
    const { browser, page } = await open("/visualizacao");
    first.push(await drawn(page));
    await page.reload();
    second.push(await drawn(page));
    await close(browser);
  }
  console.log(
    `sem cache: ${summary(first)}\ncom o código baixado: ${summary(second)}`,
  );
}

for (const plan of only.length > 0 ? only : ["F", "limit", "grid"]) {
  console.log(`\n# ${plan}`);
  const opened = [];
  for (let index = 0; index < OPENINGS; index += 1) {
    const { browser, page } = await open("/medicao");
    await page.waitForFunction(() => "measure" in window);
    opened.push(await show(page, plan));
    await close(browser);
  }
  console.log(`da entrega da casa ao primeiro desenho: ${summary(opened)}`);

  const { browser, page } = await open("/medicao");
  await page.waitForFunction(() => "measure" in window);
  await show(page, plan);

  const selected = await page.evaluate(async () => {
    const all = [...document.querySelectorAll("li button")];
    const results = [];
    for (let index = 0; index < 60; index += 1)
      results.push(
        await window.act.timed(all[(index * 7) % all.length], false),
      );
    return results;
  });
  console.log(`selecionar: ${summary(selected.map(({ ms }) => ms))}`);
  console.log(
    `  bloqueio: ${summary(selected.map(({ blockedMs }) => blockedMs))}`,
  );

  await selectWall(page);
  const heights = ["2,80", "2,90"];
  const first = await applyHeight(page, "3,00");
  console.log(
    `primeira alteração, que baixa o gerador: ${first.ms.toFixed(1)}`,
  );
  console.log("recursos e memória, com 1 alteração:", await info(page));

  const rounds = plan === "grid" ? 1 : 3;
  const [applied, undone, redone] = [[], [], []];
  for (let round = 1; round <= rounds; round += 1) {
    for (let index = 0; index < EDITS[plan]; index += 1)
      applied.push(await applyHeight(page, heights[index % 2]));
    console.log(
      `  rodada ${round}, ${EDITS[plan]} alterações:`,
      await info(page),
    );
    for (let index = 0; index < 20; index += 1)
      undone.push(await press(page, "Desfazer"));
    for (let index = 0; index < 20; index += 1)
      redone.push(await press(page, "Refazer"));
    console.log("  20 desfeitas e refeitas:", await info(page));
  }
  for (const [name, list] of Object.entries({
    aplicar: applied,
    desfazer: undone,
    refazer: redone,
  }))
    console.log(
      `${name}: ${summary(list.map(({ ms }) => ms))}\n  bloqueio: ${summary(list.map(({ blockedMs }) => blockedMs))}`,
    );
  await close(browser);
}

// Um navegador que não fechou prenderia o processo.
process.exit(0);
