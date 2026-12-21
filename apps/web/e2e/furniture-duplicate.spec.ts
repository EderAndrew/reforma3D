import { openHouse } from "@repo/editor/house";
import { writeHouse } from "@repo/editor/house-file";
import { atLimit, furnishedHouse } from "@repo/furniture/fixtures";
import type { FurnitureObject } from "@repo/furniture/object";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { instrumentWebGL, waitForIdle } from "./webgl-probe";

/**
 * Duplicar um objeto em `/visualizacao` (SPEC-005, US-009 parte 2, FR-120, FR-121, EC-08, EC-53). A posição da cópia
 * (à direita, a 10 cm, em 0° e em 90°) é provada por `duplicate-object.test.ts` e pelos testes do domínio: a tela não
 * mostra coordenadas, e por isso aqui se confere o que a pessoa vê e ouve: a cópia, o nome, a seleção, o anúncio, o
 * passo do histórico, as medidas e o giro iguais, a independência e as recusas.
 */
const region = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const canvas = (page: Page) => region(page, "Casa em 3D").locator("canvas");
const panel = (page: Page) => region(page, "Elemento selecionado");
const list = (page: Page) => region(page, "Elementos da casa");
const undo = (page: Page) => page.getByRole("button", { name: /^Desfazer/ });
const announced = (page: Page, text: string | RegExp) =>
  page.getByRole("status").filter({ hasText: text });
const title = (page: Page) => panel(page).getByRole("heading", { level: 3 });
const duplicateButton = (page: Page) =>
  panel(page).getByRole("button", { name: /^Duplicar/ });
const field = (page: Page, label: string) =>
  panel(page).getByRole("textbox", { name: new RegExp(`^${label}`) });
const rotation = (page: Page) =>
  panel(page).getByRole("textbox", { name: "Giro em graus", exact: true });
const swatch = (page: Page, name: string) =>
  panel(page).getByRole("button", { name: new RegExp(`^${name},`) });
const currentColor = (page: Page) => panel(page).getByTestId("color-now");

function textOf(objects: readonly FurnitureObject[]): string {
  const opened = openHouse(
    JSON.parse(JSON.stringify(referenceHouse.project)),
    undefined,
    objects,
  );
  if (!opened.ok) throw new Error(opened.reason);
  const written = writeHouse(opened.house);
  if (!written.ok) throw new Error("a casa não foi escrita");
  return written.text;
}

async function openFile(page: Page, objects: readonly FurnitureObject[]) {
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
    buffer: Buffer.from(textOf(objects), "utf8"),
  });
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Substituir" }).click();
  await expect(dialog).toHaveCount(0);
  await waitForIdle(page);
}

/** Escolhe pela lista, só com o teclado: o foco fica no botão da lista. */
async function selectFromList(page: Page, text: string) {
  const button = list(page).getByRole("button", { name: text, exact: true });
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(title(page)).toHaveText(text);
}

const furnished = furnishedHouse.objects.map(({ object }) => object);

test.beforeEach(async ({ page }) => {
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
  await waitForIdle(page);
});

test("duplicar o sofá cria 'Sofá 2', selecionado, anunciado, com as mesmas medidas e em um só passo (US-009 cenário 1, FR-120)", async ({
  page,
}) => {
  await openFile(page, furnished);
  await selectFromList(page, "Sofá");
  const [width, depth, height] = await Promise.all(
    ["Largura", "Profundidade", "Altura"].map((label) =>
      field(page, label).first().inputValue(),
    ),
  );
  const turn = await rotation(page).inputValue();

  await duplicateButton(page).click();
  await expect(title(page)).toHaveText("Sofá 2");
  await expect(announced(page, "Cópia criada: Sofá 2")).toHaveCount(1);
  // O painel do original saiu da tela: o foco vai para o título da cópia, e não se perde.
  await expect(title(page)).toBeFocused();
  await expect(undo(page)).toHaveAttribute(
    "title",
    "Desfazer: duplicar Sofá 2",
  );
  await expect(field(page, "Largura").first()).toHaveValue(width ?? "");
  await expect(field(page, "Profundidade").first()).toHaveValue(depth ?? "");
  await expect(field(page, "Altura").first()).toHaveValue(height ?? "");
  await expect(rotation(page)).toHaveValue(turn);
  await expect(list(page).getByRole("button", { name: /^Sofá 2/ })).toHaveCount(
    1,
  );

  // Um só passo: desfazer tira a cópia e deixa o original.
  await undo(page).click();
  await expect(list(page).getByRole("button", { name: /^Sofá 2/ })).toHaveCount(
    0,
  );
  await expect(
    list(page).getByRole("button", { name: "Sofá", exact: true }),
  ).toHaveCount(1);
});

test("duplicar um objeto girado em 90° mantém o giro, e a cópia pode ser duplicada de novo (US-009, EC-08)", async ({
  page,
}) => {
  const [first, ...others] = furnished;
  if (!first) throw new Error("sem objeto");
  await openFile(page, [{ ...first, rotationDeg: 90 }, ...others]);
  await selectFromList(page, first.name);
  await expect(rotation(page)).toHaveValue("90");
  await duplicateButton(page).click();
  await expect(title(page)).toHaveText(`${first.name} 2`);
  await expect(rotation(page)).toHaveValue("90");
  await duplicateButton(page).click();
  await expect(title(page)).toHaveText(`${first.name} 3`);
  await expect(rotation(page)).toHaveValue("90");
});

test("a cópia é independente: pintar a cópia não muda o original (US-009 cenário 2, FR-121)", async ({
  page,
}) => {
  await openFile(page, furnished);
  await selectFromList(page, "Sofá");
  await duplicateButton(page).click();
  await expect(title(page)).toHaveText("Sofá 2");
  await swatch(page, "Terracota").click();
  await expect(currentColor(page)).toContainText("Terracota");

  await selectFromList(page, "Sofá");
  await expect(currentColor(page)).toContainText("Cor padrão do tipo");
});

test("no limite de objetos a duplicação é recusada com o motivo, e editar continua (EC-08)", async ({
  page,
}) => {
  await openFile(
    page,
    atLimit.objects.map(({ object }) => object),
  );
  const first = list(page).getByRole("button", { name: /^Sofá/ }).first();
  await first.focus();
  await page.keyboard.press("Enter");
  await expect(title(page)).toBeVisible();
  const name = await title(page).textContent();
  await duplicateButton(page).click();
  await expect(announced(page, /A casa já tem 200 objetos/)).toHaveCount(1);
  await expect(panel(page).getByRole("alert")).toContainText(
    "A casa já tem 200 objetos",
  );
  await expect(title(page)).toHaveText(name ?? "");
  await expect(undo(page)).toBeDisabled();
  // Editar continua: um giro é aplicado e entra no histórico.
  await rotation(page).fill("45");
  await rotation(page).press("Enter");
  await expect(undo(page)).toBeEnabled();
});

test("a cópia que sairia do envelope técnico é recusada, sem procurar outra posição (EC-53)", async ({
  page,
}) => {
  const [first] = furnished;
  if (!first) throw new Error("sem objeto");
  await openFile(page, [
    { ...first, position: { xMm: 99_000, yMm: 0 }, rotationDeg: 0 },
  ]);
  await selectFromList(page, first.name);
  await duplicateButton(page).click();
  await expect(
    announced(page, "O objeto ficaria longe demais da casa."),
  ).toHaveCount(1);
  await expect(panel(page).getByRole("alert")).toHaveText(
    "O objeto ficaria longe demais da casa. Nada foi alterado.",
  );
  await expect(title(page)).toHaveText(first.name);
  await expect(list(page).getByRole("button", { name: /^Sofá 2/ })).toHaveCount(
    0,
  );
});
