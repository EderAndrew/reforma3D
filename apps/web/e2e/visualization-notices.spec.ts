import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { instrumentWebGL, readProbe, waitForIdle } from "./webgl-probe";

/** Confiabilidade das medidas em `/visualizacao` (SPEC-003, US-008, SC-024). */
const region = (page: Page, name: string) => page.getByRole("region", { name });
const measurements = (page: Page) => region(page, "Medidas");
const canvas = (page: Page) => region(page, "Casa em 3D").locator("canvas");

const CONFIRMED = "Medidas confirmadas";
const UNCONFIRMED = "Há medidas não confirmadas";
const INCONSISTENT = "Há medidas que não combinam";

async function openProject(page: Page, label: string) {
  const verification = region(page, "Verificação");
  await verification.getByText("Verificação", { exact: true }).click();
  await verification.getByRole("radio", { name: label }).click();
}

/** Só os títulos de `titles` aparecem, e nenhum texto chama a casa de inválida. */
async function expectNotices(page: Page, titles: readonly string[]) {
  for (const title of [CONFIRMED, UNCONFIRMED, INCONSISTENT])
    await expect(
      measurements(page).getByText(title, { exact: true }),
    ).toHaveCount(titles.includes(title) ? 1 : 0);
  await expect(page.locator("main")).not.toContainText(/inv[áa]lid/i);
}

/** A cena tem mais que o fundo: um canvas no DOM não prova o desenho. */
async function expectDrawn(page: Page) {
  await waitForIdle(page);
  expect((await readProbe(page)).alive).toBe(1);
  const image = (await canvas(page).screenshot()).toString("base64");
  const share = await page.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes]));
    const { width, height } = bitmap;
    const context = new OffscreenCanvas(width, height).getContext("2d");
    if (!context) throw new Error("sem canvas 2D");
    context.drawImage(bitmap, 0, 0);
    const { data } = context.getImageData(0, 0, width, height);
    let drawn = 0;
    for (let at = 0; at < data.length; at += 4)
      if (Math.abs((data[at] ?? 0) - 0xf2) > 10) drawn += 1;
    return drawn / (width * height);
  }, image);
  expect(share).toBeGreaterThan(0.05);
}

test.describe("avisos de medidas", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(instrumentWebGL);
    await page.goto("/visualizacao");
    await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
  });

  test("a casa de referência aparece como confirmada, sem aviso nem detalhe", async ({
    page,
  }) => {
    await expectNotices(page, [CONFIRMED]);
    await expect(measurements(page)).toContainText(
      "Todas as medidas desta casa foram confirmadas.",
    );
    await expect(measurements(page).getByText(/para conferir/)).toHaveCount(0);
    await expect(region(page, "Sobre a casa")).not.toContainText(
      /não confirmada/i,
    );
    await expectDrawn(page);
  });

  test("a Fixture I traz a medida informada, a do desenho e a diferença", async ({
    page,
  }) => {
    await openProject(page, "Medida diferente do desenho");
    await expectNotices(page, [INCONSISTENT]);
    await expect(measurements(page)).toContainText(
      "O desenho não foi alterado.",
    );

    // O detalhe abre e fecha só com o teclado.
    const detail = measurements(page)
      .getByRole("listitem")
      .filter({
        // Com maiúscula: o texto do aviso também fala em "medida informada".
        hasText: /Medida informada/,
      });
    await expect(detail).toBeHidden();
    const summary = measurements(page).getByText("Ver 1 medida para conferir");
    await summary.focus();
    await page.keyboard.press("Enter");
    await expect(detail).toBeVisible();
    await expect(detail).toContainText(/Medida informada\s*5,05\sm/);
    await expect(detail).toContainText(/Medida no desenho\s*5,00\sm/);
    await expect(detail).toContainText(/Diferença\s*0,05\sm/);
    await page.keyboard.press("Enter");
    await expect(detail).toBeHidden();

    await expect(region(page, "Sobre a casa")).toContainText(/20,00\sm²/);
    await expectDrawn(page);
  });

  test("a Fixture P avisa, e a área útil não aparece como confirmada", async ({
    page,
  }) => {
    await openProject(page, "Medida não confirmada");
    await expectNotices(page, [UNCONFIRMED]);
    await expect(measurements(page)).toContainText(
      "Confira-as antes de comprar ou contratar.",
    );
    const summary = region(page, "Sobre a casa");
    await expect(summary).toContainText(/20,00\sm²/);
    await expect(summary).toContainText(
      "Calculada com medidas ainda não confirmadas.",
    );
    await expect(summary.getByRole("listitem")).toContainText(
      "Área não confirmada",
    );
    await expectDrawn(page);
  });

  test("os dois avisos aparecem juntos, com o conflito entre as cotas", async ({
    page,
  }) => {
    await openProject(page, "Os dois problemas");
    await expectNotices(page, [INCONSISTENT, UNCONFIRMED]);
    await measurements(page).getByText("Ver 2 medidas para conferir").click();
    await expect(measurements(page)).toContainText(
      /O mesmo trecho também foi informado com 5,00\sm\./,
    );
    await expect(measurements(page)).toContainText(
      /O mesmo trecho também foi informado com 5,05\sm\./,
    );
    await expectDrawn(page);
  });

  test("voltar à casa de referência retira os avisos da anterior", async ({
    page,
  }) => {
    await openProject(page, "Os dois problemas");
    await expectNotices(page, [INCONSISTENT, UNCONFIRMED]);
    await measurements(page).getByText("Ver 2 medidas para conferir").click();

    const projects = region(page, "Verificação");
    await projects
      .getByRole("radio", { name: "Medida diferente do desenho" })
      .click();
    // O detalhe volta fechado.
    await expect(
      measurements(page).getByText("Ver 1 medida para conferir"),
    ).toBeVisible();
    await expect(
      measurements(page).getByText("Medida no desenho", { exact: true }),
    ).toBeHidden();

    await projects.getByRole("radio", { name: "Casa de referência" }).click();
    await expectNotices(page, [CONFIRMED]);
    await expectDrawn(page);
  });
});
