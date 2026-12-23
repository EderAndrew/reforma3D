import { objectAt } from "@repo/spatial-validation/fixtures";
import { typeOf } from "@repo/furniture/catalog";
import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { houseText, openHouseFile, region, storedHouse } from "./spatial-house";
import { instrumentWebGL, waitForIdle } from "./webgl-probe";

/**
 * Continuar editando com conflitos (SPEC-006, US-010, FR-001 a FR-003, SC-009, SC-021). A conferência não recusa, não
 * pergunta, não muda a casa e não cria passo no histórico. A casa é a de referência com dois sofás.
 */
const panel = (page: Page) => region(page, "Elemento selecionado");
const list = (page: Page) => region(page, "Elementos da casa");
const check = (page: Page) => region(page, "Conferência do espaço");
const results = (page: Page) => region(page, "Resultados da conferência");
const status = (page: Page) => page.locator("[data-save-status]");
const undo = (page: Page) => page.getByRole("button", { name: /^Desfazer/ });
const SAVED = "Salvo neste navegador";

const width = typeOf("sofa").width.defaultMm;
/** `gapMm` negativo é quanto os dois sofás ocupam em comum. */
const twoSofas = (gapMm: number) =>
  houseText([
    objectAt({ id: "sofa-1", type: "sofa", at: [2000, 2400] }),
    {
      ...objectAt({
        id: "sofa-2",
        type: "sofa",
        at: [2000 + width + gapMm, 2400],
      }),
      name: "Sofá 2",
    },
  ]);

interface Saved {
  readonly objects: readonly {
    readonly id: string;
    readonly position: { readonly xMm: number; readonly yMm: number };
  }[];
}
const saved = async (page: Page) =>
  JSON.parse((await storedHouse(page))?.text ?? "null") as Saved;

async function start(page: Page, gapMm: number) {
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(region(page, "Casa em 3D").locator("canvas")).toBeVisible({
    timeout: 15_000,
  });
  await waitForIdle(page);
  await openHouseFile(page, twoSofas(gapMm));
  await expect(status(page)).toHaveText(SAVED);
}

async function select(page: Page, name: string) {
  const listed = name === "Sofá" ? name : `${name}, Sofá`;
  await list(page).getByRole("button", { name: listed, exact: true }).click();
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(name);
}

const move = (page: Page, direction: string) =>
  panel(page)
    .getByRole("group", { name: "Mover" })
    .getByRole("button", { name: direction })
    .click();

test("uma posição que cria um conflito é aceita e gravada sem pergunta, e é um só passo no histórico (US-010, cenários 1 e 2)", async ({
  page,
}) => {
  await start(page, 50);
  await expect(check(page)).toHaveAttribute("data-conflicts", "0");
  const before = await saved(page);
  const undoName = await undo(page).getAttribute("aria-label");
  const wasDisabled = await undo(page).isDisabled();

  await select(page, "Sofá 2");
  await move(page, "Para a esquerda");
  await expect(check(page)).toHaveAttribute("data-conflicts", "1");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(status(page)).toHaveText(SAVED);
  await expect
    .poll(async () => (await saved(page)).objects)
    .not.toEqual(before.objects);
  const moved = await saved(page);
  // Só o móvel movido mudou, só de lugar, e só o quanto a pessoa pediu.
  expect(moved).toEqual({
    ...before,
    objects: [
      before.objects[0],
      {
        ...before.objects[1],
        position: {
          xMm: (before.objects[1]?.position.xMm ?? 0) - 100,
          yMm: before.objects[1]?.position.yMm,
        },
      },
    ],
  });

  // Consultar e selecionar pelo resultado não grava e não cria passo.
  await results(page).locator("button[aria-expanded]").first().click();
  await results(page)
    .getByRole("button", { name: /^Selecionar Sofá "Sofá"$/ })
    .click();
  expect(await saved(page)).toEqual(moved);

  // Um único desfazer volta ao que era, e não sobra passo criado pela conferência.
  await undo(page).click();
  await expect(check(page)).toHaveAttribute("data-conflicts", "0");
  await expect.poll(() => saved(page)).toEqual(before);
  expect(await undo(page).getAttribute("aria-label")).toBe(undoName);
  expect(await undo(page).isDisabled()).toBe(wasDisabled);
});

/** O texto de duas recusas, uma da casa e uma do móvel, na casa com os sofás à distância dada. */
async function refusals(page: Page) {
  await list(page)
    .getByRole("button", {
      name: "Parede externa (Sala de estar, Quarto)",
      exact: true,
    })
    .first()
    .click();
  const height = panel(page).getByRole("textbox", { name: /^Altura,/ });
  await height.fill("2,00");
  await height.press("Enter");
  await expect(panel(page).getByRole("alert")).toContainText(
    "Nada foi alterado.",
  );
  const wall = await panel(page).getByRole("alert").innerText();
  await height.press("Escape");

  await select(page, "Sofá 2");
  const size = panel(page).getByRole("textbox", { name: /^Largura/ });
  await size.fill("90");
  await size.press("Enter");
  await expect(panel(page).getByRole("alert")).toBeVisible();
  const object = await panel(page).getByRole("alert").innerText();
  await size.press("Escape");
  return [wall, object];
}

test("as recusas são as mesmas de uma casa sem conflito, e não mudam os resultados nem a gravação (US-010, cenário 3, SC-021)", async ({
  page,
}) => {
  await start(page, 50);
  const withoutConflict = await refusals(page);
  await openHouseFile(page, twoSofas(-50));
  await expect(check(page)).toHaveAttribute("data-conflicts", "1");
  await expect(status(page)).toHaveText(SAVED);
  const before = await saved(page);
  const runs = await check(page).getAttribute("data-runs");

  expect(await refusals(page)).toEqual(withoutConflict);
  await expect(check(page)).toHaveAttribute("data-runs", runs ?? "");
  await expect(check(page)).toHaveAttribute("data-conflicts", "1");
  expect(await saved(page)).toEqual(before);
});

test("numa casa com conflito, inserir, girar, duplicar, redimensionar e remover continuam aceitos (SC-021)", async ({
  page,
}) => {
  await start(page, -50);
  const count = async () => (await saved(page)).objects.length;

  await list(page)
    .getByRole("button", { name: "Sala de estar", exact: true })
    .first()
    .click();
  await page
    .getByRole("button", { name: "Adicionar objeto", exact: true })
    .click();
  await region(page, "Catálogo de objetos")
    .getByRole("button", { name: "Inserir Sofá", exact: true })
    .click();
  await expect.poll(count).toBe(3);

  await select(page, "Sofá 2");
  const snapshot = () => saved(page).then((house) => JSON.stringify(house));
  for (const act of [
    () =>
      panel(page)
        .getByRole("button", { name: /90° para a direita|Girar.*direita/ })
        .first()
        .click(),
    async () => {
      const size = panel(page).getByRole("textbox", { name: /^Largura/ });
      await size.fill("1,80");
      await size.press("Enter");
    },
    () =>
      panel(page)
        .getByRole("button", { name: /^Duplicar/ })
        .click(),
  ]) {
    const before = await snapshot();
    await act();
    await expect.poll(snapshot).not.toBe(before);
    await expect(panel(page).getByRole("alert")).toHaveCount(0);
  }
  await expect.poll(count).toBe(4);
  await panel(page)
    .getByRole("button", { name: /^Remover/ })
    .click();
  await expect.poll(count).toBe(3);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(status(page)).toHaveText(SAVED);
});
