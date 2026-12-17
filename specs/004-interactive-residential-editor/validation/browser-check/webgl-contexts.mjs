// T109: conta o aviso de contextos WebGL demais no WebKit, com e sem uma sonda que guarda os contextos. Com
// `pnpm start` no ar, copiar para `apps/web/` e rodar `node webgl-contexts.mjs webkit 20` (ou `chromium`). `MODES=weak`
// escolhe a sonda, e `PRESSURE=1` força a coleta de lixo com memória antes de contar os contextos alcançáveis.
import { webkit, chromium } from "@playwright/test";

const engine = process.argv[2] === "chromium" ? chromium : webkit;
const CYCLES = Number(process.argv[3] ?? 10);
const WARNING = /too many active WebGL contexts/i;

function probe(mode) {
  if (mode === "none") return;
  const keep = [];
  window.__keep = keep;
  const original = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (...args) {
    const context = original.apply(this, args);
    if (context instanceof WebGL2RenderingContext) {
      keep.push(mode === "weak" ? new WeakRef(context) : context);
    }
    return context;
  };
}

const remounts = {
  empty: {
    leave: async (page) => {
      await pick(page, "Vazia: Casa sem paredes");
      await page.locator("canvas").first().waitFor({ state: "detached" });
    },
    back: (page) => pick(page, "F: Residência de referência"),
  },
  route: {
    leave: async (page) => {
      await page.evaluate(() => window.next.router.push("/"));
      await page
        .getByRole("region", { name: "Cena 3D" })
        .locator("canvas")
        .waitFor({ timeout: 15_000 });
    },
    back: (page) =>
      page.evaluate(() => window.next.router.push("/verificacao")),
  },
};

async function pick(page, label) {
  const region = page.getByRole("region", { name: "Verificação" });
  const select = region.getByRole("combobox", { name: "Casa de teste" });
  if (!(await select.isVisible()))
    await region.getByText("Verificação", { exact: true }).click();
  await select.selectOption({ label });
}

const sceneCanvas = (page) =>
  page.getByRole("region", { name: "Casa em 3D" }).locator("canvas");

const browser = await engine.launch();
for (const mode of (process.env.MODES ?? "none,weak,strong").split(",")) {
  for (const [name, { leave, back }] of Object.entries(remounts)) {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 1900 },
    });
    let warnings = 0;
    page.on("console", (m) => {
      if (WARNING.test(m.text())) warnings += 1;
    });
    await page.addInitScript(probe, mode);
    await page.goto("http://localhost:3000/verificacao");
    await sceneCanvas(page).waitFor({ timeout: 15_000 });
    for (let cycle = 0; cycle < CYCLES; cycle += 1) {
      await leave(page);
      await back(page);
      await sceneCanvas(page).waitFor({ timeout: 15_000 });
      await page.waitForTimeout(300);
    }
    if (process.env.PRESSURE) {
      for (let round = 0; round < 6; round += 1) {
        await page.evaluate(async () => {
          let junk = [];
          for (let i = 0; i < 40; i += 1)
            junk.push(new Array(1_000_000).fill(i));
          junk = null;
          await new Promise((r) => setTimeout(r, 200));
        });
      }
    }
    const kept = await page.evaluate(() => {
      const keep = window.__keep;
      if (!keep) return null;
      const live = keep
        .map((k) => (k instanceof WeakRef ? k.deref() : k))
        .filter(Boolean);
      return {
        created: keep.length,
        reachable: live.length,
        notLost: live.filter((c) => !c.isContextLost()).length,
      };
    });
    console.log(
      JSON.stringify({
        engine: engine.name(),
        mode,
        remount: name,
        cycles: CYCLES,
        warnings,
        kept,
      }),
    );
    await page.close();
  }
}
await browser.close();
