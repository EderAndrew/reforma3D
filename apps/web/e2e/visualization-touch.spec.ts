import type { CDPSession, Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import {
  imageOfScene,
  instrumentWebGL,
  waitForIdle,
  isSameScene,
} from "./webgl-probe";

/**
 * Toque em `/visualizacao` (SPEC-003, NFR-004, US-006). O toque é o do navegador, emulado pelo protocolo do Chromium, e
 * não eventos criados na página. Um aparelho real continua sem conferência.
 */
test.use({
  hasTouch: true,
  isMobile: true,
  viewport: { width: 390, height: 844 },
});

const canvas = (page: Page) =>
  page.getByRole("region", { name: "Casa em 3D" }).locator("canvas");

async function imageOf(page: Page) {
  await waitForIdle(page);
  return imageOfScene(canvas(page));
}

type Fingers = readonly { readonly x: number; readonly y: number }[];

/** Leva os dedos do início ao fim em cinco passos. */
async function slide(touch: CDPSession, from: Fingers, to: Fingers) {
  const at = (step: number) =>
    from.map(({ x, y }, id) => ({
      id,
      x: x + (((to[id]?.x ?? x) - x) * step) / 5,
      y: y + (((to[id]?.y ?? y) - y) * step) / 5,
    }));
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: at(0),
  });
  for (let step = 1; step <= 5; step += 1)
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: at(step),
    });
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
}

for (const { mode, zooms } of [
  { mode: "Visão 3D", zooms: true },
  { mode: "Vista superior", zooms: true },
  { mode: "Visão interna", zooms: false },
]) {
  test(`${mode}: arrastar e abrir dois dedos funcionam por toque, sem rolar a página`, async ({
    page,
  }) => {
    await page.addInitScript(instrumentWebGL);
    await page.goto("/visualizacao");
    await waitForIdle(page);
    await page.getByRole("radio", { name: mode }).tap();
    await canvas(page).scrollIntoViewIfNeeded();
    const initial = await imageOf(page);
    const box = await canvas(page).boundingBox();
    if (!box) throw new Error("sem canvas");
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    const touch = await page.context().newCDPSession(page);
    const scrolled = () => page.evaluate(() => window.scrollY);
    const scroll = await scrolled();

    const apart = (gap: number) => [
      { x: x - gap, y },
      { x: x + gap, y },
    ];
    await slide(touch, apart(30), apart(90));
    const zoomed = await imageOf(page);
    if (zooms) expect(zoomed.equals(initial)).toBe(false);

    await slide(touch, [{ x, y }], [{ x: x + 70, y: y + 50 }]);
    expect((await imageOf(page)).equals(zoomed)).toBe(false);
    expect(await scrolled()).toBe(scroll);

    await page.getByRole("button", { name: "Restaurar câmera" }).tap();
    await canvas(page).scrollIntoViewIfNeeded();
    expect(await isSameScene(page, await imageOf(page), initial)).toBe(true);
  });
}
