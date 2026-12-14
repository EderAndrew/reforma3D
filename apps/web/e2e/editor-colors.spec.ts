import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import {
  imageOfScene,
  instrumentWebGL,
  isSameScene,
  readProbe,
  waitForIdle,
} from "./webgl-probe";

/**
 * Cores em `/visualizacao` (SPEC-004, US-005, FR-090 a FR-093, FR-096, FR-098, EC-38, EC-41, SC-008, SC-021, SC-022), na
 * Fixture F. Pintar nunca muda uma medida, nunca refaz a cena e nunca cria recurso gráfico: a cor dos trechos é
 * reescrita no mesmo vetor.
 */
const region = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const canvas = (page: Page) => region(page, "Casa em 3D").locator("canvas");
const panel = (page: Page) => region(page, "Elemento selecionado");
const list = (page: Page) => region(page, "Elementos da casa");
const undoButton = (page: Page) =>
  page.getByRole("button", { name: /^Desfazer/ });

const MIDDLE = "Parede entre Sala de estar / Cozinha e Quarto / Lavanderia";
const SOUTH = "Parede externa (Sala de estar, Quarto)";

const select = async (page: Page, name: string | RegExp) => {
  await list(page)
    .getByRole("button", { name, exact: typeof name === "string" })
    .first()
    .click();
  await expect(panel(page)).toBeVisible();
};
const picker = (page: Page, legend: string) =>
  panel(page).getByRole("group", { name: legend, exact: true });
const swatch = (page: Page, legend: string, name: string) =>
  picker(page, legend).getByRole("button", {
    name: new RegExp(`^${name},`),
  });
const now = (page: Page, legend: string) =>
  picker(page, legend).getByTestId("color-now");
const side = (room: string) => new RegExp(`^${MIDDLE}, lado: ${room}`);

/** O que a página diz das medidas, sem a seleção: a área útil e a de cada ambiente. */
async function measures(page: Page) {
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  return region(page, "Sobre a casa").innerText();
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
  await waitForIdle(page);
});

test("cada lado de uma parede tem a sua cor, e nenhuma medida muda (E10, SC-008, FR-096)", async ({
  page,
}) => {
  const summary = await measures(page);
  const start = await imageOfScene(canvas(page));

  await select(page, side("Quarto"));
  await expect(now(page, "Cor deste lado")).toHaveText(/Cor padrão/);
  await waitForIdle(page);
  const resources = (await readProbe(page)).resources;
  await swatch(page, "Cor deste lado", "Azul claro").click();
  await expect(now(page, "Cor deste lado")).toContainText(
    "Azul claro, #c3d9e8",
  );
  await expect(swatch(page, "Cor deste lado", "Azul claro")).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await waitForIdle(page);
  const painted = (await readProbe(page)).resources;
  // Nenhum recurso gráfico novo: pintar só reescreve a cor (SC-022).
  expect(painted.created).toEqual(resources.created);
  expect(painted.deleted).toEqual(resources.deleted);
  await select(page, side("Sala de estar"));
  // O outro lado continua no padrão.
  await expect(now(page, "Cor deste lado")).toHaveText(/Cor padrão/);
  await swatch(page, "Cor deste lado", "Pêssego").click();
  await expect(now(page, "Cor deste lado")).toContainText("Pêssego, #f2cdb4");
  await select(page, side("Quarto"));
  await expect(now(page, "Cor deste lado")).toContainText(
    "Azul claro, #c3d9e8",
  );
  await waitForIdle(page);
  expect(await isSameScene(page, start, await imageOfScene(canvas(page)))).toBe(
    false,
  );

  // Nenhuma medida mudou.
  expect(await measures(page)).toBe(summary);

  // Dois passos, desfeitos na ordem inversa: a cena volta a ser a do início.
  await undoButton(page).click();
  await undoButton(page).click();
  await waitForIdle(page);
  expect(await isSameScene(page, start, await imageOfScene(canvas(page)))).toBe(
    true,
  );
  await expect(undoButton(page)).toBeDisabled();
});

test("pintar todas as paredes do ambiente é um só passo, e só atinge o lado dele (FR-093, E10)", async ({
  page,
}) => {
  await select(page, "Quarto");
  const legend = "Pintar todas as paredes";
  await expect(now(page, legend)).toHaveText(/Cor padrão/);
  await swatch(page, legend, "Verde-água").click();
  await expect(now(page, legend)).toContainText("Verde-água, #bfe0d8");
  await expect(
    page.locator('[role="status"]').filter({ hasText: "Cor aplicada." }),
  ).toBeVisible();
  // A lavanderia divide `middle` com o quarto, do mesmo lado: o dela não foi pintado.
  await select(page, side("Lavanderia"));
  await expect(now(page, "Cor deste lado")).toHaveText(/Cor padrão/);
  await select(page, "Quarto");

  await expect(undoButton(page)).toHaveAccessibleName(
    "Desfazer: cor das paredes de Quarto",
  );
  await undoButton(page).click();
  await expect(now(page, legend)).toHaveText(/Cor padrão/);
  await expect(undoButton(page)).toBeDisabled();
});

test("o piso muda na cena e na lista, sem mudar a área (FR-092)", async ({
  page,
}) => {
  const before = await measures(page);
  const start = await imageOfScene(canvas(page));
  await select(page, "Quarto");
  await swatch(page, "Cor do piso", "Madeira clara").click();
  await expect(now(page, "Cor do piso")).toContainText(
    "Madeira clara, #dcbf9c",
  );
  await waitForIdle(page);
  expect(await isSameScene(page, start, await imageOfScene(canvas(page)))).toBe(
    false,
  );
  expect(await measures(page)).toBe(before);
  // A amostra da lista de ambientes tem a mesma cor do piso.
  await expect(
    region(page, "Sobre a casa")
      .getByRole("listitem")
      .filter({ hasText: "Quarto" })
      .locator("rect"),
  ).toHaveAttribute("fill", "#dcbf9c");
});

test("o lado de fora também é pintado, e restaurar volta ao padrão (FR-090, FR-091)", async ({
  page,
}) => {
  const start = await imageOfScene(canvas(page));
  await select(page, `${SOUTH}, lado de fora`);
  const restore = picker(page, "Cor deste lado").getByRole("button", {
    name: "Restaurar a cor padrão",
  });
  await expect(restore).toBeDisabled();
  await swatch(page, "Cor deste lado", "Cinza claro").click();
  await expect(restore).toBeEnabled();
  await waitForIdle(page);
  expect(await isSameScene(page, start, await imageOfScene(canvas(page)))).toBe(
    false,
  );
  await restore.click();
  await expect(now(page, "Cor deste lado")).toHaveText(/Cor padrão/);
  // Sem a seleção, que também aparece na imagem.
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  await waitForIdle(page);
  expect(await isSameScene(page, start, await imageOfScene(canvas(page)))).toBe(
    true,
  );
  // Pintar e restaurar são dois passos, e voltar um deles traz a cor de volta.
  await undoButton(page).click();
  await select(page, `${SOUTH}, lado de fora`);
  await expect(now(page, "Cor deste lado")).toContainText(
    "Cinza claro, #cfd3d0",
  );
});

test("uma parede inteira e uma abertura não têm seletor de cor", async ({
  page,
}) => {
  await select(page, new RegExp(`^${MIDDLE}$`));
  await expect(panel(page).getByRole("group")).toHaveCount(0);
  await select(page, "Porta entre Sala de estar e Quarto");
  await expect(panel(page).getByRole("group")).toHaveCount(0);
});

test("o código em texto: aceita maiúsculas e espaços, e recusa o resto sem mudar nada (SEC-005)", async ({
  page,
}) => {
  await select(page, "Quarto");
  const code = picker(page, "Cor do piso").getByRole("textbox", {
    name: "Código da cor",
  });
  await code.fill("azul");
  await code.press("Enter");
  await expect(picker(page, "Cor do piso").getByRole("alert")).toHaveText(
    "Use um código como #c3d9e8. Nada foi alterado.",
  );
  await expect(code).toHaveAttribute("aria-invalid", "true");
  await expect(undoButton(page)).toBeDisabled();

  await code.fill("  #C3D9E8 ");
  await code.press("Enter");
  await expect(now(page, "Cor do piso")).toContainText("Azul claro, #c3d9e8");
  await expect(code).toHaveValue("");
});

test("o arraste da cor própria mostra a prévia só na cena, e o fim dele é um passo (EC-41)", async ({
  page,
}) => {
  await select(page, "Quarto");
  const start = await imageOfScene(canvas(page));
  const input = picker(page, "Cor do piso").getByLabel("Cor própria");
  const drag = (value: string) =>
    input.evaluate((element: HTMLInputElement, next) => {
      // Pelo método da classe: o React não vê quem troca o valor direto no elemento.
      const descriptor = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      );
      // eslint-disable-next-line @typescript-eslint/unbound-method -- chamado com `Reflect.apply`, sobre o elemento
      Reflect.apply(descriptor?.set ?? (() => undefined), element, [next]);
      element.dispatchEvent(new Event("input", { bubbles: true }));
    }, value);

  // Vários movimentos, nenhum passo.
  for (const color of ["#112233", "#445566", "#778899"]) await drag(color);
  await waitForIdle(page);
  expect(await isSameScene(page, start, await imageOfScene(canvas(page)))).toBe(
    false,
  );
  await expect(undoButton(page)).toBeDisabled();
  await expect(now(page, "Cor do piso")).toHaveText(/Cor padrão/);

  // Soltar: uma só alteração, com a última cor.
  await input.evaluate((element) => {
    element.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await expect(now(page, "Cor do piso")).toContainText("#778899");
  await undoButton(page).click();
  await expect(undoButton(page)).toBeDisabled();
  await expect(now(page, "Cor do piso")).toHaveText(/Cor padrão/);
  await waitForIdle(page);
  expect(await isSameScene(page, start, await imageOfScene(canvas(page)))).toBe(
    true,
  );
});

test("pintar e restaurar muitas vezes não cria recursos gráficos (SC-022, FR-083)", async ({
  page,
}) => {
  await select(page, "Quarto");
  await waitForIdle(page);
  const start = (await readProbe(page)).resources;
  for (let round = 0; round < 6; round += 1) {
    await swatch(page, "Pintar todas as paredes", "Lilás").click();
    await swatch(page, "Cor do piso", "Palha").click();
    await picker(page, "Pintar todas as paredes")
      .getByRole("button", { name: "Restaurar a cor padrão" })
      .click();
    await picker(page, "Cor do piso")
      .getByRole("button", { name: "Restaurar a cor padrão" })
      .click();
  }
  await waitForIdle(page);
  const end = (await readProbe(page)).resources;
  expect(end.created).toEqual(start.created);
  expect(end.deleted).toEqual(start.deleted);
  expect(end.inUse).toEqual(start.inUse);
});
