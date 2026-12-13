import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import {
  FIXTURE_F,
  FIXTURE_I_AND_P,
  openFixture,
  picker,
} from "./verification";
import { imageOfScene, instrumentWebGL, waitForIdle } from "./webgl-probe";

/** Acessibilidade de `/visualizacao` (SPEC-003, NFR-003, NFR-004, EC-39, SC-019). */
const MODES = ["Visão 3D", "Vista superior", "Visão interna"] as const;
const DESKTOP = { width: 1280, height: 1900 };
/** 1280 px com 400% de zoom (WCAG 1.4.10). */
const NARROW = { width: 320, height: 700 };

const region = (page: Page, name: string) => page.getByRole("region", { name });
const scene = (page: Page) => region(page, "Casa em 3D");
const canvas = (page: Page) => scene(page).locator("canvas");
const controls = (page: Page) => region(page, "Controles de visualização");
const mode = (page: Page, name: string) =>
  controls(page).getByRole("radio", { name });
const button = (page: Page, name: string) =>
  controls(page).getByRole("button", { name, exact: true });
const toggle = (page: Page, name: string) =>
  controls(page).getByRole("switch", { name });

async function open(page: Page) {
  await page.goto("/visualizacao");
  await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
  await expect(mode(page, "Visão 3D")).toBeEnabled();
}

async function imageOf(page: Page) {
  await waitForIdle(page);
  return imageOfScene(canvas(page));
}

/** Todas as regras do axe, inclusive as de boas práticas. */
async function expectAccessible(page: Page) {
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
}

async function expectNoSidewaysScroll(page: Page) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
}

test.use({ viewport: DESKTOP });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(instrumentWebGL);
});

for (const [size, viewport] of Object.entries({
  "1280 px": DESKTOP,
  "320 px": NARROW,
})) {
  test.describe(size, () => {
    test.use({ viewport });

    for (const name of MODES)
      test(`axe: ${name}, com as escolhas ligadas e desligadas`, async ({
        page,
      }) => {
        await open(page);
        await expectAccessible(page);
        for (const label of ["Ocultar paredes da frente", "Sombras"])
          await toggle(page, label).click();
        await mode(page, name).click();
        await expectAccessible(page);
        await expectNoSidewaysScroll(page);
      });

    test("axe: cada situação do projeto, com os detalhes abertos", async ({
      page,
    }) => {
      test.slow();
      await open(page);
      for (const label of [
        FIXTURE_I_AND_P,
        "Vazia: Casa sem paredes",
        "Incompleta: Casa sem as alturas",
        "L: Rascunho com problemas",
        "G1: parede de comprimento zero",
        "G16: parede isolada dentro de ambiente",
      ]) {
        await test.step(label, async () => {
          await openFixture(page, label);
          const details = region(page, "Medidas").locator("summary");
          if (await details.isVisible()) await details.click();
          await expectAccessible(page);
          await expectNoSidewaysScroll(page);
        });
      }
    });

    test("axe: cena interrompida e navegador sem 3D", async ({ page }) => {
      await open(page);
      await waitForIdle(page);
      await page.evaluate(() => {
        document
          .querySelector("canvas")
          ?.getContext("webgl2")
          ?.getExtension("WEBGL_lose_context")
          ?.loseContext();
      });
      await expect(scene(page).getByText(/foi interrompida/)).toBeVisible();
      await expectAccessible(page);
      await expect(scene(page).getByRole("alert")).toBeVisible({
        timeout: 10_000,
      });
      await expectAccessible(page);
      await expectNoSidewaysScroll(page);
    });
  });
}

/** Percorre a página com Tab até `target`, como quem não usa o ponteiro. */
async function tabTo(page: Page, target: Locator) {
  for (let presses = 0; presses < 60; presses += 1) {
    if (await target.evaluate((element) => element === document.activeElement))
      return;
    await page.keyboard.press("Tab");
  }
  throw new Error("o foco não chegou ao controle");
}

// O resultado de cada botão da câmera nos três modos está em `visualization-camera.spec.ts`. Aqui, a página inteira.
test("todas as ações da página funcionam só com o teclado (SC-019)", async ({
  page,
}) => {
  test.slow();
  await open(page);
  let image = await imageOf(page);
  /** Leva o foco ao controle, aciona e confere que a cena mudou. */
  const expectChange = async (target: Locator, key: string) => {
    await tabTo(page, target);
    // O grupo de rádio só escolhe com a tecla ainda pressionada quando o foco muda, como numa pessoa digitando.
    await page.keyboard.press(key, { delay: 80 });
    const next = await imageOf(page);
    expect(next.equals(image)).toBe(false);
    image = next;
  };

  for (const name of ["Girar para a esquerda", "Inclinar para cima"])
    await expectChange(button(page, name), "Enter");
  await expectChange(button(page, "Aproximar"), "Space");
  await expectChange(button(page, "Restaurar câmera"), "Enter");
  await expectChange(toggle(page, "Ocultar paredes da frente"), "Space");
  await expect(toggle(page, "Ocultar paredes da frente")).not.toBeChecked();
  await expectChange(toggle(page, "Sombras"), "Space");
  await expect(toggle(page, "Sombras")).not.toBeChecked();

  await expectChange(mode(page, "Visão 3D"), "ArrowDown");
  await expect(mode(page, "Vista superior")).toBeChecked();
  await expectChange(button(page, "Aproximar"), "Enter");
  await expectChange(button(page, "Mover para a direita"), "Enter");
  await expectChange(mode(page, "Vista superior"), "ArrowDown");
  await expectChange(mode(page, "Sala de estar"), "ArrowDown");
  await expect(mode(page, "Cozinha")).toBeChecked();
  await expectChange(button(page, "Girar para a direita"), "Enter");

  // A região de teste, e depois o detalhe das medidas.
  await tabTo(page, region(page, "Verificação").locator("summary"));
  await page.keyboard.press("Enter");
  await expect(picker(page)).toBeVisible();
  await tabTo(page, picker(page));
  await page.keyboard.type("I e P");
  await expect(picker(page)).toHaveValue("I e P");
  const details = region(page, "Medidas").locator("details");
  await tabTo(page, details.locator("summary"));
  await page.keyboard.press("Enter");
  await expect(details).toHaveAttribute("open");
});

for (const [size, viewport] of Object.entries({
  "1280 px": { width: 1280, height: 720 },
  "320 px": NARROW,
}))
  test(`${size}: o foco é sempre visível, inteiro na tela e na ordem da página`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    // Sem transição, a cor final do anel vale de imediato.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page);
    await openFixture(page, FIXTURE_I_AND_P);
    await expect(canvas(page)).toBeVisible();
    // Clicar no título recomeça a ordem do foco do início da página.
    await page.getByRole("heading", { level: 1 }).click();

    const seen: string[] = [];
    for (;;) {
      await page.keyboard.press("Tab");
      const focused = await page.evaluate(() => {
        const element = document.activeElement;
        if (!element || element === document.body) return null;
        const { outlineStyle, outlineWidth, outlineColor } =
          getComputedStyle(element);
        const box = element.getBoundingClientRect();
        const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
        const onTop = document.elementFromPoint(x, y);
        return {
          name:
            element.getAttribute("aria-label") ??
            (element as HTMLInputElement).labels?.[0]?.textContent ??
            element.textContent.trim(),
          outline: `${outlineStyle} ${outlineWidth} ${outlineColor}`,
          isInside:
            box.top >= 0 &&
            box.bottom <= window.innerHeight &&
            box.left >= 0 &&
            box.right <= window.innerWidth,
          isCovered: !(onTop && element.contains(onTop)),
        };
      });
      if (!focused || seen.includes(focused.name)) break;
      expect(focused, focused.name).toMatchObject({
        outline: "solid 2px rgb(82, 121, 111)",
        isInside: true,
        isCovered: false,
      });
      seen.push(focused.name);
    }

    const order = [
      "Visão 3D",
      "Inclinar para cima",
      "Restaurar câmera",
      "Ocultar paredes da frente",
      "Sombras",
      "Verificação",
      "Casa de teste",
    ];
    expect(seen.filter((name) => order.includes(name))).toEqual(order);
  });

/** Em quantas atualizações da tela a cena foi desenhada, no meio segundo depois de acionar o botão. */
async function framesDrawnBy(page: Page, name: string) {
  return button(page, name).evaluate(async (element: HTMLButtonElement) => {
    const probe = (window as unknown as { __webglProbe: { draws: number } })
      .__webglProbe;
    let previous = probe.draws;
    let frames = 0;
    element.click();
    const start = performance.now();
    while (performance.now() - start < 500) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      if (probe.draws > previous) frames += 1;
      previous = probe.draws;
    }
    return frames;
  });
}

test.describe("movimento reduzido (EC-39)", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("nada é animado, e a câmera chega ao destino de uma vez", async ({
    page,
  }) => {
    await open(page);
    const start = await imageOf(page);
    const animations = () =>
      page.evaluate(
        () =>
          document
            .getAnimations()
            .filter(
              (animation) =>
                Number(animation.effect?.getComputedTiming().duration) > 0,
            ).length,
      );

    await button(page, "Girar para a esquerda").click();
    const moved = await imageOf(page);
    expect(moved.equals(start)).toBe(false);

    const frames = await framesDrawnBy(page, "Restaurar câmera");
    expect(frames).toBeGreaterThan(0);
    // Uma transição desenharia um quadro a cada atualização da tela.
    expect(frames).toBeLessThanOrEqual(2);
    expect((await imageOf(page)).equals(start)).toBe(true);

    await toggle(page, "Sombras").click();
    expect(await animations()).toBe(0);
    await mode(page, "Vista superior").click();
    expect(await animations()).toBe(0);
  });
});

test("em tela estreita a cena vem primeiro, e tudo continua disponível (NFR-004)", async ({
  page,
}) => {
  await page.setViewportSize(NARROW);
  await open(page);
  await openFixture(page, FIXTURE_F);
  const tops: number[] = [];
  for (const name of [
    "Casa em 3D",
    "Controles de visualização",
    "Sobre a casa",
    "Medidas",
    "Verificação",
  ]) {
    const box = await region(page, name).boundingBox();
    expect(box?.width, name).toBeGreaterThan(250);
    tops.push(box?.y ?? Number.NaN);
  }
  expect(tops).toEqual([...tops].sort((a, b) => a - b));
  await expect(region(page, "Sobre a casa")).toContainText(/59,62\sm²/);

  const start = await imageOf(page);
  await button(page, "Girar para a esquerda").click();
  await canvas(page).scrollIntoViewIfNeeded();
  expect((await imageOf(page)).equals(start)).toBe(false);
  await expectNoSidewaysScroll(page);
});
