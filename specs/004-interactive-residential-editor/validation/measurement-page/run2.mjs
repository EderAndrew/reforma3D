// Temporário (T097): repete as medições da 004.4 (prévia) e da 004.5 (abertura e gravação) com o build em :3000.
import { chromium } from "@playwright/test";

const URL = "http://localhost:3000/visualizacao";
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

const observe = () => {
  window.__t = {};
  const mark = () => {
    const t = performance.now();
    if (!window.__t.status && document.querySelector("[data-save-status]"))
      window.__t.status = t;
    if (!window.__t.canvas && document.querySelector("canvas"))
      window.__t.canvas = t;
  };
  new MutationObserver(mark).observe(document, {
    childList: true,
    subtree: true,
  });
  window.__long = [];
  new PerformanceObserver((l) =>
    window.__long.push(...l.getEntries().map((e) => e.duration)),
  ).observe({ type: "longtask", buffered: true });
};

// 004.5: abertura sem casa gravada, depois com casa gravada, e salvar dez vezes.
const ctx = await browser.newContext();
const page = await ctx.newPage();
await page.addInitScript(observe);
const name = page.getByRole("textbox", { name: "Nome do projeto" });
const open = async () => {
  await page.goto(URL);
  await name.waitFor({ timeout: 15000 });
  await page.waitForFunction(() => window.__t.canvas, null, { timeout: 15000 });
  return page.evaluate(() => window.__t);
};
const first = await open();
console.log("abertura sem casa gravada", JSON.stringify(first));
const saves = [];
for (let i = 0; i < 10; i++) {
  await name.fill(`Casa ${i}`);
  const t = await page.evaluate(() => performance.now());
  await name.press("Enter");
  const done = await page.waitForFunction(
    () => {
      const s = document.querySelector("[data-save-status]");
      return s && /Salvo neste navegador/.test(s.textContent ?? "")
        ? performance.now()
        : false;
    },
    null,
    { polling: "raf" },
  );
  saves.push((await done.jsonValue()) - t);
  await page.waitForTimeout(150);
}
console.log(
  "salvar",
  sum(saves),
  "tarefas longas:",
  JSON.stringify(await page.evaluate(() => window.__long)),
);
const second = await open();
console.log("abertura com casa gravada", JSON.stringify(second));
await ctx.close();

// 004.4: prévia na tela.
const ctx2 = await browser.newContext();
const p = await ctx2.newPage();
await p.goto(URL);
const region = (n) => p.getByRole("region", { name: n, exact: true });
await region("Casa em 3D").locator("canvas").waitFor({ timeout: 15000 });
await p.waitForTimeout(1500);
const MIDDLE = "Parede entre Sala de estar / Cozinha e Quarto / Lavanderia";
await region("Elementos da casa")
  .getByRole("button", { name: MIDDLE, exact: true })
  .first()
  .click();
const panel = region("Elemento selecionado");
const dist = panel.getByRole("textbox", {
  name: /^Distância para mover a parede/,
});
const sideA = panel.getByRole("radio", {
  name: /^Para o lado de Quarto e Lavanderia$/,
});
const sideB = panel.getByRole("radio", {
  name: /^Para o lado de Cozinha e Sala de estar$/,
});
const raf2 = () =>
  p.evaluate(
    () =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );

const PV = () =>
  (document.body.textContent.match(/\w+: [\d,]+ → [\d,]+/g) ?? []).join("|");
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
const previewMs = async (side, text) => {
  await side.click();
  await dist.fill(text);
  await dist.blur();
  await p.waitForFunction(() => window.__ev.shown, null, { timeout: 5000 });
  await p.waitForTimeout(80);
  const ev = await p.evaluate(() => window.__ev);
  return { fromInput: ev.shown - ev.input, fromBlur: ev.shown - ev.blur };
};
const firstPreview = await previewMs(sideA, "0,10");
console.log(
  "primeira prévia da visita (1 medida)",
  JSON.stringify(firstPreview),
);
const others = [];
const combos = [
  [sideA, "0,05"],
  [sideB, "0,05"],
  [sideA, "0,15"],
  [sideB, "0,10"],
];
for (let i = 0; i < 40; i++) {
  const [s, v] = combos[i % combos.length];
  const text =
    i < 4 ? v : (0.01 + ((i * 7) % 30) / 100).toFixed(2).replace(".", ",");
  others.push(await previewMs(s, text));
}
console.log(
  "prévia, do input ao texto",
  sum(others.map((o) => o.fromInput)),
  "| da saída do campo ao texto",
  sum(others.map((o) => o.fromBlur)),
);
// Aplicar com a prévia pronta e sem.
const apply = async (ready) => {
  await sideA.click();
  const text = (0.02 + Math.random() * 0.2).toFixed(2).replace(".", ",");
  await dist.fill(text);
  if (ready) {
    const snap = await p.evaluate(() =>
      (document.body.textContent.match(/\w+: [\d,]+ → [\d,]+/g) ?? []).join(
        "|",
      ),
    );
    await dist.blur();
    await p.waitForFunction(
      (before) => {
        const now = (
          document.body.textContent.match(/\w+: [\d,]+ → [\d,]+/g) ?? []
        ).join("|");
        return now && now !== before;
      },
      snap,
      { polling: "raf" },
    );
    await dist.focus();
  }
  const t0 = await p.evaluate(() => performance.now());
  await dist.press("Enter");
  await p.waitForFunction(
    () =>
      [...document.querySelectorAll('[role="status"]')].some((e) =>
        e.textContent.includes("Mudança aplicada"),
      ),
    null,
    { polling: "raf" },
  );
  const t1 = await p.evaluate(() => performance.now());
  await raf2();
  // volta ao estado sem mudar a medição seguinte
  await p.getByRole("button", { name: /^Desfazer/ }).click();
  await p.waitForTimeout(200);
  await region("Elementos da casa")
    .getByRole("button", { name: MIDDLE, exact: true })
    .first()
    .click();
  return t1 - t0;
};
const ready = [];
const cold = [];
for (let i = 0; i < 15; i++) ready.push(await apply(true));
for (let i = 0; i < 15; i++) cold.push(await apply(false));
console.log("aplicar com prévia pronta", sum(ready));
console.log("aplicar sem prévia pronta", sum(cold));
await browser.close();
