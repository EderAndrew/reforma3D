import { openHouse } from "@repo/editor/house";
import { writeHouse } from "@repo/editor/house-file";
import { furnishedHouse } from "@repo/furniture/fixtures";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import type { Page } from "@playwright/test";

import { expect, test } from "../e2e/fixtures";
import { instrumentWebGL, readProbe, waitForIdle } from "../e2e/webgl-probe";

/**
 * A medição da V-01 (SPEC-005, T072, SC-014, SC-015, SC-016, NFR-006, R-16, P-15): a Casa F com 200 objetos dentro da casa,
 * de vinte tipos, no Chrome do computador, com a placa de vídeo real. Não roda na CI nem na suíte comum: fica em `perf/`,
 * fora do `testDir` do `playwright.config.ts`, e só roda com
 * `pnpm --filter web exec playwright test -c playwright.perf.config.ts`, com o computador parado. Os números vão para o
 * console, e o registro é `specs/005-parametric-furniture-decoration/validation/performance.md`. É uma medição, e por isso
 * nada aqui "falha" por um número: cada meta é conferida no registro, com a máquina e a data.
 */
test.use({
  channel: "chrome",
  headless: false,
  launchOptions: { args: ["--ignore-gpu-blocklist"] },
  viewport: { width: 1280, height: 900 },
});

const region = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const canvas = (page: Page) => region(page, "Casa em 3D").locator("canvas");
const panel = (page: Page) => region(page, "Elemento selecionado");
const list = (page: Page) => region(page, "Elementos da casa");
const status = (page: Page) => page.locator("[data-save-status]");
const SAVED = "Salvo neste navegador";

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

async function heapMb(page: Page): Promise<number> {
  const session = await page.context().newCDPSession(page);
  await session.send("Performance.enable");
  await session.send("HeapProfiler.collectGarbage");
  const { metrics } = await session.send("Performance.getMetrics");
  await session.detach();
  const used =
    metrics.find(({ name }) => name === "JSHeapUsedSize")?.value ?? 0;
  return Math.round((used / 1024 / 1024) * 10) / 10;
}

/**
 * Do clique até o resultado na tela: o aviso ou o texto esperado aparece e a cena é desenhada de novo. Medido na própria
 * página, com `performance.now`, e não pelo tempo do Playwright.
 */
async function latencyOf(
  page: Page,
  act: () => Promise<void>,
  expected: string,
): Promise<number> {
  await page.evaluate((text) => {
    const w = window as unknown as {
      __latency: Promise<number>;
      __webglProbe: { draws: number };
    };
    w.__latency = new Promise<number>((resolve) => {
      let t0 = 0;
      const drawsBefore = w.__webglProbe.draws;
      // O gesto é um clique ou, num campo, a tecla Enter: vale o primeiro.
      const started = (event: Event) => {
        if (t0 > 0 || (event instanceof KeyboardEvent && event.key !== "Enter"))
          return;
        t0 = performance.now();
      };
      addEventListener("click", started, { capture: true });
      addEventListener("keydown", started, { capture: true });
      const check = () => {
        if (t0 === 0) {
          requestAnimationFrame(check);
          return;
        }
        const shown = document.body.innerText.includes(text);
        const drawn = w.__webglProbe.draws > drawsBefore;
        if (shown && drawn)
          requestAnimationFrame(() => {
            removeEventListener("click", started, { capture: true });
            removeEventListener("keydown", started, { capture: true });
            resolve(performance.now() - t0);
          });
        else requestAnimationFrame(check);
      };
      check();
    });
  }, expected);
  await act();
  return page.evaluate(
    () => (window as unknown as { __latency: Promise<number> }).__latency,
  );
}

const percentile = (values: number[], p: number) => {
  const sorted = values.toSorted((a, b) => a - b);
  return (
    sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] ?? 0
  );
};

test("V-01: 200 objetos na casa, medidos no Chrome com a placa de vídeo real", async ({
  page,
}) => {
  test.setTimeout(900_000);
  const report: Record<string, unknown> = {};
  await page.addInitScript(instrumentWebGL);
  await page.addInitScript(() => {
    const w = window as unknown as { __longTasks: number[] };
    w.__longTasks = [];
    new PerformanceObserver((entries) => {
      for (const entry of entries.getEntries())
        w.__longTasks.push(entry.duration);
    }).observe({ entryTypes: ["longtask"] });
  });
  await page.goto("/visualizacao");
  await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
  await waitForIdle(page);
  report.heapBeforeMb = await heapMb(page);
  const emptyBuffers = (await readProbe(page)).resources.inUse;

  // Abrir a casa com 200 objetos, pelo menu, como a pessoa faria.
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
  const dialog = page.getByRole("dialog");
  const opened = await latencyOf(
    page,
    () => dialog.getByRole("button", { name: "Substituir" }).click(),
    "Sofá 10",
  ).catch(() => -1);
  await waitForIdle(page);
  report.openToDrawnMs = Math.round(opened);
  await expect(status(page)).toHaveText(SAVED);
  report.heapWith200Mb = await heapMb(page);
  report.gpuWith200 = (await readProbe(page)).resources.inUse;
  report.gpuEmpty = emptyBuffers;

  // Chamadas de desenho por quadro: só a câmera muda (passe principal), com a seleção (mais o destaque) e depois de uma
  // alteração (mais as sombras, que só se refazem quando algo muda).
  /** As chamadas de desenho de cada quadro de um gesto: o maior valor é o quadro mais caro, e o menor, o comum. */
  const drawsOf = async (act: () => Promise<void>) => {
    await waitForIdle(page);
    await page.evaluate(() => {
      const w = window as unknown as {
        __perFrame: number[];
        __stopDraws: () => void;
        __webglProbe: { draws: number };
      };
      w.__perFrame = [];
      let last = w.__webglProbe.draws;
      let on = true;
      const tick = () => {
        const now = w.__webglProbe.draws;
        if (now !== last) w.__perFrame.push(now - last);
        last = now;
        if (on) requestAnimationFrame(tick);
      };
      w.__stopDraws = () => {
        on = false;
      };
      requestAnimationFrame(tick);
    });
    await act();
    await waitForIdle(page);
    return page.evaluate(() => {
      const w = window as unknown as {
        __perFrame: number[];
        __stopDraws: () => void;
      };
      w.__stopDraws();
      return {
        frames: w.__perFrame.length,
        min: Math.min(...w.__perFrame),
        max: Math.max(...w.__perFrame),
      };
    });
  };
  const zoom = page.getByRole("button", { name: "Aproximar" });
  report.drawsPerFrameCameraOnly = await drawsOf(async () => {
    await zoom.click();
  });
  await list(page)
    .getByRole("button", { name: "Sofá", exact: true })
    .first()
    .click();
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(
    "Sofá",
  );
  report.drawsPerFrameCameraWithSelection = await drawsOf(async () => {
    await zoom.click();
  });
  report.drawsPerFrameEditWithShadows = await drawsOf(async () => {
    await panel(page).getByRole("button", { name: "Para a frente" }).click();
  });

  // Tempo até o resultado, por operação, com 200 objetos.
  const times: Record<string, number> = {};
  times.select = await latencyOf(
    page,
    () =>
      list(page)
        .getByRole("button", { name: "Geladeira", exact: true })
        .first()
        .click(),
    "Geladeira, selecionado",
  );
  times.step = await latencyOf(
    page,
    () => panel(page).getByRole("button", { name: "Para a frente" }).click(),
    "movido 10 cm para a frente",
  );
  times.undo = await latencyOf(
    page,
    () => page.getByRole("button", { name: /^Desfazer/ }).click(),
    "Desfeito",
  ).catch(() => -1);
  times.remove = await latencyOf(
    page,
    () =>
      panel(page)
        .getByRole("button", { name: /^Remover/ })
        .click(),
    "removido",
  );
  await list(page)
    .getByRole("button", { name: "Sala de estar", exact: true })
    .first()
    .click();
  await page
    .getByRole("button", { name: "Adicionar objeto", exact: true })
    .click();
  times.insert = await latencyOf(
    page,
    () =>
      region(page, "Catálogo de objetos")
        .getByRole("button", { name: "Inserir Sofá", exact: true })
        .click(),
    "inserido",
  );
  report.operationsMs = Object.fromEntries(
    Object.entries(times).map(([key, value]) => [key, Math.round(value)]),
  );

  // Gravação: nenhuma tarefa longa (> 50 ms) durante uma gravação completa.
  await page.evaluate(() => {
    (window as unknown as { __longTasks: number[] }).__longTasks.length = 0;
  });
  await panel(page).getByRole("button", { name: "Para a frente" }).click();
  await expect(status(page)).toHaveText(SAVED);
  report.longTasksDuringSaveMs = await page.evaluate(() =>
    (window as unknown as { __longTasks: number[] }).__longTasks.map(
      Math.round,
    ),
  );

  // O quadro durante o arraste: os intervalos entre quadros, com o ponteiro andando a 60 passos por segundo.
  await page.getByRole("radio", { name: "Vista superior" }).click();
  await waitForIdle(page);
  const box = await canvas(page).boundingBox();
  if (!box) throw new Error("sem cena");
  let grab: { x: number; y: number } | null = null;
  scan: for (let y = box.y + 20; y < box.y + box.height - 20; y += 12)
    for (let x = box.x + 20; x < box.x + box.width - 20; x += 12) {
      await page.mouse.move(x, y);
      const cursor = await page.evaluate(
        () =>
          new Promise<string>((resolve) => {
            requestAnimationFrame(() =>
              requestAnimationFrame(() => {
                resolve(document.querySelector("canvas")?.style.cursor ?? "");
              }),
            );
          }),
      );
      if (cursor === "grab") {
        grab = { x, y };
        break scan;
      }
    }
  if (!grab) throw new Error("o objeto selecionado não foi achado");
  await page.evaluate(() => {
    const w = window as unknown as { __frames: number[]; __stop: () => void };
    w.__frames = [];
    let last = performance.now();
    let on = true;
    const tick = () => {
      const now = performance.now();
      w.__frames.push(now - last);
      last = now;
      if (on) requestAnimationFrame(tick);
    };
    w.__stop = () => {
      on = false;
    };
    requestAnimationFrame(tick);
  });
  await page.mouse.move(grab.x, grab.y);
  await page.mouse.down();
  for (let step = 1; step <= 90; step += 1) {
    await page.mouse.move(grab.x + step * 3, grab.y + Math.sin(step / 8) * 40);
    await page.waitForTimeout(16);
  }
  await page.mouse.up();
  const frames = await page.evaluate(() => {
    const w = window as unknown as { __frames: number[]; __stop: () => void };
    w.__stop();
    return w.__frames;
  });
  report.dragFrameMs = {
    frames: frames.length,
    p50: Math.round(percentile(frames, 0.5) * 10) / 10,
    p95: Math.round(percentile(frames, 0.95) * 10) / 10,
    max: Math.round(Math.max(...frames) * 10) / 10,
  };

  // Cem inserções e remoções: os recursos gráficos e a memória voltam ao início, com o histórico à parte.
  // O limite de 200 já foi atingido: abre uma vaga para os ciclos.
  await panel(page)
    .getByRole("button", { name: /^Remover/ })
    .click();
  await waitForIdle(page);
  const beforeCycles = {
    gpu: (await readProbe(page)).resources.inUse,
    heap: await heapMb(page),
  };
  await expect(status(page)).toHaveText(SAVED);
  const reopen = async () => {
    await page.getByText("Arquivo", { exact: true }).click();
    const [again] = await Promise.all([
      page.waitForEvent("filechooser"),
      page
        .getByRole("button", { name: "Abrir projeto salvo em arquivo" })
        .click(),
    ]);
    await again.setFiles({
      name: "casa-200.json",
      mimeType: "application/octet-stream",
      buffer: Buffer.from(denseText(), "utf8"),
    });
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Substituir" })
      .click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await waitForIdle(page);
  };
  const cycles = async () => {
    for (let cycle = 1; cycle <= 100; cycle += 1) {
      await list(page)
        .getByRole("button", { name: "Sala de estar", exact: true })
        .first()
        .click();
      await page
        .getByRole("button", { name: "Adicionar objeto", exact: true })
        .click();
      await region(page, "Catálogo de objetos")
        .getByRole("button", { name: "Inserir Mesa", exact: true })
        .click();
      await panel(page)
        .getByRole("button", { name: /^Remover/ })
        .click();
      await expect(panel(page)).toHaveCount(0);
    }
    await waitForIdle(page);
  };
  // Três voltas de 100 inserções e remoções, e a casa aberta de novo entre elas: cada abertura reinicia o histórico, e
  // a memória depois de cada uma mostra o que fica retido além dele.
  const rounds: {
    gpu: unknown;
    heapAfterCyclesMb: number;
    heapAfterReopenMb: number;
  }[] = [];
  for (let round = 0; round < 3; round += 1) {
    await cycles();
    const gpu = (await readProbe(page)).resources.inUse;
    const heapAfterCyclesMb = await heapMb(page);
    await reopen();
    rounds.push({
      gpu,
      heapAfterCyclesMb,
      heapAfterReopenMb: await heapMb(page),
    });
    // A casa aberta de novo tem 200 objetos: abre uma vaga para a próxima volta.
    await list(page)
      .getByRole("button", { name: "Sofá", exact: true })
      .first()
      .click();
    await panel(page)
      .getByRole("button", { name: /^Remover/ })
      .click();
    await expect(panel(page)).toHaveCount(0);
  }
  report.cycles = { beforeCycles, rounds };

  console.log(`V-01 ${JSON.stringify(report, null, 2)}`);
});

test("V-01: aplicar medida, girar, pintar, duplicar e refazer com 200 objetos (SC-014)", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
  await waitForIdle(page);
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
  const select = async (name: string) => {
    await list(page).getByRole("button", { name, exact: true }).first().click();
    await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(
      name,
    );
    await waitForIdle(page);
  };
  await select("Sofá");

  const times: Record<string, number> = {};
  const width = panel(page).getByRole("textbox", { name: "Largura" });
  await width.fill("2,20");
  times.size = await latencyOf(
    page,
    () => width.press("Enter"),
    "Sofá, largura: 2,20",
  );
  await waitForIdle(page);
  times.rotate = await latencyOf(
    page,
    () =>
      panel(page)
        .getByRole("button", { name: "Girar 90° para a esquerda" })
        .click(),
    "Sofá girado para",
  );
  await waitForIdle(page);
  times.paint = await latencyOf(
    page,
    () =>
      panel(page)
        .getByRole("button", { name: /^Azul petróleo,/ })
        .click(),
    "Sofá, cor:",
  );
  await waitForIdle(page);
  await page.getByRole("button", { name: /^Desfazer/ }).click();
  await waitForIdle(page);
  times.redo = await latencyOf(
    page,
    () => page.getByRole("button", { name: /^Refazer/ }).click(),
    "Refeito",
  );
  // A casa está no limite: abre uma vaga, e a cópia volta a 200 objetos.
  await select("Geladeira");
  await panel(page)
    .getByRole("button", { name: /^Remover/ })
    .click();
  await select("Sofá");
  times.duplicate = await latencyOf(
    page,
    () =>
      panel(page)
        .getByRole("button", { name: /^Duplicar/ })
        .click(),
    "Cópia criada",
  );
  console.log(
    `SC-014 ${JSON.stringify(
      Object.fromEntries(
        Object.entries(times).map(([key, value]) => [key, Math.round(value)]),
      ),
    )}`,
  );
});
