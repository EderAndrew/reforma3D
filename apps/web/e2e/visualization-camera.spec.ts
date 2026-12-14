import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import {
  draws,
  instrumentWebGL,
  waitForIdle,
  imageOfScene,
  isSameScene,
} from "./webgl-probe";

/**
 * Câmera em `/visualizacao` (SPEC-003, US-006, SC-011). Os parâmetros são comparados pela imagem, sempre com outra da
 * mesma execução: a aplicação não expõe a câmera para os testes.
 */
const MODES = ["Visão 3D", "Vista superior", "Visão interna"] as const;
type Mode = (typeof MODES)[number];

const TURN = [
  "Girar para a esquerda",
  "Girar para a direita",
  "Inclinar para cima",
  "Inclinar para baixo",
];
const MOVE = [
  "Mover para a esquerda",
  "Mover para a direita",
  "Mover para cima",
  "Mover para baixo",
];
const ZOOM = ["Aproximar", "Afastar"];
const BUTTONS: Record<Mode, readonly string[]> = {
  "Visão 3D": [...TURN, ...ZOOM],
  "Vista superior": [...MOVE, ...ZOOM],
  "Visão interna": TURN,
};

const controls = (page: Page) =>
  page.getByRole("region", { name: "Controles de visualização" });
const canvas = (page: Page) =>
  page.getByRole("region", { name: "Casa em 3D" }).locator("canvas");
const choose = (page: Page, mode: Mode) =>
  controls(page).getByRole("radio", { name: mode }).click();
const button = (page: Page, name: string) =>
  controls(page).getByRole("button", { name, exact: true });
const restore = (page: Page) => button(page, "Restaurar câmera");

async function imageOf(page: Page) {
  await waitForIdle(page);
  return imageOfScene(canvas(page));
}

async function centerOf(page: Page) {
  const box = await canvas(page).boundingBox();
  if (!box) throw new Error("sem canvas");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function drag(page: Page, dx: number, dy: number) {
  const { x, y } = await centerOf(page);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 5 });
  await page.mouse.up();
}

/**
 * Conta as atualizações da interface pelo gancho que o React oferece às ferramentas de desenvolvimento, que também
 * existe na build de produção. A cena tem outra raiz do React, que não conta.
 */
function countInterfaceUpdates() {
  const counter = { updates: 0 };
  Object.assign(window, {
    __interface: counter,
    __REACT_DEVTOOLS_GLOBAL_HOOK__: {
      supportsFiber: true,
      renderers: new Map(),
      inject: () => 1,
      checkDCE: () => undefined,
      onCommitFiberUnmount: () => undefined,
      onPostCommitFiberRoot: () => undefined,
      onCommitFiberRoot: (
        _renderer: number,
        root: { containerInfo: unknown },
      ) => {
        if (root.containerInfo instanceof Node) counter.updates += 1;
      },
    },
  });
}
const interfaceUpdates = (page: Page) =>
  page.evaluate(
    () =>
      (window as unknown as { __interface: { updates: number } }).__interface
        .updates,
  );

/** Alta o bastante para a página caber inteira: rolar move a cena na tela, e isso já muda a captura. */
const DESKTOP = { width: 1280, height: 1700 };
test.use({ viewport: DESKTOP });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(instrumentWebGL);
  await page.addInitScript(countInterfaceUpdates);
  await page.goto("/visualizacao");
  await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
  await expect(restore(page)).toBeEnabled();
});

for (const mode of MODES) {
  test(`${mode}: cada botão muda a imagem, e restaurar devolve a inicial (SC-011)`, async ({
    page,
  }) => {
    test.slow();
    await choose(page, mode);
    const start = await imageOf(page);

    await restore(page).click();
    expect(
      await isSameScene(page, await imageOf(page), start),
      "sem mover",
    ).toBe(true);

    // Na vista superior, a menor aproximação já é a inicial.
    if (mode === "Vista superior") {
      await button(page, "Afastar").click();
      expect(await isSameScene(page, await imageOf(page), start)).toBe(true);
    }

    const seen = [start];
    for (const name of BUTTONS[mode]) {
      if (mode === "Vista superior" && name === "Afastar") continue;
      await button(page, name).click();
      const image = await imageOf(page);
      expect(
        seen.some((other) => other.equals(image)),
        name,
      ).toBe(false);
      seen.push(image);
      await restore(page).click();
      expect(
        await isSameScene(page, await imageOf(page), start),
        `${name}, restaurada`,
      ).toBe(true);
    }
  });

  test(`${mode}: os gestos mudam a imagem, e restaurar devolve a inicial`, async ({
    page,
  }) => {
    await choose(page, mode);
    const start = await imageOf(page);

    await drag(page, 120, 40);
    const dragged = await imageOf(page);
    expect(dragged.equals(start)).toBe(false);
    await page.mouse.wheel(0, -300);
    expect((await imageOf(page)).equals(dragged)).toBe(
      mode === "Visão interna",
    );

    await restore(page).click();
    expect(await isSameScene(page, await imageOf(page), start)).toBe(true);
  });

  test(`${mode}: redimensionar mantém o que se vê, e restaurar enquadra no tamanho atual (FR-101)`, async ({
    page,
  }) => {
    test.slow();
    const phone = { width: 390, height: 844 };
    await choose(page, mode);
    const start = await imageOf(page);
    await page.setViewportSize(phone);
    const phoneStart = await imageOf(page);

    await drag(page, 60, 30);
    const phoneMoved = await imageOf(page);
    expect(phoneMoved.equals(phoneStart)).toBe(false);

    await page.setViewportSize(DESKTOP);
    expect((await imageOf(page)).equals(start)).toBe(false);
    await page.setViewportSize(phone);
    expect(
      await isSameScene(page, await imageOf(page), phoneMoved),
      "ida e volta",
    ).toBe(true);

    // Restaurar no outro tamanho: o início é o desse tamanho, e não o de quando a câmera foi movida.
    await page.setViewportSize(DESKTOP);
    expect((await imageOf(page)).equals(start)).toBe(false);
    await restore(page).click();
    expect(await isSameScene(page, await imageOf(page), start)).toBe(true);
    await page.setViewportSize(phone);
    expect(await isSameScene(page, await imageOf(page), phoneStart)).toBe(true);
  });
}

test("restaurar logo após trocar de modo usa o enquadramento do modo novo (EC-35)", async ({
  page,
}) => {
  test.slow();
  const starts = new Map<Mode, Buffer>();
  for (const mode of MODES) {
    await choose(page, mode);
    starts.set(mode, await imageOf(page));
  }
  for (const mode of MODES) {
    await drag(page, 90, 40);
    await choose(page, mode);
    await restore(page).click();
    const image = await imageOf(page);
    const start = starts.get(mode);
    expect(start && (await isSameScene(page, image, start)), mode).toBe(true);
  }
});

test("os limites param a câmera, e não a passam para baixo do piso (FR-111)", async ({
  page,
}) => {
  test.slow();
  for (const name of ["Inclinar para baixo", "Inclinar para cima", ...ZOOM]) {
    // Da maior distância à menor são 11 acionamentos.
    for (let press = 0; press < 12; press += 1)
      await button(page, name).click();
    const limit = await imageOf(page);
    await button(page, name).click();
    expect(await isSameScene(page, await imageOf(page), limit), name).toBe(
      true,
    );
  }
});

test("só com o teclado: gira, aproxima e restaura, com o foco mantido (NFR-003)", async ({
  page,
}) => {
  const start = await imageOf(page);
  await button(page, "Girar para a esquerda").focus();
  await page.keyboard.press("Enter");
  await expect(button(page, "Girar para a esquerda")).toBeFocused();
  const turned = await imageOf(page);
  expect(turned.equals(start)).toBe(false);

  const focused = () =>
    page.evaluate(
      () =>
        document.activeElement?.getAttribute("aria-label") ??
        document.activeElement?.textContent,
    );
  const reached: (string | null | undefined)[] = [];
  while ((await focused()) !== "Restaurar câmera" && reached.length < 10) {
    await page.keyboard.press("Tab");
    reached.push(await focused());
    if ((await focused()) === "Aproximar") await page.keyboard.press("Space");
  }
  expect(reached).toContain("Aproximar");
  expect((await imageOf(page)).equals(turned)).toBe(false);
  await page.keyboard.press("Enter");
  expect(await isSameScene(page, await imageOf(page), start)).toBe(true);
});

test("cada modo só oferece os movimentos que permite", async ({ page }) => {
  for (const mode of MODES) {
    await choose(page, mode);
    for (const name of [...TURN, ...MOVE, ...ZOOM]) {
      if (BUTTONS[mode].includes(name))
        await expect(button(page, name)).toBeEnabled();
      else if (ZOOM.includes(name))
        await expect(button(page, name)).toBeDisabled();
      else await expect(button(page, name)).toHaveCount(0);
    }
  }
  await expect(button(page, "Aproximar")).toHaveAccessibleDescription(
    "A visão interna não aproxima nem afasta.",
  );
});

for (const mode of MODES) {
  test(`${mode}: o arraste continua depois de redimensionar (EC-34)`, async ({
    page,
  }) => {
    await choose(page, mode);
    await waitForIdle(page);
    const { x, y } = await centerOf(page);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 40, y, { steps: 3 });
    await page.setViewportSize({ width: 1100, height: 1500 });
    const resized = await imageOf(page);
    await page.mouse.move(x - 100, y + 20, { steps: 3 });
    const dragged = await imageOf(page);
    expect(dragged.equals(resized)).toBe(false);

    await page.mouse.up();
    // Fora da cena: sobre ela, o contorno fino do que está sob o ponteiro entra na imagem (SPEC-004, FR-031).
    await page.mouse.move(1, 1, { steps: 3 });
    expect(
      await isSameScene(page, await imageOf(page), dragged),
      "depois de soltar",
    ).toBe(true);
  });
}

test("mover a câmera não redesenha a interface (FR-131)", async ({ page }) => {
  for (const mode of MODES) {
    const beforeMode = await interfaceUpdates(page);
    await choose(page, mode);
    // Prova que o contador funciona: trocar de modo, sim, redesenha.
    if (mode !== "Visão 3D")
      expect(await interfaceUpdates(page)).toBeGreaterThan(beforeMode);
    await waitForIdle(page);

    const [updates, frames] = [await interfaceUpdates(page), await draws(page)];
    await drag(page, 120, 40);
    await page.mouse.wheel(0, -300);
    await button(page, BUTTONS[mode][0] ?? "").click();
    await restore(page).click();
    await waitForIdle(page);
    expect(await draws(page)).toBeGreaterThan(frames);
    expect(await interfaceUpdates(page), mode).toBe(updates);
  }
});

test("em 320 px, os botões da câmera cabem no painel com o texto inteiro", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  for (const name of [...BUTTONS["Visão 3D"], "Restaurar câmera"])
    expect(
      await button(page, name).evaluate(
        (element) => element.scrollWidth <= element.clientWidth,
      ),
      name,
    ).toBe(true);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});

test("sem cena, os botões da câmera ficam desabilitados", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.reload();
  await expect(
    page.getByText("não suporta a visualização 3D").first(),
  ).toBeVisible();
  for (const name of [...BUTTONS["Visão 3D"], "Restaurar câmera"])
    await expect(button(page, name)).toBeDisabled();
});
