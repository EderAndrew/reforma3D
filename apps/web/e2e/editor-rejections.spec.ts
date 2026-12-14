import type { Locator, Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import {
  imageOfScene,
  instrumentWebGL,
  isSameScene,
  readProbe,
  waitForIdle,
} from "./webgl-probe";

/**
 * Recusas em `/visualizacao` (SPEC-004, US-004, FR-051, FR-056, SC-005), na Fixture F. Cada recusa é feita pela tela, e
 * depois dela a casa, a cena e o console têm de ser os mesmos. Os textos esperados são os de `contracts/ui-editor.md`
 * § Motivos de recusa. "Igual" quer dizer que nenhuma mudança foi anunciada, que os valores da casa
 * continuam os de antes e que o histórico não ganhou um passo: sem alterações antes, "Desfazer" segue desabilitado.
 */
const region = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const canvas = (page: Page) => region(page, "Casa em 3D").locator("canvas");
const panel = (page: Page) => region(page, "Elemento selecionado");
const list = (page: Page) => region(page, "Elementos da casa");
const item = (page: Page, name: string) =>
  list(page).getByRole("button", { name, exact: true }).first();

const SOUTH = "Parede externa (Sala de estar, Quarto)";
const MIDDLE = "Parede entre Sala de estar / Cozinha e Quarto / Lavanderia";
const BATH_DOOR = "Porta entre Banheiro e Quarto";
const NBSP = "\u00a0";
const NOTHING_CHANGED = "Nada foi alterado.";

const select = async (page: Page, name: string) => {
  await item(page, name).click();
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(name);
};

const field = (page: Page, label: string) =>
  panel(page).getByRole("textbox", { name: new RegExp(`^${label},`) });

const announced = (page: Page) => page.locator('[role="status"]');

/** Avisos do console. A fixture já cobre os erros. Os da carga da página não são da recusa, por isso se compara com o antes. */
const consoleNoise: string[] = [];

test.beforeEach(async ({ page }) => {
  consoleNoise.length = 0;
  page.on("console", (message) => {
    if (message.type() === "warning") consoleNoise.push(message.text());
  });
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
  await waitForIdle(page);
});

/** Digita, tenta aplicar, e confere a recusa e que nada mudou: valor, cena, geometria e anúncios. */
async function expectRefusal(
  page: Page,
  input: Locator,
  text: string,
  expected: string | RegExp,
  /** O campo de largura mostra a ponta parada na cena enquanto tem valor pendente (FR-063): o desenho só volta a ser comparado depois de descartar. */
  hasGuide = false,
) {
  const before = await imageOfScene(canvas(page));
  const buffers = (await readProbe(page)).resources.deleted.Buffer;
  const noiseBefore = [...consoleNoise];
  await input.fill(text);
  await input.press("Enter");

  const alert = panel(page).getByRole("alert");
  await expect(alert).toHaveText(expected);
  await expect(alert).toContainText(NOTHING_CHANGED);
  // A recusa fica ligada ao campo, que a anuncia como inválido, e o valor digitado fica.
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(input).toHaveAttribute(
    "aria-describedby",
    new RegExp((await alert.getAttribute("id")) ?? ""),
  );
  await expect(input).toHaveValue(text);

  await waitForIdle(page);
  if (!hasGuide)
    expect(
      await isSameScene(page, before, await imageOfScene(canvas(page))),
    ).toBe(true);
  expect((await readProbe(page)).resources.deleted.Buffer).toBe(buffers);
  await expect(
    announced(page).filter({ hasText: "Mudança aplicada." }),
  ).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Desfazer" })).toBeDisabled();
  expect(consoleNoise).toEqual(noiseBefore);
}

test("altura de `south` para 2,00: a porta não cabe, e a casa fica como estava (E5, FR-056)", async ({
  page,
}) => {
  await select(page, SOUTH);
  const height = field(page, "Altura");
  await expect(height).toHaveValue("2,70");
  await expectRefusal(
    page,
    height,
    "2,00",
    new RegExp(`não cabe: a parede tem 2,00${NBSP}m\\. Nada foi alterado\\.$`),
  );
  // O alerta não cita código nem identificador.
  await expect(panel(page).getByRole("alert")).not.toHaveText(
    /\b[a-z]+\.[a-z_]+\b|\bsouth\b/,
  );

  // Esc descarta o valor digitado, e a casa continua com a altura de antes.
  await height.press("Escape");
  await expect(height).toHaveValue("2,70");
  await expect(panel(page).getByRole("alert")).toHaveCount(0);
  await select(page, MIDDLE);
  await select(page, SOUTH);
  await expect(field(page, "Altura")).toHaveValue("2,70");
});

test("porta larga demais: o motivo cita a porta e o comprimento da parede (E5)", async ({
  page,
}) => {
  await select(page, BATH_DOOR);
  const width = field(page, "Largura");
  const current = await width.inputValue();
  await waitForIdle(page);
  const before = await imageOfScene(canvas(page));
  await expectRefusal(
    page,
    width,
    "2,00",
    new RegExp(
      `^${BATH_DOOR} não cabe: a parede tem 4,125${NBSP}m\\. Nada foi alterado\\.$`,
    ),
    true,
  );
  await width.press("Escape");
  await expect(width).toHaveValue(current);
  // A ponta parada também aparece enquanto o campo tem o foco (FR-063).
  await width.blur();
  await waitForIdle(page);
  expect(
    await isSameScene(page, before, await imageOfScene(canvas(page))),
  ).toBe(true);
});

test("entradas inválidas: o texto fica no campo, com o motivo, e a casa não muda (EC-14 a EC-17)", async ({
  page,
}) => {
  await select(page, MIDDLE);
  const height = field(page, "Altura");
  for (const text of ["", "abc", "-1", "2e3", "2,7501", "1.234,5"])
    await expectRefusal(
      page,
      height,
      text,
      `Digite só números, como 2,75, com até 3 casas. ${NOTHING_CHANGED}`,
    );
  await expectRefusal(
    page,
    height,
    "0,05",
    `Use um valor entre 0,10${NBSP}m e 10,00${NBSP}m. ${NOTHING_CHANGED}`,
  );
  await height.press("Escape");
  await expect(height).toHaveValue("2,70");
});

test("a recusa é anunciada uma vez, e some quando o valor muda", async ({
  page,
}) => {
  await select(page, MIDDLE);
  const height = field(page, "Altura");
  await height.fill("abc");
  await height.press("Enter");
  const alert = panel(page).getByRole("alert");
  await expect(alert).toHaveCount(1);
  await expect(alert).toBeVisible();

  // Digitar de novo tira o motivo antigo: ele já não fala do que está no campo.
  await height.fill("2,8");
  await expect(alert).toHaveCount(0);
  await expect(height).not.toHaveAttribute("aria-invalid", "true");
});
