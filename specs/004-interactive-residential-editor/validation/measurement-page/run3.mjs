/**
 * Medição da T110: prévia aceita em casa pesada, no Chrome instalado, com GPU. Com a página `medicao` (que traz a casa
 * `movable`) em `apps/web/app/medicao/` e `pnpm start` no ar: `node app/medicao/run3.mjs`, a partir de `apps/web`.
 * Método de DOM, o mesmo da T097 (`run2.mjs`): do evento ao texto da prévia, sem esperar o quadro desenhado.
 */
import { chromium } from "@playwright/test";

const URL = "http://localhost:3000/medicao";
const at = (v, q) => {
  const l = v.toSorted((a, b) => a - b);
  return l[Math.max(0, Math.ceil(l.length * q) - 1)];
};
const sum = (v) =>
  `mediana ${at(v, 0.5).toFixed(1)}, p95 ${at(v, 0.95).toFixed(1)}, pior ${Math.max(...v).toFixed(1)} (${v.length})`;

const browser = await chromium.launch({
  channel: "chrome",
  args: ["--use-angle=metal", "--enable-gpu-rasterization"],
});
const p = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 2,
});
await p.addInitScript(() => {
  window.__long = [];
  new PerformanceObserver((l) =>
    window.__long.push(
      ...l.getEntries().map((e) => ({ start: e.startTime, ms: e.duration })),
    ),
  ).observe({ type: "longtask", buffered: true });
});
await p.goto(URL);
await p.waitForFunction(() => window.measure);
await p.evaluate(() => window.measure.show("movable"));
const region = (n) => p.getByRole("region", { name: n, exact: true });
await region("Casa em 3D").locator("canvas").waitFor({ timeout: 20000 });
await p.waitForTimeout(1500);

const list = region("Elementos da casa");
const names = await list.getByRole("button").allInnerTexts();
const WALL = names.find((n) =>
  /^Parede entre (Oeste e Leste|Leste e Oeste)$/.test(n),
);
console.log("parede:", WALL);
const select = () =>
  list.getByRole("button", { name: WALL, exact: true }).first().click();
await select();
const panel = region("Elemento selecionado");
const dist = panel.getByRole("textbox", {
  name: /^Distância para mover a parede/,
});
const [sideA, sideB] = [
  panel.getByRole("radio").nth(0),
  panel.getByRole("radio").nth(1),
];
console.log(
  "lados:",
  await panel
    .getByRole("radio")
    .evaluateAll((e) => e.map((x) => x.closest("label")?.textContent ?? x.id)),
);

const PV = () =>
  (document.body.textContent.match(/\p{L}+: [\d,]+ → [\d,]+/gu) ?? []).join(
    "|",
  );
await p.evaluate((src) => {
  const pv = new Function(`return (${src})()`);
  window.__ev = { input: 0, blur: 0, shown: 0, last: pv() };
  document.addEventListener(
    "input",
    () => {
      window.__ev.input = performance.now();
      window.__ev.shown = 0;
    },
    true,
  );
  document.addEventListener(
    "focusout",
    () => {
      window.__ev.blur = performance.now();
    },
    true,
  );
  new MutationObserver(() => {
    const now = pv();
    if (now !== window.__ev.last) {
      window.__ev.last = now;
      if (!window.__ev.shown) window.__ev.shown = performance.now();
    }
  }).observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
  });
}, PV.toString());

const longSince = (t) =>
  p.evaluate(
    (t0) => window.__long.filter((e) => e.start >= t0).map((e) => e.ms),
    t,
  );
const now = () => p.evaluate(() => performance.now());

// Prévia pela saída do campo.
const previewMs = async (side, text) => {
  await side.click();
  await dist.fill(text);
  await dist.blur();
  await p.waitForFunction(() => window.__ev.shown, null, { timeout: 10000 });
  await p.waitForTimeout(80);
  const ev = await p.evaluate(() => window.__ev);
  return { fromInput: ev.shown - ev.input, fromBlur: ev.shown - ev.blur };
};
const t0 = await now();
const firstPreview = await previewMs(sideA, "0,10");
console.log("primeira prévia da visita (1)", JSON.stringify(firstPreview));
const others = [];
for (let i = 0; i < 40; i++) {
  const side = i % 2 === 0 ? sideA : sideB;
  const text = (0.01 + ((i * 7) % 30) / 100).toFixed(2).replace(".", ",");
  others.push(await previewMs(side, text));
}
console.log(
  "prévia, do input ao texto",
  sum(others.map((o) => o.fromInput)),
  "| da saída do campo ao texto",
  sum(others.map((o) => o.fromBlur)),
);
console.log(
  "tarefas longas nas prévias:",
  JSON.stringify((await longSince(t0)).map(Math.round)),
);

// Prévia pela pausa de 500 ms, sem sair do campo: só acontece fora do modo lento.
const paused = [];
let calculating = 0;
for (let i = 0; i < 10; i++) {
  await (i % 2 === 0 ? sideA : sideB).click();
  await dist.focus();
  await dist.fill((0.03 + i / 100).toFixed(2).replace(".", ","));
  const appeared = await p
    .waitForFunction(() => window.__ev.shown, null, { timeout: 3000 })
    .then(() => true)
    .catch(() => false);
  if (appeared) {
    const ev = await p.evaluate(() => window.__ev);
    paused.push(ev.shown - ev.input);
  } else if (await panel.getByText("Calculando…").isVisible()) calculating += 1;
}
console.log(
  "prévia pela pausa, do input ao texto",
  paused.length ? sum(paused) : "nenhuma",
  "| ficaram em Calculando…:",
  calculating,
);
await dist.blur();

// Aplicar com a prévia pronta e sem.
const raf2 = () =>
  p.evaluate(
    () =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );
const apply = async (ready) => {
  await sideA.click();
  const text = (0.02 + Math.random() * 0.2).toFixed(2).replace(".", ",");
  await dist.fill(text);
  if (ready) {
    await dist.blur();
    await p.waitForFunction(() => window.__ev.shown, null, { timeout: 10000 });
    await dist.focus();
  }
  const t = await now();
  await dist.press("Enter");
  await p.waitForFunction(
    () =>
      [...document.querySelectorAll('[role="status"]')].some((e) =>
        e.textContent.includes("Mudança aplicada"),
      ),
    null,
    { polling: "raf" },
  );
  const t1 = await now();
  await raf2();
  await p.getByRole("button", { name: /^Desfazer/ }).click();
  await p.waitForTimeout(300);
  await select();
  return t1 - t;
};
const ready = [];
const cold = [];
for (let i = 0; i < 15; i++) ready.push(await apply(true));
for (let i = 0; i < 15; i++) cold.push(await apply(false));
console.log("aplicar com prévia pronta", sum(ready));
console.log("aplicar sem prévia pronta", sum(cold));
await browser.close();
