import { typeOf } from "@repo/furniture/catalog";
import { objectAt } from "@repo/spatial-validation/fixtures";
import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { houseText, openHouseFile, region, storedHouse } from "./spatial-house";
import { instrumentWebGL, waitForIdle } from "./webgl-probe";

/**
 * Conflitos com paredes (SPEC-006, US-002, cenários 1 a 5; US-009, cenários 2 e 3; FR-052, EC-40, EC-48). A casa é a de
 * referência.
 */
const list = (page: Page) => region(page, "Elementos da casa");
const panel = (page: Page) => region(page, "Elemento selecionado");
const check = (page: Page) => region(page, "Conferência do espaço");
const results = (page: Page) => region(page, "Resultados da conferência");

const MIDDLE = "Parede entre Sala de estar / Cozinha e Quarto / Lavanderia";
const METER = "\u00a0m";

const piece = (
  id: string,
  type: "sofa" | "cabinet",
  name: string,
  at: [number, number],
) => ({ ...objectAt({ id, type, at }), name });

const labelOf = (type: "sofa" | "cabinet", name: string) =>
  `${typeOf(type).name} "${name}"`;

async function start(page: Page, objects: readonly unknown[]) {
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(region(page, "Casa em 3D").locator("canvas")).toBeVisible({
    timeout: 15_000,
  });
  await waitForIdle(page);
  await openHouseFile(page, houseText(objects));
}

test("cada móvel que atravessa uma parede tem um resultado, com as paredes dele, e encostar ou passar por um limite virtual não é conflito (US-002, cenários 1, 2, 4 e 5)", async ({
  page,
}) => {
  await start(page, [
    piece("a", "sofa", "Meio", [5950, 2000]),
    piece("b", "cabinet", "Canto", [350, 5875]),
    piece("c", "cabinet", "Encostado", [400, 2000]),
    // Sobre o limite virtual entre a sala e a cozinha, em y = 3,80 m.
    piece("d", "sofa", "Limite", [3000, 3800]),
  ]);
  await expect(check(page)).toHaveAttribute("data-conflicts", "2");
  await expect(results(page)).toContainText("Móveis que atravessam paredes: 2");

  const middle = `${labelOf("sofa", "Meio")} atravessa a parede entre Sala de estar / Cozinha e Quarto / Lavanderia.`;
  await expect(results(page).getByText(middle)).toHaveCount(1);
  await expect(results(page)).toContainText(
    /Armário "Canto" atravessa a parede externa \([^)]*\) e a parede externa \([^)]*\)\./,
  );
  await expect(results(page)).not.toContainText("Encostado");
  await expect(results(page)).not.toContainText("Limite");

  await results(page).getByRole("button", { name: middle }).click();
  await expect(results(page)).toContainText(
    `Para separar da parede entre Sala de estar / Cozinha e Quarto / Lavanderia, afaste 1,05${METER}.`,
  );
  // Cada elemento do resultado tem o próprio controle, também a parede (FR-133, NFR-013).
  await expect(
    results(page).getByRole("button", { name: /^Selecionar / }),
  ).toHaveText([
    `Selecionar ${labelOf("sofa", "Meio")}`,
    "Selecionar parede entre Sala de estar / Cozinha e Quarto / Lavanderia",
  ]);
  await results(page)
    .getByRole("button", { name: /^Selecionar parede/ })
    .click();
  await expect(
    region(page, "Elemento selecionado").getByRole("heading", { level: 3 }),
  ).toHaveText("Parede entre Sala de estar / Cozinha e Quarto / Lavanderia");
});

test("ocultar as paredes não muda nenhum resultado (US-002, cenário 3; FR-052, EC-48)", async ({
  page,
}) => {
  await start(page, [piece("a", "sofa", "Meio", [5950, 2000])]);
  await expect(check(page)).toHaveAttribute("data-conflicts", "1");
  const before = await results(page).innerText();
  const runs = await check(page).getAttribute("data-runs");
  const walls = page.getByRole("switch", { name: "Ocultar paredes da frente" });
  const wasHiding = await walls.isChecked();

  await walls.click();
  await expect(walls).toBeChecked({ checked: !wasHiding });
  await waitForIdle(page);
  await expect(check(page)).toHaveAttribute("data-runs", runs ?? "");
  await expect(results(page)).toHaveText(before, { useInnerText: true });
});

interface Saved {
  readonly objects: readonly unknown[];
}
const savedObjects = async (page: Page) =>
  (JSON.parse((await storedHouse(page))?.text ?? "null") as Saved | null)
    ?.objects;

test("deslocar a parede para cima de um móvel cria o conflito sem mover o móvel, e desfazer e refazer o tiram e devolvem (US-009, cenários 2 e 3; EC-40)", async ({
  page,
}) => {
  // A face da parede do meio fica em x = 5,90 m, e o armário termina 5 cm antes.
  await start(page, [piece("a", "cabinet", "Perto", [5450, 2500])]);
  await expect(check(page)).toHaveAttribute("data-conflicts", "0");
  await expect(page.locator("[data-save-status]")).toHaveText(
    "Salvo neste navegador",
  );
  const before = await savedObjects(page);

  await list(page).getByRole("button", { name: MIDDLE, exact: true }).click();
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(
    MIDDLE,
  );
  await panel(page)
    .getByRole("radio", { name: /^Para o lado de Cozinha e Sala de estar$/ })
    .click();
  const distance = panel(page).getByRole("textbox", {
    name: /^Distância para mover a parede/,
  });
  await distance.fill("0,10");
  await expect(panel(page)).toContainText("Quarto: 4,00 → 4,10 m");
  await distance.press("Enter");

  const sentence = `${labelOf("cabinet", "Perto")} atravessa a parede entre`;
  await expect(check(page)).toHaveAttribute("data-conflicts", "1");
  await expect(results(page)).toContainText(sentence);
  expect(await savedObjects(page)).toEqual(before);

  await page.getByRole("button", { name: /^Desfazer/ }).click();
  await expect(check(page)).toHaveAttribute("data-conflicts", "0");
  await expect(results(page)).not.toContainText(sentence);

  await page.getByRole("button", { name: /^Refazer/ }).click();
  await expect(check(page)).toHaveAttribute("data-conflicts", "1");
  await expect(results(page)).toContainText(sentence);
});
