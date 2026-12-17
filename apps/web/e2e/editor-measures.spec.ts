import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";

import { forbiddenWordsIn } from "../features/house-viewer/review-texts";

import { expect, test } from "./fixtures";
import {
  imageOfScene,
  instrumentWebGL,
  isSameScene,
  readProbe,
  waitForIdle,
} from "./webgl-probe";

/**
 * Mudar medidas em `/visualizacao` (SPEC-004, US-003, SC-009, SC-022, SC-026, SC-028, V7, V8, V9, V20), na Fixture F. O que
 * mudou é lido na tela, como a pessoa lê: a aplicação não expõe nada para os testes. Os valores esperados são os de
 * `contracts/fixtures.md` (E6 e E12), feitos à mão. Desfazer pela tela é de `editor-history.spec.ts` (T057).
 */
const region = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const canvas = (page: Page) => region(page, "Casa em 3D").locator("canvas");
const panel = (page: Page) => region(page, "Elemento selecionado");
const list = (page: Page) => region(page, "Elementos da casa");
const item = (page: Page, name: string) =>
  list(page).getByRole("button", { name, exact: true }).first();
const mode = (page: Page, name: string) =>
  page.getByRole("radio", { name }).click();

const SOUTH = "Parede externa (Sala de estar, Quarto)";
const EAST = "Parede externa (Quarto, Banheiro)";
const MIDDLE = "Parede entre Sala de estar / Cozinha e Quarto / Lavanderia";
const BEDROOM_DOOR = "Porta entre Sala de estar e Quarto";
const NBSP = " ";

const select = async (page: Page, name: string) => {
  await item(page, name).click();
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(name);
};

const field = (page: Page, label: string) =>
  panel(page).getByRole("textbox", { name: new RegExp(`^${label},`) });

/** O texto que um leitor de tela ouve depois de aplicar. */
const announced = (page: Page) => page.locator('[role="status"]');

const type = async (input: Locator, text: string) => {
  await input.fill(text);
};

const areaOf = async (page: Page, room: string) => {
  await select(page, room);
  return panel(page)
    .getByRole("term")
    .filter({ hasText: /^Área útil,/ })
    .locator("xpath=..")
    .getByRole("definition")
    .first();
};

test.beforeEach(async ({ page }) => {
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
  await waitForIdle(page);
});

test("altura de `middle` para 3,00: o valor, a origem e a situação mudam, e o anúncio diz o que ficou (E6)", async ({
  page,
}) => {
  await select(page, MIDDLE);
  const height = field(page, "Altura");
  await expect(height).toHaveValue("2,70");
  await type(height, "3,00");
  await height.press("Enter");

  await expect(height).toHaveValue("3,00");
  await expect(panel(page)).toContainText(
    "Informada no projeto · não revisada",
  );
  await expect(
    announced(page).filter({ hasText: "Mudança aplicada." }),
  ).toHaveText("Mudança aplicada. Esta medida ainda não foi revisada.");
  // As áreas úteis ficam as mesmas (E6).
  await expect(await areaOf(page, "Quarto")).toHaveText(`14,00${NBSP}m²`);
  // O valor fica na casa: voltar ao elemento o mostra.
  await select(page, MIDDLE);
  await expect(field(page, "Altura")).toHaveValue("3,00");
});

test("espessura de `middle` para 0,15: as áreas mudam, e a cota passa a divergir (E6)", async ({
  page,
}) => {
  await select(page, MIDDLE);
  await type(field(page, "Espessura"), "0,15");
  await field(page, "Espessura").press("Enter");
  await expect(
    announced(page).filter({ hasText: "Mudança aplicada." }),
  ).toHaveText(
    `Mudança aplicada. A área útil mudou em: Quarto; Cozinha; Lavanderia; Sala de estar. Esta medida ainda não foi revisada. Quarto agora difere do desenho em 0,025${NBSP}m.`,
  );
  await expect(await areaOf(page, "Quarto")).toHaveText(`13,91${NBSP}m²`);
  await expect(await areaOf(page, "Cozinha")).toHaveText(`13,51${NBSP}m²`);
  await expect(await areaOf(page, "Lavanderia")).toHaveText(`4,69${NBSP}m²`);
});

test("largura da porta para 0,90: a posição não muda, e o aviso diz qual ponta fica parada (E6, FR-063)", async ({
  page,
}) => {
  await select(page, BEDROOM_DOOR);
  const position = panel(page).getByRole("textbox", {
    name: /^Distância até o canto com .*, medida de entrada, em metros$/,
  });
  await expect(position).toHaveValue("0,50");
  const width = field(page, "Largura");
  await expect(width).toHaveValue("0,80");
  await expect(panel(page)).toContainText(
    /A ponta perto do canto com .* fica parada\. A abertura cresce para o outro lado\./,
  );
  await type(width, "0,90");
  await width.press("Enter");
  await expect(width).toHaveValue("0,90");
  await expect(position).toHaveValue("0,50");
  await expect(
    panel(page)
      .getByRole("term")
      .filter({ hasText: /^Área do vão,/ })
      .locator("xpath=..")
      .getByRole("definition")
      .first(),
  ).toHaveText(`1,89${NBSP}m²`);
});

test("a ponta que fica parada e o sentido de crescimento aparecem na cena enquanto o campo está em uso (FR-063)", async ({
  page,
}) => {
  await select(page, BEDROOM_DOOR);
  await waitForIdle(page);
  const plain = await imageOfScene(canvas(page));
  const width = field(page, "Largura");
  await width.focus();
  await waitForIdle(page);
  const guided = await imageOfScene(canvas(page));
  expect(await isSameScene(page, plain, guided)).toBe(false);
  // Também com um valor digitado, mesmo sem o foco.
  await type(width, "0,90");
  await panel(page).getByRole("heading", { level: 3 }).click();
  await waitForIdle(page);
  expect(await isSameScene(page, plain, await imageOfScene(canvas(page)))).toBe(
    false,
  );
  // Descartar o valor e sair do campo tira o guia.
  await width.focus();
  await width.press("Escape");
  await panel(page).getByRole("heading", { level: 3 }).click();
  await waitForIdle(page);
  expect(await isSameScene(page, plain, await imageOfScene(canvas(page)))).toBe(
    true,
  );
});

test("a cota do quarto para 4,05 com 3,975 no desenho: o aviso principal continua, e nenhuma parede se move (V9)", async ({
  page,
}) => {
  await select(page, MIDDLE);
  await type(field(page, "Espessura"), "0,15");
  await field(page, "Espessura").press("Enter");
  await expect(field(page, "Espessura")).toHaveValue("0,15");

  await panel(page).getByRole("button", { name: "Limpar seleção" }).click();
  await expect(panel(page)).toHaveCount(0);
  const measures = region(page, "Medidas");
  await expect(measures).toContainText("Há medidas que diferem do desenho");
  await expect(measures).toContainText(
    `Quarto: a medida informada (4,00${NBSP}m) difere do desenho (3,975${NBSP}m) em 0,025${NBSP}m. Pode ser uma mudança em teste ou uma medida a corrigir. Revisada.`,
  );
  await measures.getByText("Ver 1 medida informada").click();
  await expect(measures).toContainText(`Medida no desenho3,975${NBSP}m`);
  const dimension = measures.getByRole("textbox", {
    name: /^Medida informada,/,
  });
  await expect(dimension).toHaveValue("4,00");
  await type(dimension, "4,05");
  await dimension.press("Enter");

  await expect(dimension).toHaveValue("4,05");
  await expect(measures).toContainText("Há medidas que diferem do desenho");
  await expect(measures).toContainText(`Diferença0,075${NBSP}m`);
  await expect(measures).toContainText("a corrigir. Ainda não revisada.");
  await expect(measures).toContainText("Informada no projeto · não revisada");
  await expect(
    announced(page).filter({ hasText: "Mudança aplicada." }),
  ).toHaveText(
    // A cota já divergia (3,975 no desenho): o anúncio só diz o que passou a divergir.
    "Mudança aplicada. Esta medida ainda não foi revisada.",
  );
  // Nenhuma parede se moveu: a espessura é a de antes, e a área do quarto também.
  await select(page, MIDDLE);
  await expect(field(page, "Espessura")).toHaveValue("0,15");
  await expect(await areaOf(page, "Quarto")).toHaveText(`13,91${NBSP}m²`);
});

test("marcar como revisada só muda a situação (FR-071, FR-076)", async ({
  page,
}) => {
  await select(page, MIDDLE);
  const review = panel(page).getByRole("button", {
    name: "Marcar como revisada",
  });
  // A casa de referência já está revisada: não há o que marcar.
  await expect(review).toHaveCount(0);
  await type(field(page, "Altura"), "3,00");
  await field(page, "Altura").press("Enter");
  await expect(review).toHaveCount(1);
  // O botão não é o que faz a mudança valer, e a tela diz isso (SC-031).
  await expect(review).toHaveAccessibleDescription(
    "Este valor já está aplicado na casa. O botão só registra que ele foi revisado. Não substitui medir no local.",
  );
  await review.click();
  await expect(panel(page)).toContainText("Informada no projeto · revisada");
  await expect(review).toHaveCount(0);
  await expect(field(page, "Altura")).toHaveValue("3,00");
  await expect(
    announced(page).filter({ hasText: "marcada como revisada" }),
  ).toHaveText("Medida marcada como revisada.");
});

test("valor digitado e não aplicado: aplicar, descartar ou continuar editando, e passar a outro campo não pergunta (V8, FR-059)", async ({
  page,
}) => {
  await select(page, MIDDLE);
  const height = field(page, "Altura");
  await type(height, "2,80");
  // Outro campo do mesmo elemento, e a câmera: nenhum pergunta.
  await field(page, "Espessura").focus();
  await page
    .getByRole("button", { name: /Aproximar/ })
    .first()
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // Continuar editando: a seleção e o valor ficam.
  await item(page, SOUTH).click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("heading", { name: "Aplicar a mudança?" }),
  ).toBeVisible();
  await expect(dialog).toContainText(
    /Você digitou 2,80 m em Altura, .+, e ainda não aplicou\./,
  );
  const keep = dialog.getByRole("button", { name: "Continuar editando" });
  // O foco começa na escolha que não perde nada.
  await expect(keep).toBeFocused();
  await keep.click();
  await expect(dialog).toHaveCount(0);
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(
    MIDDLE,
  );
  await expect(height).toHaveValue("2,80");

  // `Esc` fecha sem escolher: é continuar editando.
  await item(page, SOUTH).click();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(height).toHaveValue("2,80");

  // Descartar: a ação acontece, e o valor se perde.
  await item(page, SOUTH).click();
  await dialog.getByRole("button", { name: "Descartar" }).click();
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(
    SOUTH,
  );
  await select(page, MIDDLE);
  await expect(field(page, "Altura")).toHaveValue("2,70");

  // Aplicar: o valor entra, e a ação acontece.
  await type(field(page, "Altura"), "2,80");
  await item(page, SOUTH).click();
  await dialog.getByRole("button", { name: "Aplicar" }).click();
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(
    SOUTH,
  );
  await select(page, MIDDLE);
  await expect(field(page, "Altura")).toHaveValue("2,80");
});

test("aplicar pelo aviso um valor que a casa recusa: a ação não acontece, e o valor fica com o motivo (V8)", async ({
  page,
}) => {
  await select(page, SOUTH);
  await type(field(page, "Altura"), "2,00");
  await item(page, EAST).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Aplicar" })
    .click();
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(
    SOUTH,
  );
  await expect(field(page, "Altura")).toHaveValue("2,00");
  await expect(panel(page).getByRole("alert")).toBeVisible();
  await expect(panel(page).getByRole("alert")).not.toHaveText("");
  await expect(field(page, "Altura")).toBeFocused();
});

test("uma entrada inválida fica no campo, com o motivo, sem mudar a casa (EC-14 a EC-17)", async ({
  page,
}) => {
  await select(page, MIDDLE);
  const height = field(page, "Altura");
  for (const text of ["", "abc", "-1", "2e3", "2,7501", "1.234,5"]) {
    await type(height, text);
    await height.press("Enter");
    await expect(panel(page).getByRole("alert")).toHaveText(
      "Digite só números, como 2,75, com até 3 casas. Nada foi alterado.",
    );
    await expect(height).toHaveValue(text);
    await expect(height).toHaveAttribute("aria-invalid", "true");
  }
  await type(height, "0,05");
  await height.press("Enter");
  await expect(panel(page).getByRole("alert")).toHaveText(
    `Use um valor entre 0,10${NBSP}m e 10,00${NBSP}m. Nada foi alterado.`,
  );
  // Esc no campo descarta o que foi digitado.
  await height.press("Escape");
  await expect(height).toHaveValue("2,70");
  await expect(panel(page).getByRole("alert")).toHaveCount(0);
});

test("altura em todas as paredes: um passo, com o resumo antes e o motivo quando não cabe (E12, SC-028)", async ({
  page,
}) => {
  await select(page, MIDDLE);
  const all = panel(page).getByRole("button", {
    name: "Aplicar esta altura a todas as paredes",
  });
  // Com o valor de hoje, nada mudaria.
  await expect(all).toBeDisabled();
  await expect(panel(page)).toContainText(
    `Todas as paredes já têm 2,70${NBSP}m.`,
  );

  await type(field(page, "Altura"), "xyz");
  await expect(all).toBeDisabled();
  await expect(panel(page)).toContainText("Digite uma altura válida.");

  await type(field(page, "Altura"), "3,00");
  await expect(all).toBeEnabled();
  await expect(panel(page)).toContainText(
    `Muda 8 de 8 paredes para 3,00${NBSP}m. Hoje todas têm 2,70${NBSP}m.`,
  );
  await all.click();
  await expect(
    announced(page).filter({ hasText: "Mudança aplicada." }),
  ).toHaveText("Mudança aplicada. Estas medidas ainda não foram revisadas.");
  for (const wall of [SOUTH, EAST, MIDDLE]) {
    await select(page, wall);
    await expect(field(page, "Altura")).toHaveValue("3,00");
  }
  await expect(all).toBeDisabled();
  await expect(panel(page)).toContainText(
    `Todas as paredes já têm 3,00${NBSP}m.`,
  );

  // `Enter` continua valendo só para a parede selecionada.
  await type(field(page, "Altura"), "3,20");
  await field(page, "Altura").press("Enter");
  await select(page, EAST);
  await expect(field(page, "Altura")).toHaveValue("3,00");
});

test("altura em todas as paredes: as diferentes pedem atenção, e 2,00 é recusada inteira (E12)", async ({
  page,
}) => {
  await select(page, MIDDLE);
  await type(field(page, "Altura"), "3,00");
  await field(page, "Altura").press("Enter");
  await select(page, SOUTH);
  await type(field(page, "Altura"), "3,00");
  await expect(panel(page)).toContainText(
    `Muda 7 de 8 paredes para 3,00${NBSP}m. Hoje elas vão de 2,70 a 3,00${NBSP}m. Confira se alguma é uma mureta.`,
  );
  await field(page, "Altura").press("Escape");

  await type(field(page, "Altura"), "2,00");
  const all = panel(page).getByRole("button", {
    name: "Aplicar esta altura a todas as paredes",
  });
  await all.click();
  await expect(panel(page).getByRole("alert")).toBeVisible();
  // O valor recusado continua digitado: sair dele pergunta, e descartar mostra que nada mudou.
  await item(page, EAST).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Descartar" })
    .click();
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(EAST);
  await expect(field(page, "Altura")).toHaveValue("2,70");
});

test("digitar não valida nem desenha a cena de novo (SC-022)", async ({
  page,
}) => {
  await select(page, MIDDLE);
  const before = (await readProbe(page)).resources.deleted.Buffer;
  const height = field(page, "Altura");
  await height.fill("");
  await height.pressSequentially("3,00", { delay: 50 });
  await page.waitForTimeout(500);
  await waitForIdle(page);
  expect((await readProbe(page)).resources.deleted.Buffer).toBe(before);
  await height.press("Enter");
  await expect(height).toHaveValue("3,00");
  // Aplicar sim refaz a geometria.
  await expect
    .poll(async () => (await readProbe(page)).resources.deleted.Buffer)
    .toBeGreaterThan(before);
});

test("a câmera e o modo ficam iguais depois de mudar uma cota, e uma alteração de parede mantém o modo (V7, V9)", async ({
  page,
}) => {
  await mode(page, "Vista superior");
  await waitForIdle(page);
  await select(page, MIDDLE);
  await page.getByRole("button", { name: "Limpar seleção" }).click();
  const measures = region(page, "Medidas");
  await measures.getByText("Ver 1 medida informada").click();
  const before = await imageOfScene(canvas(page));
  const dimension = measures.getByRole("textbox", {
    name: /^Medida informada,/,
  });
  await type(dimension, "4,05");
  await dimension.press("Enter");
  await expect(dimension).toHaveValue("4,05");
  await waitForIdle(page);
  expect(
    await isSameScene(page, before, await imageOfScene(canvas(page))),
  ).toBe(true);
  await expect(
    page.getByRole("radio", { name: "Vista superior" }),
  ).toBeChecked();

  await select(page, MIDDLE);
  await type(field(page, "Altura"), "3,00");
  await field(page, "Altura").press("Enter");
  await expect(field(page, "Altura")).toHaveValue("3,00");
  await expect(
    page.getByRole("radio", { name: "Vista superior" }),
  ).toBeChecked();
});

test("sem violação de acessibilidade nem palavra proibida, com o campo recusando e com o aviso aberto", async ({
  page,
}) => {
  const check = async () => {
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    const text = await page.evaluate(() => {
      const names = [...document.querySelectorAll("[aria-label]")].map(
        (element) => element.getAttribute("aria-label") ?? "",
      );
      return [document.body.innerText, ...names].join("\n");
    });
    expect(forbiddenWordsIn(text)).toEqual([]);
  };
  await select(page, MIDDLE);
  await type(field(page, "Altura"), "2,80");
  await check();
  await field(page, "Altura").press("Enter");
  await expect(panel(page)).toContainText("não revisada");
  await check();
  await type(field(page, "Altura"), "abc");
  await field(page, "Altura").press("Enter");
  await expect(panel(page).getByRole("alert")).toBeVisible();
  await check();
  await item(page, SOUTH).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await check();
});
