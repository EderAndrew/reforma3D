/**
 * T054 (SPEC-005): a primeira abertura do catálogo, da tecla Enter em "Adicionar objeto" até o catálogo aparecer, medida
 * na página com `performance.now`. Build de produção em :3000. Copiar para `apps/web/` e rodar `node run-catalog.mjs`.
 * Sete navegadores novos (Chrome do computador), com o código da página já baixado: uma visita e um recarregamento antes.
 */
import { chromium } from "@playwright/test";

const runs = [];
for (let index = 0; index < 7; index += 1) {
  const browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
  });
  const scene = page
    .getByRole("region", { name: "Casa em 3D", exact: true })
    .locator("canvas");
  await page.goto("http://localhost:3000/visualizacao");
  await scene.waitFor();
  await page.reload();
  await scene.waitFor();
  await page.waitForTimeout(1500);
  await page
    .getByRole("button", { name: "Adicionar objeto", exact: true })
    .focus();
  await page.evaluate(() => {
    window.__catalog = new Promise((resolve) => {
      let t0 = 0;
      addEventListener(
        "keydown",
        () => {
          t0 = performance.now();
        },
        { capture: true, once: true },
      );
      const check = () => {
        const shown = [...document.querySelectorAll("section")].some(
          (section) =>
            section.querySelector("h2")?.textContent === "Catálogo de objetos",
        );
        if (t0 > 0 && shown)
          requestAnimationFrame(() => {
            resolve(performance.now() - t0);
          });
        else requestAnimationFrame(check);
      };
      check();
    });
  });
  await page.keyboard.press("Enter");
  runs.push(Math.round(await page.evaluate(() => window.__catalog)));
  await browser.close();
}
console.log(JSON.stringify({ catalogFirstOpenMs: runs }));
