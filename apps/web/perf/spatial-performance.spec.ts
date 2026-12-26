import { openHouse } from "@repo/editor/house";
import { writeHouse } from "@repo/editor/house-file";
import { CATALOG } from "@repo/furniture/catalog";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { objectAt } from "@repo/spatial-validation/fixtures";
import type { Page } from "@playwright/test";

import { expect, test } from "../e2e/fixtures";
import { instrumentWebGL, waitForIdle } from "../e2e/webgl-probe";

/**
 * A operação completa com 200 móveis e a análise ligada (SPEC-006, T048, SC-013, G-11): do clique ou Enter que confirma
 * até o quadro em que a cena foi redesenhada e o resumo já é o do estado novo, 20 vezes por operação. A casa comum é a
 * do K1; a hostil, a do K2. `PLAYWRIGHT_CPU_RATE=4` limita o processador (G-06). É uma medição: os números vão para o console, e o
 * registro é `specs/006-spatial-validation/validation/performance.md`.
 */
test.use({
  channel: "chrome",
  headless: false,
  launchOptions: { args: ["--ignore-gpu-blocklist"] },
  viewport: { width: 1280, height: 900 },
});

const SAMPLES = Number(process.env.PLAYWRIGHT_SAMPLES ?? "20");
const RATE = Number(process.env.PLAYWRIGHT_CPU_RATE ?? "1");
// Com `PLAYWRIGHT_DISTANCES=1`, mede com a distância pedida em frente às portas e "Espaço em volta" aberto (T098).
const DISTANCES = process.env.PLAYWRIGHT_DISTANCES === "1";

const region = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const panel = (page: Page) => region(page, "Elemento selecionado");
const list = (page: Page) => region(page, "Elementos da casa");
const check = (page: Page) => region(page, "Conferência do espaço");

/** 200 móveis; o primeiro, um sofá, se chama "Alvo". */
function text(place: (index: number) => Parameters<typeof objectAt>[0]) {
  const objects = Array.from({ length: 200 }, (_, index) => ({
    ...objectAt(place(index)),
    ...(index === 0 && { name: "Alvo" }),
  }));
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

const common = () =>
  text((i) => {
    const type = CATALOG[i % CATALOG.length];
    if (!type) throw new Error("Catálogo vazio.");
    return {
      id: `objeto-${String(i)}`,
      type: type.id,
      at: [250 + (i % 20) * 500, 305 + Math.floor(i / 20) * 610],
      rotation: (i * 37) % 360,
      elevation: type.defaultElevationMm,
    };
  });

const hostile = () =>
  text((i) => ({
    id: `objeto-${String(i)}`,
    type: "sofa",
    at: [5950, 2000],
  }));

interface LongTask {
  readonly at: number;
  readonly ms: number;
}

/** As tarefas longas (mais de 50 ms) desde a última leitura: quantas e a maior (T100, NFR-005). */
async function longTasks(page: Page) {
  // O navegador entrega as entradas depois da tarefa.
  await page.waitForTimeout(100);
  const tasks = await page.evaluate(() => {
    const w = window as unknown as { __longTasks: LongTask[] };
    return w.__longTasks.splice(0).map(({ ms }) => ms);
  });
  return { count: tasks.length, maxMs: Math.round(Math.max(0, ...tasks)) };
}

async function open(page: Page, house: string) {
  await page.addInitScript(instrumentWebGL);
  await page.addInitScript(() => {
    const w = window as unknown as { __longTasks: LongTask[] };
    w.__longTasks = [];
    new PerformanceObserver((entries) => {
      for (const entry of entries.getEntries())
        w.__longTasks.push({ at: entry.startTime, ms: entry.duration });
    }).observe({ entryTypes: ["longtask"] });
  });
  await page.goto("/visualizacao");
  await expect(region(page, "Casa em 3D").locator("canvas")).toBeVisible({
    timeout: 15_000,
  });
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
    buffer: Buffer.from(house, "utf8"),
  });
  const replace = page
    .getByRole("dialog")
    .getByRole("button", { name: "Substituir" });
  await longTasks(page);
  await replace.click();
  await expect(check(page)).toHaveAttribute("data-conflicts", /\d+/, {
    timeout: 60_000,
  });
  await waitForIdle(page);
  console.log(
    `abrir 200: tarefas longas ${JSON.stringify(await longTasks(page))}`,
  );
  if (DISTANCES) {
    const field = check(page).getByRole("textbox", {
      name: /^Espaço livre que você quer/,
    });
    await field.fill("0,60");
    await field.press("Enter");
    await waitForIdle(page);
  }
  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setCPUThrottlingRate", { rate: RATE });
}

/** Do gesto até o quadro com a cena redesenhada e, quando a operação muda o espaço, a análise nova já no resumo. */
async function latencyOf(
  page: Page,
  act: () => Promise<void>,
  analyzes: boolean,
): Promise<number> {
  await waitForIdle(page);
  await page.evaluate((needsRun) => {
    const w = window as unknown as {
      __latency: Promise<number>;
      __webglProbe: { draws: number };
    };
    const summary = () => document.querySelector("[data-spatial-status]");
    const runs = () => Number(summary()?.getAttribute("data-runs"));
    const drawsBefore = w.__webglProbe.draws;
    const runsBefore = runs();
    w.__latency = new Promise<number>((resolve) => {
      let t0 = 0;
      const started = (event: Event) => {
        if (t0 > 0 || (event instanceof KeyboardEvent && event.key !== "Enter"))
          return;
        t0 = performance.now();
      };
      addEventListener("click", started, { capture: true });
      addEventListener("keydown", started, { capture: true });
      const poll = () => {
        const isCurrent =
          summary()?.getAttribute("data-spatial-status") !== "running" &&
          (!needsRun || runs() > runsBefore);
        if (t0 > 0 && isCurrent && w.__webglProbe.draws > drawsBefore)
          requestAnimationFrame(() => {
            removeEventListener("click", started, { capture: true });
            removeEventListener("keydown", started, { capture: true });
            resolve(performance.now() - t0);
          });
        else requestAnimationFrame(poll);
      };
      poll();
    });
  }, analyzes);
  await act();
  return page.evaluate(
    () => (window as unknown as { __latency: Promise<number> }).__latency,
  );
}

const times: Record<string, number[]> = {};
const add = async (name: string, value: Promise<number>) => {
  (times[name] ??= []).push(await value);
};
const printLongTasks = async (page: Page, scenario: string) => {
  console.log(
    `${scenario} CPU ${String(RATE)}x tarefas longas nas operações ${JSON.stringify(await longTasks(page))}`,
  );
};
const print = (scenario: string) => {
  const summary = Object.fromEntries(
    Object.entries(times).map(([name, values]) => {
      const sorted = values.toSorted((a, b) => a - b);
      return [
        name,
        {
          samples: sorted.length,
          median: Math.round(sorted[Math.floor(sorted.length / 2)] ?? 0),
          max: Math.round(sorted.at(-1) ?? 0),
        },
      ];
    }),
  );
  console.log(
    `${scenario} CPU ${String(RATE)}x distâncias ${String(DISTANCES)} ${JSON.stringify(summary)}`,
  );
  for (const name of Object.keys(times)) Reflect.deleteProperty(times, name);
};

const button = (page: Page, name: string | RegExp) =>
  panel(page).getByRole("button", { name });
const history = (page: Page, name: RegExp) =>
  page.getByRole("button", { name });

async function selectTarget(page: Page) {
  await list(page)
    .getByRole("button", { name: "Alvo, Sofá", exact: true })
    .first()
    .click();
}

/** Abre "Espaço em volta" do móvel escolhido, fora do tempo medido. */
async function openSpace(page: Page) {
  if (!DISTANCES) return;
  await panel(page).getByText("Espaço em volta", { exact: true }).click();
  await expect(panel(page).locator("details[open]")).toContainText(" m");
}

/** Escolhe outra coisa, para a próxima escolha do alvo mudar a seleção. */
async function selectRoom(page: Page) {
  await list(page)
    .getByRole("button", { name: "Sala de estar", exact: true })
    .first()
    .click();
}

test("casa comum (K1): cada operação, 20 vezes", async ({ page }) => {
  test.setTimeout(900_000);
  await open(page, common());
  // A casa está no limite de 200: uma vaga para duplicar e inserir.
  await list(page)
    .getByRole("button", { name: "Geladeira", exact: true })
    .first()
    .click();
  await button(page, /^Remover/).click();

  for (let i = 0; i < SAMPLES; i += 1) {
    const even = i % 2 === 0;
    await selectRoom(page);
    await add(
      "selecionar",
      latencyOf(page, () => selectTarget(page), false),
    );
    await openSpace(page);
    await add(
      "mover",
      latencyOf(
        page,
        () => button(page, even ? "Para a frente" : "Para trás").click(),
        true,
      ),
    );
    await add(
      "desfazer",
      latencyOf(page, () => history(page, /^Desfazer/).click(), true),
    );
    await add(
      "refazer",
      latencyOf(page, () => history(page, /^Refazer/).click(), true),
    );
    await add(
      "girar",
      latencyOf(
        page,
        () => button(page, "Girar 90° para a esquerda").click(),
        true,
      ),
    );
    const width = panel(page).getByRole("textbox", { name: "Largura" });
    await width.fill(even ? "2,20" : "2,00");
    await add(
      "medida",
      latencyOf(page, () => width.press("Enter"), true),
    );
    await add(
      "pintar",
      latencyOf(
        page,
        () => button(page, even ? /^Azul petróleo,/ : /^Terracota,/).click(),
        false,
      ),
    );
    await add(
      "duplicar",
      latencyOf(page, () => button(page, /^Duplicar/).click(), true),
    );
    await add(
      "remover",
      latencyOf(page, () => button(page, /^Remover/).click(), true),
    );
    await selectRoom(page);
    await page
      .getByRole("button", { name: "Adicionar objeto", exact: true })
      .click();
    await add(
      "inserir",
      latencyOf(
        page,
        () =>
          region(page, "Catálogo de objetos")
            .getByRole("button", { name: "Inserir Sofá", exact: true })
            .click(),
        true,
      ),
    );
    await button(page, /^Remover/).click();
  }
  print("K1");
  await printLongTasks(page, "K1");
});

test("casa hostil (K2): escolher e mover, 20 vezes", async ({ page }) => {
  test.setTimeout(900_000);
  await open(page, hostile());
  for (let i = 0; i < SAMPLES; i += 1) {
    await selectRoom(page);
    await add(
      "selecionar",
      latencyOf(page, () => selectTarget(page), false),
    );
    await openSpace(page);
    await add(
      "mover",
      latencyOf(
        page,
        () => button(page, i % 2 === 0 ? "Para a frente" : "Para trás").click(),
        true,
      ),
    );
  }
  print("K2");
  await printLongTasks(page, "K2");
});

/** O arraste com o traço de um resultado aberto na cena, contra o mesmo arraste sem ele (R-15, T082). */
test("arraste com e sem o traço: tempo de quadro e chamadas de desenho (K1)", async ({
  page,
}) => {
  test.setTimeout(300_000);
  await open(page, common());
  await selectTarget(page);
  await page.getByRole("radio", { name: "Vista superior" }).click();
  await waitForIdle(page);
  const canvas = region(page, "Casa em 3D").locator("canvas");
  const box = await canvas.boundingBox();
  if (!box) throw new Error("sem cena");
  let from: { x: number; y: number } | null = null;
  for (let y = box.y + 20; !from && y < box.y + box.height - 20; y += 12)
    for (let x = box.x + 20; !from && x < box.x + box.width - 20; x += 12) {
      await page.mouse.move(x, y);
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(resolve)),
      );
      if ((await canvas.evaluate((el) => el.style.cursor)) === "grab")
        from = { x, y };
    }
  if (!from) throw new Error("o alvo não foi achado");

  // Um resultado sem o alvo, para o traço dele continuar durante o arraste (FR-122).
  const finding = region(page, "Resultados da conferência")
    .locator("button[aria-expanded]")
    .filter({ hasNotText: "Alvo" })
    .first();

  const drag = async () => {
    await waitForIdle(page);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.evaluate(() => {
      const w = window as unknown as {
        __webglProbe: { draws: number };
        __frames: { ms: number; draws: number }[];
        __stop: boolean;
      };
      w.__frames = [];
      w.__stop = false;
      let last = performance.now();
      let draws = w.__webglProbe.draws;
      const tick = () => {
        const now = performance.now();
        const made = w.__webglProbe.draws - draws;
        // Só quadros em que a cena foi desenhada.
        if (made > 0) w.__frames.push({ ms: now - last, draws: made });
        last = now;
        draws = w.__webglProbe.draws;
        if (!w.__stop) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    for (let i = 0; i < 240; i += 1)
      await page.mouse.move(from.x + (i % 2 ? 40 : -40), from.y + (i % 10) * 4);
    const frames = await page.evaluate(() => {
      const w = window as unknown as {
        __frames: { ms: number; draws: number }[];
        __stop: boolean;
      };
      w.__stop = true;
      return w.__frames;
    });
    // Cancelado: a casa volta como estava, e a próxima medida parte do mesmo lugar.
    await page.keyboard.press("Escape");
    await page.mouse.up();
    const at = (values: number[], part: number) =>
      values.toSorted((a, b) => a - b)[Math.floor(values.length * part)] ?? 0;
    const ms = frames.map((frame) => frame.ms);
    return {
      frames: frames.length,
      medianMs: Math.round(at(ms, 0.5)),
      p95Ms: Math.round(at(ms, 0.95)),
      draws: at(
        frames.map((frame) => frame.draws),
        0.5,
      ),
    };
  };

  await drag(); // Aquecimento, descartado: o primeiro arraste compila os materiais.
  const without = await drag();
  await finding.click();
  await expect(finding).toHaveAttribute("aria-expanded", "true");
  await longTasks(page);
  const withLine = await drag();
  await printLongTasks(page, "arraste");
  console.log(
    `arraste CPU ${String(RATE)}x ${JSON.stringify({ sem: without, com: withLine })}`,
  );
});
