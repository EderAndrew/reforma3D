import { openHouse } from "@repo/editor/house";
import { writeHouse } from "@repo/editor/house-file";
import { furnishedHouse } from "@repo/furniture/fixtures";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { instrumentWebGL, waitForIdle } from "./webgl-probe";

/**
 * Os resultados acompanham a edição (SPEC-006, US-009, cenários 1, 4 e 5, SC-012, FR-120 a FR-126, NFR-014). A casa é a
 * de referência com dois sofás que ocupam o mesmo espaço por 50 mm. O cenário 2, da parede, chega com os limites da casa.
 */
const region = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const scene = (page: Page) => region(page, "Casa em 3D");
const canvas = (page: Page) => scene(page).locator("canvas");
const panel = (page: Page) => region(page, "Elemento selecionado");
const list = (page: Page) => region(page, "Elementos da casa");
const check = (page: Page) => region(page, "Conferência do espaço");
const controls = (page: Page) => region(page, "Controles de visualização");
const announced = (page: Page, text: string) =>
  page.getByRole("status").filter({ hasText: text });

const ONE = "1 conflito.";
const NONE = "Nenhum conflito encontrado no que o sistema confere.";
const EDITING =
  "Você está mudando a posição de um objeto. Estes números são de antes da mudança.";

function twoSofas(): string {
  const sofa = furnishedHouse.objects[0]?.object;
  if (!sofa) throw new Error("sem sofá");
  const first = { ...sofa, position: { xMm: 2000, yMm: 2400 } };
  const second = {
    ...first,
    id: "sofa-2",
    name: "Sofá 2",
    position: { xMm: 2000 + sofa.widthMm - 50, yMm: 2400 },
  };
  const opened = openHouse(
    JSON.parse(JSON.stringify(referenceHouse.project)),
    undefined,
    [first, second],
  );
  if (!opened.ok) throw new Error(opened.reason);
  const written = writeHouse(opened.house);
  if (!written.ok) throw new Error("a casa não foi escrita");
  return written.text;
}

/** Quantas análises já rodaram. */
const runsOf = async (page: Page) =>
  Number(await check(page).getAttribute("data-runs"));

async function open(page: Page) {
  await page.getByText("Arquivo", { exact: true }).click();
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page
      .getByRole("button", { name: "Abrir projeto salvo em arquivo" })
      .click(),
  ]);
  await chooser.setFiles({
    name: "casa.json",
    mimeType: "application/octet-stream",
    buffer: Buffer.from(twoSofas(), "utf8"),
  });
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Substituir" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(check(page)).toHaveAttribute("data-conflicts", "1");
  await waitForIdle(page);
}

async function select(page: Page, name: string) {
  // Na lista, um objeto renomeado diz também o tipo.
  const listed = name === "Sofá" ? name : `${name}, Sofá`;
  await list(page).getByRole("button", { name: listed, exact: true }).click();
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(name);
  await waitForIdle(page);
}

interface Point {
  readonly x: number;
  readonly y: number;
}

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

/** Acha o objeto selecionado: o cursor vira a mão aberta sobre ele. Procura na cena inteira, de 30 em 30 px. */
async function findSelected(page: Page): Promise<Point> {
  const box = await canvas(page).boundingBox();
  if (!box) throw new Error("sem cena");
  for (let y = box.y + 20; y < box.y + box.height - 20; y += 30)
    for (let x = box.x + 20; x < box.x + box.width - 20; x += 30) {
      await page.mouse.move(x, y);
      await nextFrames(page);
      const cursor = await canvas(page).evaluate(
        (element) => element.style.cursor,
      );
      if (cursor === "grab") return { x, y };
    }
  throw new Error("o objeto não foi achado na cena");
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
  await waitForIdle(page);
});

test("uma casa sem móveis não tem o que conferir, e abrir outra casa não anuncia resultados (EC-69, NFR-014)", async ({
  page,
}) => {
  await expect(check(page)).toContainText(
    "Nada a conferir: a casa ainda não tem móveis",
  );
  await open(page);
  await expect(check(page)).toContainText(ONE);
  // Passada a espera do anúncio, nada foi dito sobre a casa que acabou de abrir.
  await page.waitForTimeout(1500);
  await expect(announced(page, "conflito")).toHaveCount(0);
});

test("afastar um móvel resolve o conflito com um anúncio, e desfazer e refazer acompanham (US-009 cenários 1 e 3)", async ({
  page,
}) => {
  await open(page);
  await select(page, "Sofá 2");
  await panel(page)
    .getByRole("group", { name: "Mover" })
    .getByRole("button", { name: "Para a direita" })
    .click();
  // O lado "direito" é o do objeto: um passo de 10 cm afasta os dois, que se cruzavam por 5 cm.
  await expect(check(page)).toHaveAttribute("data-conflicts", "0");
  await expect(check(page)).toContainText(NONE);
  await expect(announced(page, NONE)).toHaveCount(1);
  await expect(announced(page, "Sofá 2 movido")).toHaveCount(1);

  await page.getByRole("button", { name: /^Desfazer/ }).click();
  await expect(check(page)).toHaveAttribute("data-conflicts", "1");
  await expect(announced(page, ONE)).toHaveCount(1);
  await page.getByRole("button", { name: /^Refazer/ }).click();
  await expect(check(page)).toHaveAttribute("data-conflicts", "0");
});

test("cor, nome, seleção, câmera, zoom, ocultação e recusa não refazem a análise (US-009 cenário 5, SC-012)", async ({
  page,
}) => {
  await open(page);
  const runs = await runsOf(page);
  const unchanged = async () => {
    await waitForIdle(page);
    await expect(check(page)).toHaveAttribute(
      "data-spatial-status",
      "complete",
    );
    expect(await runsOf(page)).toBe(runs);
    await expect(check(page)).toContainText(ONE);
  };

  await select(page, "Sofá");
  await unchanged();
  const color = panel(page).getByRole("textbox", { name: "Código da cor" });
  await color.fill("#C3D9E8");
  await color.press("Enter");
  await unchanged();
  const name = panel(page).getByRole("textbox", { name: "Nome do objeto" });
  await name.fill("Sofá da sala");
  await name.press("Enter");
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(
    "Sofá da sala",
  );
  await unchanged();
  await controls(page).getByRole("radio", { name: "Visão 3D" }).click();
  await unchanged();
  await controls(page).getByLabel("Ocultar paredes da frente").click();
  await unchanged();
  await controls(page).getByRole("button", { name: "Aproximar" }).click();
  await controls(page)
    .getByRole("button", { name: "Girar para a esquerda" })
    .click();
  await unchanged();
  const width = panel(page).getByRole("textbox", { name: /^Largura,/ });
  await width.fill("99,00");
  await width.press("Enter");
  await unchanged();
});

test("durante um arraste nada é analisado e o resumo avisa; cancelar devolve e soltar atualiza (US-009 cenário 4, SC-012)", async ({
  page,
}) => {
  await open(page);
  await select(page, "Sofá 2");
  await controls(page).getByRole("radio", { name: "Vista superior" }).click();
  await waitForIdle(page);
  const runs = await runsOf(page);
  const from = await findSelected(page);
  const waiting = page.getByText("Em espera: o móvel está mudando de lugar.");

  const drag = async () => {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x, from.y + 90, { steps: 8 });
    await expect(check(page)).toHaveAttribute("data-spatial-status", "editing");
    await expect(check(page)).toContainText(EDITING);
    await expect(check(page)).toContainText(ONE);
    // Os resultados do móvel arrastado ficam em espera, na lista e no painel dele (FR-122).
    await expect(waiting).toHaveCount(2);
    expect(await runsOf(page)).toBe(runs);
  };

  await expect(waiting).toHaveCount(0);
  await drag();
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(check(page)).toHaveAttribute("data-spatial-status", "complete");
  await expect(check(page)).toContainText(ONE);
  await expect(waiting).toHaveCount(0);
  expect(await runsOf(page)).toBe(runs);

  await drag();
  await page.mouse.up();
  await expect(check(page)).toHaveAttribute("data-runs", String(runs + 1));
  await expect(check(page)).toHaveAttribute("data-spatial-status", "complete");
});
