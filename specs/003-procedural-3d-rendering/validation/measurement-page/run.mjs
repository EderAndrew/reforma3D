/**
 * Medição da T096 no Chrome instalado, com GPU. Com a página em `apps/web/app/medicao/` e `pnpm start` no ar:
 * `node app/medicao/run.mjs`, a partir de `apps/web`. Cada abertura a frio usa um navegador novo.
 */
import { chromium } from "@playwright/test";

const URL = "http://localhost:3000";
const RUNS = 7;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const at = (values, q) => {
  const list = values.toSorted((a, b) => a - b);
  return list[Math.min(list.length - 1, Math.floor(list.length * q))];
};
const summary = (values) =>
  `mediana ${at(values, 0.5).toFixed(1)}, pior ${Math.max(...values).toFixed(1)}`;

/**
 * Registra cada quadro: quando começou, quando a GPU acabou, desenhos e triângulos. `readPixels` espera a GPU: sem ele,
 * só a CPU seria medida. Conta também os recursos vivos e os bloqueios da thread.
 */
function probe() {
  const frames = (window.frames3d = []);
  const live = (window.live = {});
  window.blocked = [];
  new PerformanceObserver((list) => {
    for (const { startTime, duration } of list.getEntries())
      window.blocked.push({ startTime, duration });
  }).observe({ entryTypes: ["longtask"] });
  const proto = WebGL2RenderingContext.prototype;
  for (const kind of ["Buffer", "Texture", "Program"]) {
    live[kind] = 0;
    const create = proto[`create${kind}`];
    const remove = proto[`delete${kind}`];
    proto[`create${kind}`] = function (...args) {
      live[kind] += 1;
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
        frame = { start: performance.now(), draws: 0, triangles: 0 };
        const current = frame;
        queueMicrotask(() => {
          this.readPixels(0, 0, 1, 1, this.RGBA, this.UNSIGNED_BYTE, pixel);
          current.end = performance.now();
          frames.push(current);
          frame = null;
        });
      }
      frame.draws += 1;
      frame.triangles += (name === "drawArrays" ? args[2] : args[1]) / 3;
      return original.apply(this, args);
    };
  }
  // Os ponteiros do giro são simulados, e o navegador não os captura.
  Element.prototype.setPointerCapture = () => {};
  Element.prototype.releasePointerCapture = () => {};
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

async function openMeasure() {
  const opened = await open("/medicao");
  await opened.page.waitForFunction(() => "measure" in window);
  await opened.page.evaluate(() => window.measure.preload());
  await wait(800);
  return opened;
}

/** Da entrega da casa ao fim do primeiro quadro dela, e o maior bloqueio no caminho. */
async function show(page, name) {
  const result = await page.evaluate(async (plan) => {
    window.frames3d.length = 0;
    window.blocked.length = 0;
    const start = window.measure.show(plan);
    const committed = performance.now();
    while (!window.frames3d.some((frame) => frame.start >= start))
      await new Promise(requestAnimationFrame);
    const first = window.frames3d.find((frame) => frame.start >= start);
    return {
      commitMs: committed - start,
      firstDrawMs: first.end - start,
      draws: first.draws,
      triangles: first.triangles,
    };
  }, name);
  await wait(400);
  const blockedMs = await page.evaluate(() =>
    Math.max(0, ...window.blocked.map(({ duration }) => duration)),
  );
  return { ...result, blockedMs };
}

/** Uma volta inteira por arraste, um passo por quadro da tela, com a ocultação e as sombras reais. */
const turn = (page) =>
  page.evaluate(async () => {
    const canvas = document.querySelector("canvas");
    const box = canvas.getBoundingClientRect();
    const steps = 360;
    const send = (type, x) =>
      canvas.dispatchEvent(
        new PointerEvent(type, {
          pointerId: 1,
          pointerType: "mouse",
          isPrimary: true,
          bubbles: true,
          button: type === "pointermove" ? -1 : 0,
          buttons: type === "pointerup" ? 0 : 1,
          clientX: x,
          clientY: box.top + box.height / 2,
        }),
      );
    const left = box.left + 5;
    send("pointerdown", left);
    window.frames3d.length = 0;
    const gaps = [];
    let last = await new Promise(requestAnimationFrame);
    for (let index = 1; index <= steps; index += 1) {
      send("pointermove", left + (index * box.height) / steps);
      const now = await new Promise(requestAnimationFrame);
      gaps.push(now - last);
      last = now;
    }
    send("pointerup", left + box.height);
    const frames = window.frames3d;
    return {
      gaps,
      work: frames.map(({ start, end }) => end - start),
      draws: frames.map(({ draws }) => draws),
    };
  });

const info = (page) =>
  page.evaluate(() => {
    window.gc();
    return {
      ...window.live,
      heapMB: (performance.memory.usedJSHeapSize / 1e6).toFixed(1),
    };
  });

{
  const { browser, page } = await open("/medicao");
  console.log(
    await page.evaluate(() => {
      const gl = document.createElement("canvas").getContext("webgl2");
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      return gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
    }),
    browser.version(),
  );
  await browser.close();
}

console.log("\n# A frio: um navegador novo por abertura, em ms");
for (const plan of ["F", "limit", "grid", "comb", "fan"]) {
  const computed = [];
  const shown = [];
  for (let index = 0; index < RUNS; index += 1) {
    const first = await openMeasure();
    computed.push(
      await first.page.evaluate((name) => window.measure.compute(name), plan),
    );
    await first.browser.close();
    if (computed[0].kind !== "ready") continue;
    const second = await openMeasure();
    shown.push(await show(second.page, plan));
    await second.browser.close();
  }
  const pick = (runs, field) => summary(runs.map((run) => run[field]));
  console.log(
    `${plan}: ${computed[0].kind}, ${computed[0].triangles ?? 0} triângulos\n  validar e analisar: ${pick(computed, "openMs")}`,
  );
  if (shown.length === 0) continue;
  console.log(
    `  gerar: ${pick(computed, "sceneMs")}\n  soma: ${summary(computed.map((run) => run.openMs + run.sceneMs))}\n  pontos de observação: ${pick(computed, "viewpointsMs")}\n  até o primeiro desenho: ${pick(shown, "firstDrawMs")}\n  maior bloqueio da thread: ${pick(shown, "blockedMs")}`,
  );
}

console.log("\n# Na mesma página");
{
  const { browser, page } = await openMeasure();
  for (const plan of ["F", "limit", "grid"]) {
    const other = plan === "F" ? "limit" : "F";
    const computed = [];
    const shown = [];
    for (let index = 0; index < 10; index += 1) {
      await show(page, other);
      computed.push(
        await page.evaluate((name) => window.measure.compute(name), plan),
      );
      shown.push(await show(page, plan));
    }
    console.log(
      `${plan}: trocar, soma ${summary(computed.map((run) => run.openMs + run.sceneMs))}, até desenhar ${summary(shown.map((run) => run.firstDrawMs))}, primeiro quadro com ${shown[0].draws} desenhos e ${shown[0].triangles} triângulos`,
    );
    const shadows = page.getByRole("switch", { name: /sombra/i });
    for (const on of [false, true]) {
      if ((await shadows.isChecked()) !== on) await shadows.click();
      await wait(500);
      const { gaps, work, draws } = await turn(page);
      console.log(
        `  ${on ? "com" : "sem"} sombra: ${work.length} quadros, intervalo p50 ${at(gaps, 0.5).toFixed(1)} p95 ${at(gaps, 0.95).toFixed(1)}, trabalho p50 ${at(work, 0.5).toFixed(2)} p95 ${at(work, 0.95).toFixed(2)}, desenhos de ${Math.min(...draws)} a ${Math.max(...draws)}`,
      );
    }
    console.log("  recursos e memória:", await info(page));
  }
  const turning = turn(page);
  const start = performance.now();
  await page.getByRole("switch", { name: /sombra/i }).click();
  console.log(
    `interruptor durante o giro da grade: ${(performance.now() - start).toFixed(0)} ms`,
  );
  await turning;
  await show(page, "F");
  const before = await info(page);
  for (let index = 0; index < 20; index += 1)
    await show(page, index % 2 ? "F" : "limit");
  console.log("20 trocas:", before, "→", await info(page));
  await browser.close();
}

console.log("\n# /visualizacao: da navegação ao primeiro desenho, em ms");
{
  const first = [];
  const second = [];
  const blocked = [];
  const drawn = async (page) => {
    await page.waitForFunction(() => window.frames3d.length > 0);
    return page.evaluate(() => window.frames3d[0].end);
  };
  for (let index = 0; index < RUNS; index += 1) {
    const { browser, page } = await open("/visualizacao");
    first.push(await drawn(page));
    await page.reload();
    second.push(await drawn(page));
    await wait(400);
    blocked.push(
      await page.evaluate(() =>
        Math.max(0, ...window.blocked.map(({ duration }) => duration)),
      ),
    );
    await browser.close();
  }
  console.log(
    `sem cache: ${summary(first)}\ncom o código baixado: ${summary(second)}\nmaior bloqueio: ${summary(blocked)}`,
  );
}
