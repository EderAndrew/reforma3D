import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { instrumentWebGL, waitForIdle } from "./webgl-probe";

/**
 * Desfazer e refazer objetos e casa na mesma sequência, em `/visualizacao` (SPEC-005, US-006, FR-160 a FR-164, EC-07,
 * EC-34, SC-003), na Casa F. Tudo é feito pela tela. As propriedades de um objeto são lidas do registro gravado no
 * navegador, por fora da aplicação, porque a tela não mostra coordenadas (NFR-008).
 */
const region = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const canvas = (page: Page) => region(page, "Casa em 3D").locator("canvas");
const panel = (page: Page) => region(page, "Elemento selecionado");
const list = (page: Page) => region(page, "Elementos da casa");
const catalog = (page: Page) => region(page, "Catálogo de objetos");
const status = (page: Page) => page.locator("[data-save-status]");
const undo = (page: Page) => page.getByRole("button", { name: /^Desfazer/ });
const redo = (page: Page) => page.getByRole("button", { name: /^Refazer/ });
const announced = (page: Page, text: string | RegExp) =>
  page.getByRole("status").filter({ hasText: text });
const field = (page: Page, label: string) =>
  panel(page).getByRole("textbox", { name: new RegExp(`^${label},`) });
const move = (page: Page) => panel(page).getByRole("group", { name: "Mover" });
const objectButton = (page: Page, name: string) =>
  list(page).getByRole("button", { name, exact: true });
const SAVED = "Salvo neste navegador";

const MIDDLE = "Parede entre Sala de estar / Cozinha e Quarto / Lavanderia";
const MIDDLE_LOWERED =
  "parede entre Sala de estar / Cozinha e Quarto / Lavanderia";
const QUARTO_SIDE = new RegExp(`^${MIDDLE}, lado: Quarto`);

interface Stored {
  readonly objects: readonly {
    readonly id: string;
    readonly name: string;
    readonly position: { readonly xMm: number; readonly yMm: number };
  }[];
}

/** Os objetos como estão gravados no navegador, depois de a gravação terminar. */
async function saved(page: Page) {
  await expect(status(page)).toHaveText(SAVED);
  const text = await page.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        const request = indexedDB.open("reforma3d", 1);
        request.onerror = () => {
          reject(new Error("open"));
        };
        request.onsuccess = () => {
          const database = request.result;
          const get = database
            .transaction("houses", "readonly")
            .objectStore("houses")
            .get("current");
          get.onsuccess = () => {
            database.close();
            resolve((get.result as { text: string }).text);
          };
        };
      }),
  );
  return (JSON.parse(text) as Stored).objects;
}

/** O registro de um objeto, inteiro: identidade, nome, medidas, posição, giro, elevação e cor. */
async function stored(page: Page, name: string) {
  const found = (await saved(page)).find((object) => object.name === name);
  if (!found) throw new Error(`sem ${name}`);
  return found;
}

/** O passo que o botão desfaria: "mover Sofá". Vazio sem passos. */
async function nextUndo(page: Page): Promise<string> {
  const title = (await undo(page).getAttribute("title")) ?? "";
  return title.replace(/^Desfazer:? ?/, "");
}

async function insert(page: Page, type: string, room = "Sala de estar") {
  await list(page)
    .getByRole("button", { name: room, exact: true })
    .first()
    .click();
  const add = page.getByRole("button", {
    name: "Adicionar objeto",
    exact: true,
  });
  await add.focus();
  await page.keyboard.press("Enter");
  await catalog(page)
    .getByRole("button", { name: `Inserir ${type}`, exact: true })
    .click();
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(
    new RegExp(`^${type}`),
  );
}

async function selectWall(page: Page) {
  await list(page).getByRole("button", { name: MIDDLE, exact: true }).click();
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(
    MIDDLE,
  );
}

async function wallHeight(page: Page): Promise<string> {
  await selectWall(page);
  return field(page, "Altura").inputValue();
}

async function setWallHeight(page: Page, text: string) {
  await selectWall(page);
  await field(page, "Altura").fill(text);
  await field(page, "Altura").press("Enter");
  await expect(field(page, "Altura")).toHaveValue(text);
}

const paintGroup = (page: Page) =>
  panel(page).getByRole("group", { name: "Cor deste lado", exact: true });
const paintNow = (page: Page) => paintGroup(page).getByTestId("color-now");

async function paintBedroomSide(page: Page) {
  await list(page).getByRole("button", { name: QUARTO_SIDE }).first().click();
  await paintGroup(page)
    .getByRole("button", { name: /^Azul claro,/ })
    .click();
  await expect(paintNow(page)).toContainText("Azul claro, #c3d9e8");
}

async function bedroomSideIsDefault(page: Page) {
  await list(page).getByRole("button", { name: QUARTO_SIDE }).first().click();
  await expect(paintNow(page)).toHaveText(/Cor padrão/);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
  await waitForIdle(page);
});

test("altura da parede, inserir, mover, pintar e remover: cinco desfazer voltam na ordem inversa, e cinco refazer a devolvem (US-006 cenário 1, FR-160, FR-163, SC-003)", async ({
  page,
}) => {
  const labels: string[] = [];
  // Espera o passo novo entrar no histórico: o rótulo do botão deixa de ser o do passo anterior.
  const mark = async () => {
    const before = labels.at(-1) ?? "";
    await expect.poll(() => nextUndo(page)).not.toBe(before);
    labels.push(await nextUndo(page));
  };
  const startHeight = await wallHeight(page);

  await setWallHeight(page, "3,00");
  await mark();
  await insert(page, "Sofá");
  await mark();
  const inserted = await stored(page, "Sofá");
  await move(page).getByRole("button", { name: "Para a frente" }).click();
  await mark();
  await expect
    .poll(async () => (await stored(page, "Sofá")).position)
    .not.toEqual(inserted.position);
  const moved = await stored(page, "Sofá");
  await paintBedroomSide(page);
  await mark();
  await objectButton(page, "Sofá").click();
  await panel(page)
    .getByRole("button", { name: /^Remover/ })
    .click();
  await expect(objectButton(page, "Sofá")).toHaveCount(0);
  await mark();

  // Cada passo tem o seu texto, e nenhum se repete (FR-164).
  expect(labels[0]).toBe(`altura da ${MIDDLE_LOWERED}`);
  expect(labels[1]).toBe("inserir Sofá");
  expect(labels[2]).toBe("mover Sofá 10 cm para a frente");
  expect(labels[3]).toMatch(/^cor /);
  expect(labels[4]).toBe("remover Sofá");
  expect(new Set(labels).size).toBe(5);

  // 1: o sofá volta com a mesma identidade, nome, medidas, posição, giro, elevação e cor.
  await undo(page).click();
  await expect(announced(page, "Desfeito: remover Sofá")).toHaveCount(1);
  await expect(objectButton(page, "Sofá")).toHaveCount(1);
  expect(await stored(page, "Sofá")).toEqual(moved);
  // 2: a cor da parede volta ao padrão, e o sofá fica onde estava.
  await undo(page).click();
  await bedroomSideIsDefault(page);
  expect(await stored(page, "Sofá")).toEqual(moved);
  // 3: o sofá volta ao lugar da inserção.
  await undo(page).click();
  expect(await stored(page, "Sofá")).toEqual(inserted);
  expect(await nextUndo(page)).toBe("inserir Sofá");
  // 4: o sofá some, e a altura da parede continua a do passo.
  await undo(page).click();
  await expect(objectButton(page, "Sofá")).toHaveCount(0);
  expect(await wallHeight(page)).toBe("3,00");
  // 5: a altura da parede volta à inicial.
  await undo(page).click();
  expect(await wallHeight(page)).toBe(startHeight);
  await expect(undo(page)).toBeDisabled();
  await expect(redo(page)).toHaveAccessibleName(`Refazer: ${labels[0] ?? ""}`);

  // Refazer volta na mesma ordem, com a mesma identidade (EC-07).
  await redo(page).click();
  expect(await wallHeight(page)).toBe("3,00");
  await redo(page).click();
  await expect(announced(page, "Refeito: inserir Sofá")).toHaveCount(1);
  expect(await stored(page, "Sofá")).toEqual(inserted);
  await redo(page).click();
  expect(await stored(page, "Sofá")).toEqual(moved);
  await redo(page).click();
  await list(page).getByRole("button", { name: QUARTO_SIDE }).first().click();
  await expect(paintNow(page)).toContainText("Azul claro, #c3d9e8");
  await redo(page).click();
  await expect(objectButton(page, "Sofá")).toHaveCount(0);
  await expect(redo(page)).toBeDisabled();
  expect(await nextUndo(page)).toBe("remover Sofá");
});

test("uma nova alteração, de objeto ou de casa, descarta o que havia para refazer (US-006 cenário 2)", async ({
  page,
}) => {
  await insert(page, "Sofá");
  await move(page).getByRole("button", { name: "Para a frente" }).click();
  await undo(page).click();
  await undo(page).click();
  await expect(redo(page)).toBeEnabled();

  // Uma alteração de objeto.
  await insert(page, "Mesa");
  await expect(redo(page)).toBeDisabled();

  // Uma alteração de casa, depois de desfazer de novo.
  await undo(page).click();
  await expect(redo(page)).toBeEnabled();
  await setWallHeight(page, "3,10");
  await expect(redo(page)).toBeDisabled();
  expect(await nextUndo(page)).toBe(`altura da ${MIDDLE_LOWERED}`);
});

test("seleção, busca, catálogo aberto, câmera, recusa e valor igual não entram no histórico (US-006 cenário 3, FR-162)", async ({
  page,
}) => {
  await insert(page, "Sofá");
  const step = await nextUndo(page);
  expect(step).toBe("inserir Sofá");
  const unchanged = async () => {
    expect(await nextUndo(page)).toBe(step);
    await expect(redo(page)).toBeDisabled();
  };

  // Seleção: a lista, depois nada.
  await list(page).getByRole("button", { name: MIDDLE, exact: true }).click();
  await objectButton(page, "Sofá").click();
  await page.keyboard.press("Escape");
  await unchanged();

  // Catálogo aberto e busca.
  await objectButton(page, "Sofá").click();
  const add = page.getByRole("button", {
    name: "Adicionar objeto",
    exact: true,
  });
  await add.focus();
  await page.keyboard.press("Enter");
  await catalog(page).getByLabel("Buscar objeto").fill("mesa");
  await unchanged();
  await catalog(page).getByRole("button", { name: "Fechar catálogo" }).click();
  await unchanged();

  // Câmera.
  await page.getByRole("radio", { name: "Vista superior" }).click();
  await page.getByRole("button", { name: "Mover para a esquerda" }).click();
  await unchanged();

  // Recusa e valor igual, no painel do objeto.
  await objectButton(page, "Sofá").click();
  const rotation = panel(page).getByRole("textbox", {
    name: "Giro em graus",
    exact: true,
  });
  await rotation.fill("45,5");
  await rotation.press("Enter");
  await expect(panel(page).getByRole("alert")).toContainText("tem fração");
  await rotation.press("Escape");
  await unchanged();
  await rotation.fill("360");
  await rotation.press("Enter");
  await expect(announced(page, "Nada mudou: o giro já é 0°.")).toHaveCount(1);
  await unchanged();
  const width = field(page, "Largura");
  await width.fill("99");
  await width.press("Enter");
  await expect(panel(page).getByRole("alert").first()).toContainText(
    "Nada foi alterado.",
  );
  await width.press("Escape");
  await unchanged();
});

test("cada botão diz o passo em palavras, e o anúncio repete o rótulo (US-006 cenário 4, FR-164)", async ({
  page,
}) => {
  await insert(page, "Sofá");
  expect(await nextUndo(page)).toBe("inserir Sofá");
  // Um segundo objeto do mesmo tipo tem outro nome, e o rótulo o cita.
  await insert(page, "Sofá");
  expect(await nextUndo(page)).toMatch(/^inserir Sofá \d+$/);
  const second = (await nextUndo(page)).replace("inserir ", "");
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(
    second,
  );

  await panel(page)
    .getByRole("button", { name: "Girar 90° para a esquerda" })
    .click();
  expect(await nextUndo(page)).toBe(`girar ${second} 90° para a esquerda`);

  await field(page, "Largura").fill("2,2");
  await field(page, "Largura").press("Enter");
  expect(await nextUndo(page)).toBe(`${second}, largura`);

  await field(page, "Altura do chão").fill("0,1");
  await field(page, "Altura do chão").press("Enter");
  expect(await nextUndo(page)).toBe(`${second}, altura do chão`);

  await panel(page)
    .getByRole("button", { name: "Restaurar medidas padrão" })
    .click();
  expect(await nextUndo(page)).toBe(`medidas padrão de ${second}`);

  await move(page).getByRole("button", { name: "Para trás" }).click();
  expect(await nextUndo(page)).toBe(`mover ${second} 10 cm para trás`);

  // O botão e o anúncio dizem o mesmo passo.
  await expect(undo(page)).toHaveAccessibleName(
    `Desfazer: mover ${second} 10 cm para trás`,
  );
  await undo(page).click();
  await expect(
    announced(page, `Desfeito: mover ${second} 10 cm para trás`),
  ).toHaveCount(1);
  await expect(redo(page)).toHaveAccessibleName(
    `Refazer: mover ${second} 10 cm para trás`,
  );
  await redo(page).click();
  await expect(
    announced(page, `Refeito: mover ${second} 10 cm para trás`),
  ).toHaveCount(1);
});

test("inserir, desfazer e refazer devolve o mesmo objeto, com a mesma identidade (EC-07)", async ({
  page,
}) => {
  await insert(page, "Poltrona");
  const first = await stored(page, "Poltrona");
  await undo(page).click();
  await expect(objectButton(page, "Poltrona")).toHaveCount(0);
  // Desfazer o que o objeto selecionado criou limpa a seleção, e nada fica apontando para ele.
  await expect(panel(page)).toHaveCount(0);
  await redo(page).click();
  await expect(objectButton(page, "Poltrona")).toHaveCount(1);
  expect(await stored(page, "Poltrona")).toEqual(first);
});

test("desfazer uma edição da casa feita depois de inserir objetos volta só a casa daquele passo (EC-34)", async ({
  page,
}) => {
  const startHeight = await wallHeight(page);
  await insert(page, "Sofá");
  await move(page).getByRole("button", { name: "Para a frente" }).click();
  await expect
    .poll(() => nextUndo(page))
    .toBe("mover Sofá 10 cm para a frente");
  const moved = await stored(page, "Sofá");
  await setWallHeight(page, "3,00");

  // O último passo é da casa: o sofá fica como estava naquele ponto, movido.
  await undo(page).click();
  expect(await wallHeight(page)).toBe(startHeight);
  expect(await stored(page, "Sofá")).toEqual(moved);
  await expect(objectButton(page, "Sofá")).toHaveCount(1);

  // O seguinte é do objeto: volta o sofá, e a casa continua a mesma.
  await undo(page).click();
  expect(await stored(page, "Sofá")).not.toEqual(moved);
  expect(await wallHeight(page)).toBe(startHeight);
});
