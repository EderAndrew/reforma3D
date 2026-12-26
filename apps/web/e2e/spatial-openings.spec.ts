import type { FurnitureTypeId } from "@repo/furniture/catalog";
import { objectAt } from "@repo/spatial-validation/fixtures";
import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { houseText, openHouseFile, region } from "./spatial-house";
import { instrumentWebGL, waitForIdle } from "./webgl-probe";

/**
 * Vãos ocupados (SPEC-006, US-003, cenários 1 a 4; EC-41). A casa é a de referência: a porta do quarto e a passagem da
 * lavanderia ficam na parede do meio, em x = 5,90 a 6,00 m.
 */
const list = (page: Page) => region(page, "Elementos da casa");
const panel = (page: Page) => region(page, "Elemento selecionado");
const check = (page: Page) => region(page, "Conferência do espaço");
const results = (page: Page) => region(page, "Resultados da conferência");

const METER = "\u00a0m";
const DOOR = "Porta entre Sala de estar e Quarto";
const PASSAGE = "a passagem entre Cozinha e Lavanderia";

const piece = (
  id: string,
  type: FurnitureTypeId,
  name: string,
  at: [number, number],
  size?: [number, number, number],
  rotation = 0,
) => ({
  ...objectAt({ id, type, at, rotation, ...(size && { size }) }),
  name,
});

async function start(page: Page, objects: readonly unknown[]) {
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(region(page, "Casa em 3D").locator("canvas")).toBeVisible({
    timeout: 15_000,
  });
  await waitForIdle(page);
  await openHouseFile(page, houseText(objects));
}

test("uma cômoda que ocupa parte da porta diz a largura livre, e o móvel pode ser selecionado (US-003, cenário 1)", async ({
  page,
}) => {
  await start(page, [
    piece("a", "dresser", "Porta", [5950, 1050], [1000, 500, 850], 180),
  ]);
  await expect(check(page)).toHaveAttribute("data-conflicts", "1");
  await expect(results(page)).toContainText("Portas e passagens ocupadas: 1");

  const sentence = `A porta entre Sala de estar e Quarto está ocupada em parte. Largura livre: 0,30${METER}.`;
  await results(page).getByRole("button", { name: sentence }).click();
  await expect(
    results(page).getByRole("button", {
      name: 'Selecionar Cômoda "Porta"',
    }),
  ).toBeVisible();
  // A porta também tem o próprio controle (FR-133).
  await results(page)
    .getByRole("button", {
      name: "Selecionar porta entre Sala de estar e Quarto",
    })
    .click();
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(DOOR);
});

test("dois móveis que fecham a passagem dão um resultado só, por inteiro (US-003, cenário 2)", async ({
  page,
}) => {
  const table: [number, number, number] = [1000, 450, 400];
  await start(page, [
    piece("a", "coffee-table", "Um", [5950, 4225], table),
    piece("b", "coffee-table", "Dois", [5950, 4675], table),
  ]);
  await expect(check(page)).toHaveAttribute("data-conflicts", "1");
  await expect(
    results(page).getByRole("button", {
      name: `${PASSAGE.replace("a ", "A ")} está ocupada por inteiro.`,
    }),
  ).toHaveCount(1);
  await results(page)
    .getByRole("button", { name: /ocupada por inteiro/ })
    .click();
  await expect(
    results(page).getByRole("button", { name: /^Selecionar Mesa de centro / }),
  ).toHaveCount(2);
});

test("um tapete no chão atravessando a passagem é só uma informação (US-003, cenário 3)", async ({
  page,
}) => {
  await start(page, [
    piece("a", "rug", "Soleira", [5950, 4450], [2000, 800, 10]),
  ]);
  await expect(check(page)).toHaveAttribute("data-conflicts", "0");
  await expect(check(page)).toHaveAttribute("data-attentions", "0");
  await results(page)
    .getByText(/^Informações: 1$/)
    .click();
  await expect(results(page)).toContainText(
    `Tapete "Soleira" está na passagem entre Cozinha e Lavanderia.`,
  );
  await expect(results(page)).not.toContainText("ocupada");
});

test("um sofá sob o peitoril não ocupa a janela, e um armário sobre ele ocupa (US-003, cenário 4)", async ({
  page,
}) => {
  await start(page, [piece("a", "sofa", "Baixo", [4000, 450])]);
  await expect(check(page)).toHaveAttribute("data-conflicts", "0");
  await expect(results(page)).not.toContainText("anela");

  const cabinet = {
    ...objectAt({
      id: "b",
      type: "cabinet",
      at: [4000, 225],
      rotation: 180,
      elevation: 900,
    }),
    name: "Alto",
  };
  await openHouseFile(page, houseText([cabinet]));
  await expect(results(page)).toContainText(
    'Armário "Alto" ocupa parte da janela em Sala de estar.',
  );
  await expect(check(page)).toHaveAttribute("data-attentions", "1");
});

test("mover a porta para cima de um móvel troca o conflito com a parede pelo vão ocupado, sem mover o móvel (EC-41)", async ({
  page,
}) => {
  await start(page, [
    piece("a", "cabinet", "Na parede", [5950, 2400], undefined, 90),
  ]);
  const wall = 'Armário "Na parede" atravessa a parede';
  await expect(results(page)).toContainText(wall);

  // A porta aparece na lista de cada um dos dois ambientes.
  await list(page)
    .getByRole("button", { name: DOOR, exact: true })
    .first()
    .click();
  const gap = panel(page).getByRole("textbox", {
    name: /^Distância até o canto com .*, medida de entrada, em metros$/,
  });
  await gap.fill("2,00");
  await gap.press("Enter");

  await expect(results(page)).toContainText(
    "A porta entre Sala de estar e Quarto está ocupada por inteiro.",
  );
  await expect(results(page)).not.toContainText(wall);
  await expect(check(page)).toHaveAttribute("data-conflicts", "1");
});
