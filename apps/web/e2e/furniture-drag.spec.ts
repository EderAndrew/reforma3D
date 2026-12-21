import type { Locator, Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { instrumentWebGL, waitForIdle } from "./webgl-probe";

/**
 * Arrastar o objeto selecionado em `/visualizacao` (SPEC-005, US-004, R-10, FR-081, FR-082, FR-084, SC-003, EC-20 a EC-28),
 * na Casa F. Nada da aplicação é exposto para os testes: o objeto é achado pelo cursor "mão aberta" sobre ele, a posição
 * é lida do registro gravado no navegador, e a câmera é conferida pelo lugar dos rótulos dos ambientes na tela.
 */
const region = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const scene = (page: Page) => region(page, "Casa em 3D");
const canvas = (page: Page) => scene(page).locator("canvas");
const panel = (page: Page) => region(page, "Elemento selecionado");
const list = (page: Page) => region(page, "Elementos da casa");
const status = (page: Page) => page.locator("[data-save-status]");
const undo = (page: Page) => page.getByRole("button", { name: /^Desfazer/ });
const announced = (page: Page, text: string | RegExp) =>
  page.getByRole("status").filter({ hasText: text });
const fact = (page: Page, label: string) =>
  panel(page).locator(`dt:text-is("${label}") + dd`);
const mode = (page: Page, name: string) =>
  region(page, "Controles de visualização").getByRole("radio", { name });
const label = (page: Page, name: string): Locator =>
  scene(page).getByText(name, { exact: true });
const SAVED = "Salvo neste navegador";

interface Point {
  readonly x: number;
  readonly y: number;
}

interface StoredObject {
  readonly name: string;
  readonly position: { readonly xMm: number; readonly yMm: number };
}

/** Os objetos como estão gravados no navegador, depois de a gravação terminar. */
async function saved(page: Page): Promise<readonly StoredObject[]> {
  await expect(status(page)).toHaveText(SAVED);
  const text = await page.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        const request = indexedDB.open("reforma3d", 1);
        request.onerror = () => {
          reject(new Error("open"));
        };
        request.onsuccess = () => {
          const database = request.result;
          const get = database
            .transaction("houses", "readonly")
            .objectStore("houses")
            .get("current");
          get.onsuccess = () => {
            database.close();
            resolve((get.result as { text: string }).text);
          };
        };
      }),
  );
  return (JSON.parse(text) as { objects: StoredObject[] }).objects;
}

async function positionOf(page: Page, name = "Sofá") {
  const found = (await saved(page)).find((object) => object.name === name);
  if (!found) throw new Error(`sem ${name}`);
  return found.position;
}

/** Onde cada rótulo de ambiente está na tela: só muda se a câmera mudar. */
async function labelsOf(page: Page): Promise<string> {
  const boxes = await Promise.all(
    ["Sala de estar", "Cozinha", "Quarto"].map((name) =>
      label(page, name).boundingBox(),
    ),
  );
  return JSON.stringify(
    boxes.map((box) => box && [Math.round(box.x), Math.round(box.y)]),
  );
}

/** Dois quadros do navegador: o cursor sob o ponteiro é decidido no quadro seguinte ao movimento. */
const nextFrames = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            resolve();
          }),
        );
      }),
  );

async function cursorAt(page: Page, { x, y }: Point) {
  await page.mouse.move(x, y);
  await nextFrames(page);
  return canvas(page).evaluate((element) => element.style.cursor);
}

/** Acha o objeto selecionado: o cursor vira a mão aberta sobre ele. Procura em torno do rótulo do ambiente. */
async function findObject(page: Page, room = "Sala de estar"): Promise<Point> {
  const near = await label(page, room).boundingBox();
  const box = await canvas(page).boundingBox();
  if (!near || !box) throw new Error("sem cena");
  const around: Point[] = [];
  for (let dy = -140; dy <= 140; dy += 14)
    for (let dx = -200; dx <= 200; dx += 14)
      around.push({
        x: near.x + near.width / 2 + dx,
        y: near.y + near.height / 2 + dy,
      });
  around.sort(
    (a, b) =>
      Math.hypot(a.x - near.x, a.y - near.y) -
      Math.hypot(b.x - near.x, b.y - near.y),
  );
  const inside = around.filter(
    ({ x, y }) =>
      x > box.x + 4 &&
      y > box.y + 4 &&
      x < box.x + box.width - 4 &&
      y < box.y + box.height - 4,
  );
  const found: Point[] = [];
  for (const point of inside) {
    if ((await cursorAt(page, point)) === "grab") found.push(point);
    if (found.length >= 3) break;
  }
  if (found.length === 0) throw new Error("o objeto não foi achado na cena");
  return {
    x: found.reduce((sum, { x }) => sum + x, 0) / found.length,
    y: found.reduce((sum, { y }) => sum + y, 0) / found.length,
  };
}

async function insert(page: Page, type: string, room = "Sala de estar") {
  await list(page)
    .getByRole("button", { name: room, exact: true })
    .first()
    .click();
  const add = page.getByRole("button", {
    name: "Adicionar objeto",
    exact: true,
  });
  await add.focus();
  await page.keyboard.press("Enter");
  await region(page, "Catálogo de objetos")
    .getByRole("button", { name: `Inserir ${type}`, exact: true })
    .click();
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(type);
  await waitForIdle(page);
}

async function drag(page: Page, from: Point, to: Point, steps = 8) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps });
}

const distance = (
  a: { xMm: number; yMm: number },
  b: { xMm: number; yMm: number },
) => Math.round(Math.hypot(a.xMm - b.xMm, a.yMm - b.yMm));

test.beforeEach(async ({ page }) => {
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
  await waitForIdle(page);
});

test("arrastar o selecionado na vista superior move o objeto, em um passo, sem gravar durante o arraste (US-004 cenários 1 e 6, FR-081, FR-082)", async ({
  page,
}) => {
  await insert(page, "Sofá");
  await mode(page, "Vista superior").click();
  await waitForIdle(page);
  const start = await positionOf(page);
  const labels = await labelsOf(page);
  const from = await findObject(page);

  await drag(page, from, { x: from.x + 70, y: from.y });
  await expect(canvas(page)).toHaveCSS("cursor", "grabbing");
  // Durante o arraste, nada é gravado nem entra no histórico, e o painel não muda.
  await expect(undo(page)).toHaveAttribute("title", /Desfazer: inserir/);
  expect(distance(await positionOf(page), start)).toBe(0);
  await expect(announced(page, "Sofá movido")).toHaveCount(0);

  await page.mouse.up();
  await expect(announced(page, "Sofá movido")).toHaveCount(1);
  await expect(undo(page)).toHaveAttribute("title", "Desfazer: mover Sofá");
  const dropped = await positionOf(page);
  expect(dropped.xMm).toBeGreaterThan(start.xMm + 100);
  expect(Math.abs(dropped.yMm - start.yMm)).toBeLessThan(80);
  // A câmera não se moveu, e a seleção continua no objeto (FR-084).
  expect(await labelsOf(page)).toBe(labels);
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(
    "Sofá",
  );
  await expect(canvas(page)).toHaveCSS("cursor", /grab|pointer|auto|^$/);

  // O arraste inteiro é um passo: um desfazer devolve a posição.
  await undo(page).click();
  expect(distance(await positionOf(page), start)).toBe(0);
});

test("na visão 3D o arraste também move o objeto pelo chão, sem mudar a elevação (FR-081, FR-083)", async ({
  page,
}) => {
  await insert(page, "Televisão");
  const start = await positionOf(page, "Televisão");
  const labels = await labelsOf(page);
  const from = await findObject(page);
  await drag(page, from, { x: from.x - 60, y: from.y + 30 });
  await page.mouse.up();
  await expect(announced(page, "Televisão movido")).toHaveCount(1);
  expect(distance(await positionOf(page, "Televisão"), start)).toBeGreaterThan(
    100,
  );
  expect(await labelsOf(page)).toBe(labels);
  await expect(
    panel(page).getByRole("textbox", { name: /^Altura do chão,/ }),
  ).toHaveValue("0,55");
});

test("Esc, perda de foco e pointercancel cancelam o arraste e o objeto volta, sem passo no histórico (US-004 cenários 2 e 5, FR-082, EC-26)", async ({
  page,
}) => {
  await insert(page, "Sofá");
  await mode(page, "Vista superior").click();
  await waitForIdle(page);
  const start = await positionOf(page);
  const from = await findObject(page);

  // Esc: cancela o arraste, e a seleção continua (a prioridade é do arraste).
  await drag(page, from, { x: from.x + 60, y: from.y });
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(
    "Sofá",
  );
  await expect(announced(page, "Sofá movido")).toHaveCount(0);
  expect(distance(await positionOf(page), start)).toBe(0);

  // Perda de foco da janela.
  await drag(page, from, { x: from.x + 60, y: from.y });
  await page.evaluate(() => {
    window.dispatchEvent(new Event("blur"));
  });
  await page.mouse.up();
  expect(distance(await positionOf(page), start)).toBe(0);

  // O navegador cancela o gesto.
  // Com a identidade do ponteiro que arrasta, como num cancelamento de verdade: ela muda com o navegador, e o controle
  // da câmera recusa uma que não existe. Na janela, porque a camada de arraste para o `pointerdown` antes do canvas.
  await canvas(page).evaluate((element) => {
    window.addEventListener(
      "pointerdown",
      (event) => {
        element.dataset.pointer = String(event.pointerId);
      },
      { capture: true, once: true },
    );
  });
  await drag(page, from, { x: from.x + 60, y: from.y });
  await canvas(page).evaluate((element) => {
    element.dispatchEvent(
      new PointerEvent("pointercancel", {
        pointerId: Number(element.dataset.pointer),
        bubbles: true,
      }),
    );
  });
  await page.mouse.up();
  expect(distance(await positionOf(page), start)).toBe(0);

  // O ponteiro sai da cena durante o arraste.
  const box = await canvas(page).boundingBox();
  if (!box) throw new Error("sem cena");
  await drag(page, from, { x: box.x + box.width + 40, y: from.y });
  await page.mouse.up();
  expect(distance(await positionOf(page), start)).toBe(0);
  await expect(undo(page)).toHaveAttribute("title", /Desfazer: inserir/);
  // O objeto continua arrastável depois de cancelar.
  await drag(page, from, { x: from.x + 50, y: from.y });
  await page.mouse.up();
  await expect(announced(page, "Sofá movido")).toHaveCount(1);
});

test("perder o contexto gráfico durante o arraste cancela, e o objeto fica onde estava (EC-26, FR-082)", async ({
  page,
}) => {
  await insert(page, "Sofá");
  await mode(page, "Vista superior").click();
  await waitForIdle(page);
  const start = await positionOf(page);
  const from = await findObject(page);
  await drag(page, from, { x: from.x + 60, y: from.y });
  await canvas(page).evaluate((element) => {
    const context = (element as HTMLCanvasElement).getContext("webgl2");
    context?.getExtension("WEBGL_lose_context")?.loseContext();
  });
  await page.mouse.up();
  await expect(announced(page, "Sofá movido")).toHaveCount(0);
  expect(distance(await positionOf(page), start)).toBe(0);
  await expect(undo(page)).toHaveAttribute("title", /Desfazer: inserir/);
});

test("soltar no mesmo lugar não faz nada, e soltar fora dos ambientes é permitido (EC-23, EC-20, FR-085)", async ({
  page,
}) => {
  await insert(page, "Sofá");
  await mode(page, "Vista superior").click();
  await waitForIdle(page);
  const start = await positionOf(page);
  const from = await findObject(page);

  await drag(page, from, { x: from.x + 80, y: from.y + 20 });
  await page.mouse.move(from.x, from.y, { steps: 6 });
  await page.mouse.up();
  await expect(announced(page, "Sofá movido")).toHaveCount(0);
  expect(distance(await positionOf(page), start)).toBe(0);
  await expect(undo(page)).toHaveAttribute("title", /Desfazer: inserir/);

  // Para a margem da cena, fora de todos os ambientes: nada é recusado nem corrigido.
  const box = await canvas(page).boundingBox();
  if (!box) throw new Error("sem cena");
  await drag(page, from, { x: box.x + 12, y: box.y + 12 }, 14);
  await page.mouse.up();
  await expect(announced(page, "Sofá movido")).toHaveCount(1);
  await expect(fact(page, "Ambiente:")).toHaveText("Fora dos ambientes");
  await expect(
    list(page).getByRole("heading", { name: "Fora dos ambientes" }),
  ).toBeVisible();
});

test("arrastar a câmera não move o objeto, e arrastar o objeto não move a câmera (SC-003, EC-25, FR-084)", async ({
  page,
}) => {
  await insert(page, "Sofá");
  await mode(page, "Vista superior").click();
  await waitForIdle(page);
  const start = await positionOf(page);
  const labels = await labelsOf(page);
  await findObject(page);
  const box = await canvas(page).boundingBox();
  if (!box) throw new Error("sem cena");

  // Começar fora do objeto é câmera.
  const empty = { x: box.x + 30, y: box.y + box.height - 30 };
  await drag(page, empty, { x: empty.x + 50, y: empty.y - 20 });
  await page.mouse.up();
  await waitForIdle(page);
  expect(distance(await positionOf(page), start)).toBe(0);
  const moved = await labelsOf(page);
  expect(moved).not.toBe(labels);

  // A roda é câmera, também sobre o objeto.
  const over = await findObject(page);
  await page.mouse.move(over.x, over.y);
  await page.mouse.wheel(0, -300);
  await waitForIdle(page);
  expect(distance(await positionOf(page), start)).toBe(0);
  expect(await labelsOf(page)).not.toBe(moved);

  // Arrastar o objeto não mexe na câmera.
  await page.getByRole("button", { name: "Restaurar câmera" }).click();
  await waitForIdle(page);
  const restored = await labelsOf(page);
  const grab = await findObject(page);
  await drag(page, grab, { x: grab.x + 40, y: grab.y + 10 });
  await page.mouse.up();
  await expect(announced(page, "Sofá movido")).toHaveCount(1);
  expect(await labelsOf(page)).toBe(restored);
});

test("um objeto não selecionado não é arrastado: o gesto é câmera ou seleção (EC-25, P-06)", async ({
  page,
}) => {
  await insert(page, "Sofá");
  await mode(page, "Vista superior").click();
  await waitForIdle(page);
  const start = await positionOf(page);
  const from = await findObject(page);
  // Limpa a seleção, e arrasta sobre o lugar onde o objeto está.
  await page.getByRole("button", { name: "Limpar seleção" }).click();
  await drag(page, from, { x: from.x + 60, y: from.y });
  await page.mouse.up();
  expect(distance(await positionOf(page), start)).toBe(0);
  await expect(announced(page, "Sofá movido")).toHaveCount(0);
});

test("na visão interna não há arraste: o movimento é pelo painel (FR-081, EC-28)", async ({
  page,
}) => {
  await insert(page, "Sofá");
  await mode(page, "Visão interna").click();
  await waitForIdle(page);
  const start = await positionOf(page);
  const box = await canvas(page).boundingBox();
  if (!box) throw new Error("sem cena");
  const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await drag(page, middle, { x: middle.x + 90, y: middle.y + 20 });
  await page.mouse.up();
  expect(distance(await positionOf(page), start)).toBe(0);
  await expect(announced(page, "Sofá movido")).toHaveCount(0);
});

test.describe("toque", () => {
  test.use({ hasTouch: true });
  // Vários dedos só pelo protocolo do Chromium. No Firefox e no Safari, o toque fica para um aparelho de verdade
  // (validation/browsers.md).
  test.skip(
    ({ browserName }) => browserName !== "chromium",
    "toque com vários dedos só pelo protocolo do Chromium",
  );

  /** Um gesto de toque pelo protocolo do navegador: o Playwright não tem vários dedos. */
  async function touch(
    page: Page,
    fingers: readonly { from: Point; to: Point }[],
  ) {
    const session = await page.context().newCDPSession(page);
    const points = (at: "from" | "to") =>
      fingers.map((finger, id) => ({ ...finger[at], id }));
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: points("from"),
    });
    for (let step = 1; step <= 6; step += 1) {
      await session.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: fingers.map((finger, id) => ({
          x: finger.from.x + ((finger.to.x - finger.from.x) * step) / 6,
          y: finger.from.y + ((finger.to.y - finger.from.y) * step) / 6,
          id,
        })),
      });
    }
    await session.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await session.detach();
  }

  test("um dedo no objeto selecionado o move, e dois dedos são câmera (EC-24, SC-003)", async ({
    page,
  }) => {
    await insert(page, "Sofá");
    await mode(page, "Vista superior").click();
    await waitForIdle(page);
    const start = await positionOf(page);
    const labels = await labelsOf(page);
    const from = await findObject(page);

    // Dois dedos: câmera, e o objeto fica.
    await touch(page, [
      { from, to: { x: from.x + 20, y: from.y } },
      {
        from: { x: from.x + 60, y: from.y },
        to: { x: from.x + 120, y: from.y },
      },
    ]);
    await waitForIdle(page);
    expect(distance(await positionOf(page), start)).toBe(0);
    await expect(announced(page, "Sofá movido")).toHaveCount(0);
    expect(await labelsOf(page)).not.toBe(labels);

    // Um dedo: o objeto anda.
    await page.getByRole("button", { name: "Restaurar câmera" }).click();
    await waitForIdle(page);
    const grab = await findObject(page);
    await touch(page, [{ from: grab, to: { x: grab.x + 70, y: grab.y } }]);
    await expect(announced(page, "Sofá movido")).toHaveCount(1);
    expect(distance(await positionOf(page), start)).toBeGreaterThan(100);
  });
});
