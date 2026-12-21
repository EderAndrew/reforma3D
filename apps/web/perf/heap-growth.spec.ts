import { openHouse } from "@repo/editor/house";
import { writeHouse } from "@repo/editor/house-file";
import { furnishedHouse } from "@repo/furniture/fixtures";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import type { CDPSession, Page } from "@playwright/test";

import { expect, test } from "../e2e/fixtures";

/**
 * O que fica na memória depois de inserir e remover objetos (SPEC-005, T072, V-01, R-16). Roda junto da medição da V-01,
 * nas mesmas condições (`playwright.perf.config.ts`), e só ela tira instantâneos da memória: eles separam os dados da
 * aplicação (objetos, funções, vetores e textos), que mostram retenção, do código compilado e do que é do navegador, que
 * crescem enquanto o motor otimiza o que se repete. O primeiro e o último têm o mesmo estado: 199 objetos e um passo no
 * histórico. Os números vão para o console, e o registro é `validation/performance.md`.
 */
test.use({
  channel: "chrome",
  headless: false,
  launchOptions: { args: ["--ignore-gpu-blocklist"] },
  viewport: { width: 1280, height: 900 },
});

const ROUNDS = 4;
const region = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const panel = (page: Page) => region(page, "Elemento selecionado");

/** 200 objetos dentro da casa: os 20 da Casa F, dez vezes, cada vez um pouco deslocados. */
function denseText(): string {
  const base = furnishedHouse.objects.map(({ object }) => object);
  const objects = Array.from({ length: 10 }, (_, round) =>
    base.map((object, index) => ({
      ...object,
      id: `objeto-${String(round * base.length + index + 1)}`,
      name: round === 0 ? object.name : `${object.name} ${String(round + 1)}`,
      position: {
        xMm: object.position.xMm + ((round * 53) % 400) - 200,
        yMm: object.position.yMm + ((round * 71) % 400) - 200,
      },
    })),
  ).flat();
  const opened = openHouse(
    JSON.parse(JSON.stringify(referenceHouse.project)),
    undefined,
    objects,
  );
  if (!opened.ok) throw new Error(opened.reason);
  const written = writeHouse(opened.house);
  if (!written.ok) throw new Error("a casa não foi escrita");
  return written.text;
}

interface Snapshot {
  readonly snapshot: {
    readonly meta: {
      readonly node_fields: readonly string[];
      readonly node_types: readonly [readonly string[], ...unknown[]];
    };
  };
  readonly nodes: readonly number[];
}

const APP_TYPES = new Set([
  "object",
  "closure",
  "array",
  "string",
  "concatenated string",
  "sliced string",
  "number",
  "regexp",
]);

/** A memória viva depois da coleta de lixo, em KB, e quantos objetos e funções existem. */
async function memoryOf(cdp: CDPSession) {
  await cdp.send("HeapProfiler.collectGarbage");
  await cdp.send("HeapProfiler.collectGarbage");
  const { usedSize } = await cdp.send("Runtime.getHeapUsage");
  const chunks: string[] = [];
  const collect = ({ chunk }: { chunk: string }) => {
    chunks.push(chunk);
  };
  cdp.on("HeapProfiler.addHeapSnapshotChunk", collect);
  await cdp.send("HeapProfiler.takeHeapSnapshot", { reportProgress: false });
  cdp.off("HeapProfiler.addHeapSnapshotChunk", collect);
  const { snapshot, nodes } = JSON.parse(chunks.join("")) as Snapshot;
  const { node_fields: fields, node_types: types } = snapshot.meta;
  const typeAt = fields.indexOf("type");
  const sizeAt = fields.indexOf("self_size");
  const bytes = { app: 0, code: 0, other: 0 };
  const count = { objects: 0, closures: 0 };
  for (let at = 0; at < nodes.length; at += fields.length) {
    const type = types[0][nodes[at + typeAt] ?? 0] ?? "";
    const size = nodes[at + sizeAt] ?? 0;
    if (APP_TYPES.has(type)) bytes.app += size;
    else if (type === "code") bytes.code += size;
    else bytes.other += size;
    if (type === "object") count.objects += 1;
    if (type === "closure") count.closures += 1;
  }
  return {
    usedKb: Math.round(usedSize / 1024),
    appKb: Math.round(bytes.app / 1024),
    codeKb: Math.round(bytes.code / 1024),
    otherKb: Math.round(bytes.other / 1024),
    ...count,
  };
}

/** Abre a casa com 200 objetos e remove um: zera o histórico e deixa sempre o mesmo estado. */
async function openDense(page: Page) {
  await page.getByText("Arquivo", { exact: true }).click();
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page
      .getByRole("button", { name: "Abrir projeto salvo em arquivo" })
      .click(),
  ]);
  await chooser.setFiles({
    name: "casa-200.json",
    mimeType: "application/octet-stream",
    buffer: Buffer.from(denseText(), "utf8"),
  });
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Substituir" })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await region(page, "Elementos da casa")
    .getByRole("button", { name: "Sofá", exact: true })
    .first()
    .click();
  await panel(page)
    .getByRole("button", { name: /^Remover/ })
    .click();
  await expect(panel(page)).toHaveCount(0);
  await page.waitForTimeout(1500);
}

/** Cem inserções e remoções, com os cliques feitos dentro da página: o Playwright não deixa nada nela a cada passo. */
const cycles = (page: Page) =>
  page.evaluate(async () => {
    const until = async <T>(find: () => T | null | undefined | false) => {
      for (let frame = 0; frame < 600; frame += 1) {
        const found = find();
        if (found) return found;
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }
      throw new Error("a tela não respondeu");
    };
    const area = (name: string) =>
      [...document.querySelectorAll<HTMLElement>("section, aside")].find(
        (element) => {
          const title = element.getAttribute("aria-labelledby");
          return (
            element.getAttribute("aria-label") === name ||
            (title !== null &&
              document.getElementById(title)?.textContent.trim() === name)
          );
        },
      );
    const button = (root: ParentNode | undefined, text: RegExp) =>
      [...(root?.querySelectorAll("button") ?? [])].find((element) =>
        text.test(element.textContent.replace(/\s+/g, " ").trim()),
      );
    const click = async (find: () => HTMLElement | undefined) => {
      (await until(find)).click();
    };
    for (let cycle = 0; cycle < 100; cycle += 1) {
      await click(() => button(area("Elementos da casa"), /^Sala de estar$/));
      await click(() => button(document, /^Adicionar objeto$/));
      await click(() => button(area("Catálogo de objetos"), /^Inserir ?Mesa$/));
      await click(() => button(area("Elemento selecionado"), /^Remover/));
      await until(() => !area("Elemento selecionado"));
    }
  });

test("V-01: o que a memória guarda depois de inserir e remover", async ({
  page,
}) => {
  test.setTimeout(300_000);
  await page.goto("/visualizacao");
  await expect(region(page, "Casa em 3D").locator("canvas")).toBeVisible({
    timeout: 15_000,
  });
  await openDense(page);
  const cdp = await page.context().newCDPSession(page);
  const report = [{ moment: "início", ...(await memoryOf(cdp)) }];
  for (let round = 1; round <= ROUNDS; round += 1) {
    await cycles(page);
    await page.waitForTimeout(1500);
    report.push({
      moment: `${String(round * 100)} ciclos`,
      ...(await memoryOf(cdp)),
    });
  }
  await openDense(page);
  report.push({ moment: "casa reaberta", ...(await memoryOf(cdp)) });
  await cdp.send("HeapProfiler.disable");
  await cdp.detach();
  console.log(`V-01 memória ${JSON.stringify(report)}`);
});
