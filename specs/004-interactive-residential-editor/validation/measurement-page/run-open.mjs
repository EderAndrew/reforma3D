/**
 * Medição da T112: abrir `/visualizacao` na `main` e na versão final, intercaladas, pelo método da 004.3. Cada versão
 * com o seu `pnpm start` (final em :3000; `main` num `git worktree` no mesmo disco, com `pnpm start -p 3001`). Copiar
 * para `apps/web/` e rodar `node run-open.mjs > resultados.jsonl`. Duas séries de 8 rodadas, a segunda com a ordem invertida;
 * cada rodada são sete navegadores novos. Saída: uma linha JSON por rodada.
 */
import { execSync } from "node:child_process";
import { chromium } from "@playwright/test";

const VERSIONS = {
  main: "http://localhost:3001",
  final: "http://localhost:3000",
};
const OPENINGS = 7;
const ROUNDS_PER_SERIES = 8;

/** O fim do primeiro quadro desenhado: `readPixels` espera a GPU. */
function probe() {
  window.frames3d = [];
  const proto = WebGL2RenderingContext.prototype;
  const pixel = new Uint8Array(4);
  let pending = false;
  for (const name of ["drawArrays", "drawElements"]) {
    const original = proto[name];
    proto[name] = function (...args) {
      if (!pending && window.frames3d.length === 0) {
        pending = true;
        queueMicrotask(() => {
          this.readPixels(0, 0, 1, 1, this.RGBA, this.UNSIGNED_BYTE, pixel);
          window.frames3d.push({ end: performance.now() });
        });
      }
      return original.apply(this, args);
    };
  }
}

const drawn = async (page) => {
  await page.waitForFunction(() => window.frames3d.length > 0, null, {
    timeout: 60_000,
  });
  return page.evaluate(() => window.frames3d[0].end);
};

async function round(version) {
  const cold = [];
  const cached = [];
  for (let index = 0; index < OPENINGS; index += 1) {
    const browser = await chromium.launch({ channel: "chrome" });
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 2,
    });
    await page.addInitScript(probe);
    await page.goto(`${VERSIONS[version]}/visualizacao`);
    cold.push(await drawn(page));
    await page.reload();
    cached.push(await drawn(page));
    await Promise.race([
      browser.close(),
      new Promise((resolve) => setTimeout(resolve, 5_000)),
    ]);
  }
  return { cold, cached };
}

const load = () =>
  execSync("sysctl -n vm.loadavg").toString().trim().split(" ")[1];

for (const [series, first, second] of [
  [1, "main", "final"],
  [2, "final", "main"],
]) {
  for (let index = 0; index < ROUNDS_PER_SERIES; index += 1) {
    const version = index % 2 === 0 ? first : second;
    const before = load();
    const result = await round(version);
    console.log(
      JSON.stringify({
        series,
        round: index + 1,
        version,
        load: before,
        ...result,
      }),
    );
  }
}
