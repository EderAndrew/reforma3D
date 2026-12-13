/**
 * Medição da T051 no Chrome instalado, com GPU. Com a página em `apps/web/app/medicao/` e `pnpm start` no ar:
 * `node app/medicao/run.mjs`, a partir de `apps/web`. Cada abertura a frio usa um navegador novo.
 */
import { chromium } from "@playwright/test";

const URL = "http://localhost:3000";
const PLANS = ["F", "limit", "grid"];
const RUNS = 7;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const sorted = (values) => values.toSorted((a, b) => a - b);
const summary = (values) => {
  const list = sorted(values);
  return `mediana ${list[list.length >> 1].toFixed(1)}, pior ${list.at(-1).toFixed(1)}`;
};

async function open(path, init) {
  const browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-precise-memory-info", "--js-flags=--expose-gc"],
  });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
  });
  page.setDefaultTimeout(60_000);
  if (init) await page.addInitScript(init);
  await page.goto(URL + path);
  return { browser, page };
}

const ready = async (page) => {
  await page.waitForFunction(() => "measure" in window);
  await wait(800);
};
const call = (page, name, ...args) =>
  page.evaluate(([fn, list]) => window.measure[fn](...list), [name, args]);

{
  const { browser, page } = await open("/medicao");
  console.log(
    await page.evaluate(() => {
      const gl = document.createElement("canvas").getContext("webgl2");
      const info = gl.getExtension("WEBGL_debug_renderer_info");
      return gl.getParameter(info.UNMASKED_RENDERER_WEBGL);
    }),
    browser.version(),
  );
  await browser.close();
}

console.log("\n# A frio: primeira abertura em um navegador novo, em ms");
for (const plan of [...PLANS, "fan"]) {
  const runs = [];
  for (let index = 0; index < RUNS; index += 1) {
    const { browser, page } = await open("/medicao");
    await ready(page);
    await page.evaluate(() => {
      window.blocked = [];
      new PerformanceObserver((list) => {
        for (const { duration } of list.getEntries())
          window.blocked.push(duration);
      }).observe({ entryTypes: ["longtask"] });
    });
    const result = await call(page, "open", plan);
    await wait(300);
    const blocked = await page.evaluate(() => window.blocked);
    runs.push({ ...result, blockedMs: Math.max(0, ...blocked) });
    await browser.close();
  }
  const pick = (field) =>
    runs[0][field] === undefined ? "-" : summary(runs.map((run) => run[field]));
  console.log(
    `${plan}: ${runs[0].kind ?? `${runs[0].triangles} triângulos`}\n  abrir e analisar: ${pick("openMs")}\n  gerar: ${pick("sceneMs")}`,
  );
  if (runs[0].sceneMs !== undefined)
    console.log(
      `  soma: ${summary(runs.map((run) => run.openMs + run.sceneMs))}\n  até o primeiro desenho: ${pick("firstDrawMs")}`,
    );
  console.log(`  maior bloqueio da thread: ${pick("blockedMs")}`);
}

console.log("\n# Na mesma página: reconstrução, quadros e memória");
{
  const { browser, page } = await open("/medicao");
  await ready(page);
  for (const plan of PLANS) {
    const other = plan === "F" ? "limit" : "F";
    const runs = [];
    for (let index = 0; index < 10; index += 1) {
      await call(page, "open", other);
      runs.push(await call(page, "open", plan));
    }
    console.log(
      `${plan}: refazer, soma ${summary(runs.map((run) => run.openMs + run.sceneMs))}, até desenhar ${summary(runs.map((run) => run.firstDrawMs))}`,
    );
    for (const shadows of [false, true]) {
      await call(page, "shadows", shadows);
      await wait(500);
      const turn = await call(page, "turn", 360);
      console.log(
        `  ${shadows ? "com" : "sem"} sombra: quadro p50 ${turn.gapP50.toFixed(1)} p95 ${turn.gapP95.toFixed(1)}, trabalho p50 ${turn.workP50.toFixed(2)} p95 ${turn.workP95.toFixed(2)} ms, ${turn.calls} desenhos, ${turn.triangles} triângulos`,
      );
    }
    await page.evaluate(() => window.gc());
    console.log("  memória:", await call(page, "info"));
  }
  const before = await page.getByRole("button").textContent();
  const turning = call(page, "turn", 120);
  const start = performance.now();
  await page.getByRole("button").click();
  const label = await page.getByRole("button").textContent();
  console.log(
    `botão durante o giro da última planta: "${before}" → "${label}" em ${(performance.now() - start).toFixed(0)} ms`,
  );
  await turning;
  await call(page, "open", "F");
  await page.evaluate(() => window.gc());
  const first = await call(page, "info");
  for (let index = 0; index < 20; index += 1)
    await call(page, "open", index % 2 ? "F" : "limit");
  await page.evaluate(() => window.gc());
  console.log("20 trocas:", first, "→", await call(page, "info"));
  await browser.close();
}

console.log(
  "\n# /visualizacao: da navegação ao primeiro desenho da casa, em ms",
);
{
  const first = [];
  const second = [];
  for (let index = 0; index < RUNS; index += 1) {
    const { browser, page } = await open("/visualizacao", () => {
      const proto = WebGL2RenderingContext.prototype;
      for (const name of ["drawArrays", "drawElements"]) {
        const original = proto[name];
        proto[name] = function (...args) {
          window.firstDraw ??= performance.now();
          return original.apply(this, args);
        };
      }
    });
    const drawn = async () => {
      await page.waitForFunction(() => window.firstDraw);
      return page.evaluate(() => window.firstDraw);
    };
    first.push(await drawn());
    await page.reload();
    second.push(await drawn());
    await browser.close();
  }
  console.log(
    `sem cache: ${summary(first)}\ncom o código baixado: ${summary(second)}`,
  );
}
