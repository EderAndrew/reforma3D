import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";

import { forbiddenWordsIn } from "../features/house-viewer/review-texts";

import { expect, test } from "./fixtures";
import {
  imageOfScene,
  instrumentWebGL,
  isSameScene,
  waitForIdle,
} from "./webgl-probe";

/**
 * Mudar a posição de uma parede em `/visualizacao` (SPEC-004, US-008, SC-009, SC-019, SC-021, SC-024, SC-029, FR-108,
 * V11, V12, V19), na Fixture F. O que mudou é lido na tela, como a pessoa lê. Os valores esperados são os de
 * `contracts/fixtures.md` (E1, E2, E4, E5, E9 e E13), feitos à mão. A gravação e a leitura da casa ainda não existem
 * na tela (etapa 004.5): as duas paredes de E9 são vistas sem recarregar, e a lista é a mesma por vir só do projeto.
 */
const region = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const canvas = (page: Page) => region(page, "Casa em 3D").locator("canvas");
const panel = (page: Page) => region(page, "Elemento selecionado");
const list = (page: Page) => region(page, "Elementos da casa");
const mode = (page: Page, name: string) =>
  page.getByRole("radio", { name }).click();

const NBSP = " ";
const SOUTH = "Parede externa (Sala de estar, Quarto)";
const MIDDLE = "Parede entre Sala de estar / Cozinha e Quarto / Lavanderia";
const BEDROOM_NORTH = "Parede entre Lavanderia / Banheiro e Quarto";
const BATH_WEST = "Parede entre Lavanderia e Banheiro";
const PARTITION = "Divisória em Sala de estar";
const NOTICE =
  "O editor não verifica se a parede pode ser movida na obra. Consulte um profissional habilitado.";

const select = async (page: Page, name: string) => {
  await list(page).getByRole("button", { name, exact: true }).first().click();
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(name);
};
const distance = (page: Page) =>
  panel(page).getByRole("textbox", { name: /^Distância para mover a parede/ });
const side = (page: Page, name: RegExp | string) =>
  panel(page).getByRole("radio", { name });
const announced = (page: Page) => page.locator('[role="status"]');
const undoButton = (page: Page) =>
  page.getByRole("button", { name: /^Desfazer/ });

/** Escolhe o lado e digita a distância, sem aplicar. */
async function ask(page: Page, to: RegExp | string, text: string) {
  await side(page, to).click();
  await distance(page).fill(text);
}
async function areaOf(page: Page, room: string): Promise<Locator> {
  await select(page, room);
  return panel(page)
    .getByRole("term")
    .filter({ hasText: /^Área útil,/ })
    .locator("xpath=..")
    .getByRole("definition")
    .first();
}
const areas = async (page: Page, rooms: Record<string, string>) => {
  for (const [room, area] of Object.entries(rooms))
    await expect(await areaOf(page, room)).toHaveText(`${area}${NBSP}m²`);
};

test.beforeEach(async ({ page }) => {
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
  await waitForIdle(page);
});

test("E1: a prévia mostra antes e depois, aplicar muda as cinco áreas, e a cota divergente é avisada e depois mudada para 4,05 (US-003 cenário 9, E13)", async ({
  page,
}) => {
  await select(page, MIDDLE);
  await expect(
    side(page, /^Para o lado de Quarto e Lavanderia$/),
  ).toBeVisible();
  await expect(
    side(page, /^Para o lado de Cozinha e Sala de estar$/),
  ).toBeVisible();
  await ask(page, /^Para o lado de Quarto e Lavanderia$/, "0,10");
  // 500 ms de pausa e a conta (E13).
  await expect(panel(page)).toContainText("Quarto: 4,00 → 3,90 m");
  await expect(panel(page)).toContainText("Lavanderia: 1,90 → 1,80 m");
  await expect(panel(page)).toContainText("Sala de estar: 5,90 → 6,00 m");
  await expect(panel(page)).toContainText("Cozinha: 5,90 → 6,00 m");
  // Nada foi aplicado: nenhum passo no histórico.
  await expect(undoButton(page)).toBeDisabled();

  await distance(page).press("Enter");
  await expect(
    announced(page).filter({ hasText: "Mudança aplicada." }),
  ).toContainText("A área útil mudou em:");
  await expect(undoButton(page)).toBeEnabled();
  await areas(page, {
    "Sala de estar": "22,68",
    Cozinha: "13,80",
    Quarto: "13,65",
    Banheiro: "5,00",
    Lavanderia: "4,50",
  });

  // A cota passou a divergir do desenho, e o aviso diz isso.
  await page.keyboard.press("Escape");
  const measures = region(page, "Medidas");
  await expect(measures).toContainText("Há medidas que diferem do desenho");
  await measures.getByText("Ver 1 medida informada").click();
  const dimension = measures.getByRole("textbox", {
    name: /^Medida informada,/,
  });
  await expect(dimension).toHaveValue("4,00");
  await dimension.fill("4,05");
  await dimension.press("Enter");
  await expect(dimension).toHaveValue("4,05");
  await expect(measures).toContainText("Informada no projeto · não revisada");
});

test("E2: south 0,20 para fora, sala 23,46 e quarto 14,80, e as aberturas confirmadas continuam", async ({
  page,
}) => {
  await select(page, SOUTH);
  await ask(page, "Para fora", "0,20");
  await expect(panel(page)).toContainText("Quarto: 3,50 → 3,70 m");
  await distance(page).press("Enter");
  await expect(
    announced(page).filter({ hasText: "Mudança aplicada." }),
  ).toBeVisible();
  await areas(page, { "Sala de estar": "23,46", Quarto: "14,80" });
});

test("E4: os quatro pedidos válidos que contrariam a intenção são recusados, citando a abertura, e nada muda (SC-019)", async ({
  page,
}) => {
  const cases = [
    [
      BATH_WEST,
      /^Para o lado de Banheiro$/,
      "1,50",
      "porta entre Banheiro e Quarto",
    ],
    [BATH_WEST, /^Para o lado de Lavanderia$/, "1,60", "porta em Lavanderia"],
    [
      MIDDLE,
      /^Para o lado de Quarto e Lavanderia$/,
      "1,60",
      "porta em Lavanderia",
    ],
    [BEDROOM_NORTH, /^Para o lado de Quarto$/, "3,20", "janela em Quarto"],
  ] as const;
  for (const [wall, to, text, opening] of cases) {
    await select(page, wall);
    await ask(page, to, text);
    // A prévia diz o mesmo motivo que aplicar, e nenhuma distância.
    const reason = `Não dá para mover até aí: ${opening} está no caminho. Nada foi alterado.`;
    await expect(panel(page)).toContainText(reason);
    await expect(panel(page)).not.toContainText("→");
    await distance(page).press("Enter");
    await expect(panel(page).getByRole("alert")).toHaveText(reason);
    await expect(undoButton(page)).toBeDisabled();
  }
  await areas(page, {
    "Sala de estar": "22,30",
    Quarto: "14,00",
    Lavanderia: "4,75",
  });
});

test("E4: no limite, 0,50 é aceito e 0,501 é recusado", async ({ page }) => {
  await select(page, MIDDLE);
  await ask(page, /^Para o lado de Quarto e Lavanderia$/, "0,501");
  await expect(panel(page)).toContainText("Não dá para mover até aí");
  await distance(page).fill("0,5");
  await expect(panel(page)).toContainText("Quarto: 4,00 → 3,50 m");
});

test("E5: a divisória mostra o motivo no lugar do campo", async ({ page }) => {
  await select(page, PARTITION);
  await expect(panel(page)).toContainText(
    "Divisórias e paredes com uma ponta solta ainda não podem ser movidas.",
  );
  await expect(distance(page)).toHaveCount(0);
  await expect(panel(page)).toContainText(NOTICE);
  // A parede diagonal (Fixture D) só abre depois da importação (etapa 004.5): hoje a tela edita a Fixture F. O motivo
  // `not-orthogonal` e os de `not-perpendicular` são provados em `edits.test.ts` e em `rejection-texts.test.ts`.
});

test("a cor continua no mesmo lado e nos mesmos ambientes depois de mover (EC-37)", async ({
  page,
}) => {
  const lado = new RegExp(`^${MIDDLE}, lado: Quarto`);
  await list(page).getByRole("button", { name: lado }).first().click();
  await panel(page)
    .getByRole("group", { name: "Cor deste lado", exact: true })
    .getByRole("button", { name: /^Azul claro,/ })
    .click();
  await select(page, MIDDLE);
  await ask(page, /^Para o lado de Quarto e Lavanderia$/, "0,10");
  await distance(page).press("Enter");
  await expect(
    announced(page).filter({ hasText: "Mudança aplicada." }),
  ).toBeVisible();
  await list(page).getByRole("button", { name: lado }).first().click();
  await expect(
    panel(page)
      .getByRole("group", { name: "Cor deste lado", exact: true })
      .getByTestId("color-now"),
  ).toContainText("Azul claro, #c3d9e8");
});

for (const name of ["Visão 3D", "Vista superior", "Visão interna"]) {
  test(`${name}: a câmera e o modo ficam parados depois de mover e de desfazer (EC-72)`, async ({
    page,
  }) => {
    await mode(page, name);
    await waitForIdle(page);
    await select(page, MIDDLE);
    await waitForIdle(page);
    const before = await imageOfScene(canvas(page));
    await ask(page, /^Para o lado de Quarto e Lavanderia$/, "0,10");
    await distance(page).press("Enter");
    await expect(
      announced(page).filter({ hasText: "Mudança aplicada." }),
    ).toBeVisible();
    await expect(page.getByRole("radio", { name })).toBeChecked();
    await undoButton(page).click();
    // A seta do campo só aparece enquanto ele está em uso.
    await distance(page).blur();
    await waitForIdle(page);
    await expect(page.getByRole("radio", { name })).toBeChecked();
    expect(
      await isSameScene(page, before, await imageOfScene(canvas(page))),
    ).toBe(true);
  });
}

test("E9: as duas listas de 'Revisar posição' e a confirmação por partes (SC-024)", async ({
  page,
}) => {
  await select(page, MIDDLE);
  await ask(page, /^Para o lado de Quarto e Lavanderia$/, "0,10");
  await distance(page).press("Enter");
  await expect(
    announced(page).filter({ hasText: "Mudança aplicada." }),
  ).toBeVisible();

  await panel(page)
    .getByRole("button", { name: "Revisar posição" })
    .first()
    .click();
  const items = panel(page).getByRole("checkbox");
  // Os cinco itens e "Marcar todos".
  await expect(items).toHaveCount(6);
  await expect(panel(page)).toContainText(
    "Encontro com Parede externa (Sala de estar, Quarto)",
  );
  await expect(panel(page)).toContainText("Quarto, 3,90 m até");
  await expect(panel(page)).toContainText("Lavanderia, 1,80 m até");
  // Pontas compartilhadas desmarcadas, as outras marcadas.
  await expect(
    panel(page).getByRole("checkbox", { name: /^Início de Parede entre Sala/ }),
  ).not.toBeChecked();
  await expect(
    panel(page).getByRole("checkbox", {
      name: /^Posição de Porta entre Banheiro e Quarto/,
    }),
  ).toBeChecked();
  const confirmTwo = panel(page).getByRole("button", {
    name: "Marcar 2 medidas como revisadas",
  });
  await confirmTwo.click();
  await expect(
    announced(page).filter({ hasText: "2 medidas marcadas como revisadas." }),
  ).toBeVisible();

  // Três pendências ficam, e a posição da porta saiu da lista.
  await panel(page)
    .getByRole("button", { name: "Revisar posição" })
    .first()
    .click();
  await expect(panel(page).getByRole("checkbox")).toHaveCount(4);
  await panel(page).getByRole("checkbox", { name: "Marcar todos" }).check();
  await panel(page)
    .getByRole("button", { name: "Marcar 3 medidas como revisadas" })
    .click();
  await expect(
    announced(page).filter({ hasText: "3 medidas marcadas como revisadas." }),
  ).toBeVisible();
  await panel(page)
    .getByRole("button", { name: "Revisar posição" })
    .first()
    .click();
  await expect(panel(page)).toContainText(
    "Nenhuma posição desta parede está por revisar.",
  );
});

test("E9, duas paredes: o aviso de outra ponta pendente aparece, e a lista antiga é recusada inteira (EC-66)", async ({
  page,
}) => {
  await select(page, MIDDLE);
  await ask(page, /^Para o lado de Quarto e Lavanderia$/, "0,10");
  await distance(page).press("Enter");
  await expect(
    announced(page).filter({ hasText: "Mudança aplicada." }),
  ).toBeVisible();

  // A lista de `middle` é aberta, e depois outra parede se move.
  await panel(page)
    .getByRole("button", { name: "Revisar posição" })
    .first()
    .click();
  await expect(panel(page).getByRole("checkbox")).toHaveCount(6);
  await list(page)
    .getByRole("button", { name: BEDROOM_NORTH, exact: true })
    .first()
    .click();
  await ask(
    page,
    /^Para o lado de Lavanderia e Banheiro$|^Para o lado de Banheiro e Lavanderia$/,
    "0,10",
  );
  await distance(page).press("Enter");
  await expect(
    announced(page).filter({ hasText: "Mudança aplicada." }),
  ).toBeVisible();
  await select(page, MIDDLE);
  await panel(page)
    .getByRole("button", { name: "Revisar posição" })
    .first()
    .click();
  await expect(panel(page)).toContainText(
    "também tem outra ponta por revisar.",
  );
  // Desfazer o segundo deslocamento: a lista aberta é a de antes, e a confirmação é recusada.
  await undoButton(page).click();
  await panel(page).getByRole("checkbox", { name: "Marcar todos" }).check();
  await panel(page)
    .getByRole("button", { name: /^Marcar \d medidas como revisadas$/ })
    .click();
  await expect(panel(page).getByRole("alert")).toContainText(
    "As medidas mudaram desde que a lista foi aberta. Confira de novo. Nada foi alterado.",
  );
});

test("o aviso do profissional é acessível e fica junto do campo (FR-108)", async ({
  page,
}) => {
  await select(page, MIDDLE);
  await expect(panel(page)).toContainText(NOTICE);
  const described = await distance(page).getAttribute("aria-describedby");
  expect(described).toBeTruthy();
  const texts = await page.evaluate(
    (ids) =>
      (ids ?? "")
        .split(" ")
        .map((id) => document.getElementById(id)?.textContent ?? "")
        .join(" "),
    described,
  );
  expect(texts).toContain(NOTICE);

  await ask(page, /^Para o lado de Quarto e Lavanderia$/, "0,10");
  await expect(panel(page)).toContainText("Quarto: 4,00 → 3,90 m");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  const text = await page.evaluate(() => document.body.innerText);
  expect(forbiddenWordsIn(text)).toEqual([]);
});

test("a prévia é anunciada uma vez e não tira o foco; sair do campo nunca aplica (FR-107, SC-029)", async ({
  page,
}) => {
  await select(page, MIDDLE);
  await ask(page, /^Para o lado de Quarto e Lavanderia$/, "0,10");
  await expect(panel(page)).toContainText("Quarto: 4,00 → 3,90 m");
  await expect(distance(page)).toBeFocused();
  await expect(
    announced(page).filter({
      hasText: /^Como ficaria: .*Quarto: 4,00 → 3,90 m/,
    }),
  ).toHaveCount(1);
  // Sair do campo só calcula.
  await page.getByRole("heading", { level: 3 }).first().click();
  await expect(undoButton(page)).toBeDisabled();
  await expect(await areaOf(page, "Quarto")).toHaveText(`14,00${NBSP}m²`);
});

test("modo lento: a pausa não calcula, sair do campo sim, e o aplicado é o que a prévia mostrou (EC-79, EC-80)", async ({
  page,
}) => {
  await page.evaluate(() => {
    const real = performance.now.bind(performance);
    let extra = 0;
    (window as unknown as { __slow: boolean }).__slow = true;
    performance.now = () =>
      (window as unknown as { __slow: boolean }).__slow
        ? real() + (extra += 150)
        : real();
  });
  await select(page, MIDDLE);
  await ask(page, /^Para o lado de Quarto e Lavanderia$/, "0,10");
  await expect(panel(page)).toContainText("Quarto: 4,00 → 3,90 m");
  // Agora o modo lento está ligado: outra distância espera a saída do campo.
  await distance(page).fill("0,2");
  await page.waitForTimeout(1_200);
  await expect(panel(page)).toContainText("Calculando…");
  await expect(panel(page)).not.toContainText("Quarto: 4,00 → 3,80 m");
  await distance(page).blur();
  await expect(panel(page)).toContainText("Quarto: 4,00 → 3,80 m");
  await distance(page).focus();
  await distance(page).press("Enter");
  await expect(
    announced(page).filter({ hasText: "Mudança aplicada." }),
  ).toBeVisible();
  // O que foi aplicado é o que a prévia mostrou: 3,80 de quarto.
  await panel(page)
    .getByRole("button", { name: "Revisar posição" })
    .first()
    .click();
  await expect(panel(page)).toContainText("Quarto, 3,80 m até");
});
