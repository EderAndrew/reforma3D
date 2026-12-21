import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { instrumentWebGL, waitForIdle } from "./webgl-probe";

/**
 * Mover um objeto pelo painel e pelo teclado em `/visualizacao` (SPEC-005, US-004, FR-080, FR-083, FR-085, FR-088,
 * FR-100 a FR-104, SC-025, EC-20, EC-22, EC-55), na Casa F. A tela não mostra coordenadas (NFR-008), e por isso a posição
 * é lida do registro gravado no navegador, por fora da aplicação. Cada teste insere o próprio objeto.
 */
const region = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const canvas = (page: Page) => region(page, "Casa em 3D").locator("canvas");
const panel = (page: Page) => region(page, "Elemento selecionado");
const list = (page: Page) => region(page, "Elementos da casa");
const status = (page: Page) => page.locator("[data-save-status]");
const undo = (page: Page) => page.getByRole("button", { name: /^Desfazer/ });
const announced = (page: Page, text: string | RegExp) =>
  page.getByRole("status").filter({ hasText: text });
const field = (page: Page, label: string) =>
  panel(page).getByRole("textbox", { name: new RegExp(`^${label},`) });
const fact = (page: Page, label: string) =>
  panel(page).locator(`dt:text-is("${label}") + dd`);
const move = (page: Page) => panel(page).getByRole("group", { name: "Mover" });
const SAVED = "Salvo neste navegador";

interface Stored {
  readonly objects: readonly {
    readonly name: string;
    readonly position: { readonly xMm: number; readonly yMm: number };
    readonly elevationMm: number;
    readonly widthMm: number;
    readonly rotationDeg: number;
  }[];
}

/** Os objetos como estão gravados no navegador, depois de a gravação terminar. */
async function saved(page: Page): Promise<Stored["objects"]> {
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

async function positionOf(page: Page, name: string) {
  const found = (await saved(page)).find((object) => object.name === name);
  if (!found) throw new Error(`sem ${name}`);
  return found.position;
}

const distance = (
  a: { xMm: number; yMm: number },
  b: { xMm: number; yMm: number },
) => Math.round(Math.hypot(a.xMm - b.xMm, a.yMm - b.yMm));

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
  await region(page, "Catálogo de objetos")
    .getByRole("button", { name: `Inserir ${type}`, exact: true })
    .click();
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(type);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
  await waitForIdle(page);
});

test("os botões movem 10 cm ou 1 cm, na direção do objeto, um passo do histórico por movimento (US-004 cenário 3, FR-080)", async ({
  page,
}) => {
  await insert(page, "Sofá");
  const start = await positionOf(page, "Sofá");
  await expect(panel(page)).toContainText(
    "As direções são as de quem olha o objeto de frente. Frente: assento.",
  );
  await expect(panel(page)).not.toContainText(/eixo|offset|mesh/i);

  await move(page).getByRole("button", { name: "Para a frente" }).click();
  await expect(announced(page, "Sofá movido 10 cm para a frente")).toHaveCount(
    1,
  );
  await expect(undo(page)).toHaveAttribute(
    "title",
    "Desfazer: mover Sofá 10 cm para a frente",
  );
  const front = await positionOf(page, "Sofá");
  expect(distance(front, start)).toBe(100);

  await move(page).getByRole("button", { name: "Para trás" }).click();
  expect(distance(await positionOf(page, "Sofá"), start)).toBe(0);

  await move(page).getByRole("button", { name: "1 cm" }).click();
  await move(page).getByRole("button", { name: "Para a esquerda" }).click();
  await expect(announced(page, "Sofá movido 1 cm para a esquerda")).toHaveCount(
    1,
  );
  const left = await positionOf(page, "Sofá");
  expect(distance(left, start)).toBe(10);
  await move(page).getByRole("button", { name: "Para a direita" }).click();
  expect(distance(await positionOf(page, "Sofá"), start)).toBe(0);

  // Quatro passos, quatro passos do histórico: desfazer volta um por vez.
  await undo(page).click();
  expect(distance(await positionOf(page, "Sofá"), left)).toBe(0);
  await undo(page).click();
  expect(distance(await positionOf(page, "Sofá"), start)).toBe(0);
});

test("as setas movem só com o foco no grupo 'Mover', e Shift dá o passo fino (FR-080, R-11)", async ({
  page,
}) => {
  await insert(page, "Sofá");
  const start = await positionOf(page, "Sofá");

  // Fora do grupo, as setas não movem o objeto.
  await list(page).getByRole("button", { name: "Sofá", exact: true }).focus();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowRight");
  await expect(undo(page)).toHaveAttribute("title", /Desfazer: inserir/);
  expect(distance(await positionOf(page, "Sofá"), start)).toBe(0);

  await move(page).getByRole("button", { name: "Para a frente" }).focus();
  await page.keyboard.press("ArrowUp");
  await expect(announced(page, "Sofá movido 10 cm para a frente")).toHaveCount(
    1,
  );
  const front = await positionOf(page, "Sofá");
  expect(distance(front, start)).toBe(100);

  await page.keyboard.press("Shift+ArrowLeft");
  await expect(announced(page, "Sofá movido 1 cm para a esquerda")).toHaveCount(
    1,
  );
  expect(distance(await positionOf(page, "Sofá"), front)).toBe(10);
});

test("'Levar para o ambiente…' muda só a posição, em um passo, e peças levadas ao mesmo ambiente ficam sobrepostas (FR-088, EC-55)", async ({
  page,
}) => {
  await insert(page, "Sofá");
  await expect(fact(page, "Ambiente:")).toHaveText("Sala de estar");
  const before = (await saved(page)).find(({ name }) => name === "Sofá");

  const take = panel(page).getByRole("button", {
    name: "Levar para o ambiente…",
  });
  await take.click();
  await expect(take).toHaveAttribute("aria-expanded", "true");
  const rooms = panel(page).getByRole("group", { name: "Ambientes" });
  // Esc fecha a lista e nada muda.
  await page.keyboard.press("Escape");
  await expect(rooms).toHaveCount(0);
  await expect(take).toBeFocused();
  await expect(undo(page)).toHaveAttribute("title", /Desfazer: inserir/);

  await take.click();
  await rooms.getByRole("button", { name: "Cozinha", exact: true }).click();
  await expect(announced(page, "Sofá levado para Cozinha")).toHaveCount(1);
  await expect(rooms).toHaveCount(0);
  await expect(take).toBeFocused();
  await expect(fact(page, "Ambiente:")).toHaveText("Cozinha");
  await expect(undo(page)).toHaveAttribute(
    "title",
    "Desfazer: levar Sofá para Cozinha",
  );
  const after = (await saved(page)).find(({ name }) => name === "Sofá");
  expect(after?.widthMm).toBe(before?.widthMm);
  expect(after?.rotationDeg).toBe(before?.rotationDeg);
  expect(after?.elevationMm).toBe(before?.elevationMm);
  expect(after?.position).not.toEqual(before?.position);

  // Um segundo objeto levado ao mesmo ambiente fica no mesmo ponto, sobreposto.
  await insert(page, "Mesa");
  await panel(page)
    .getByRole("button", { name: "Levar para o ambiente…" })
    .click();
  await panel(page)
    .getByRole("group", { name: "Ambientes" })
    .getByRole("button", { name: "Cozinha", exact: true })
    .click();
  await expect(announced(page, "Mesa levado para Cozinha")).toHaveCount(1);
  const both = await saved(page);
  expect(both.find(({ name }) => name === "Mesa")?.position).toEqual(
    both.find(({ name }) => name === "Sofá")?.position,
  );
});

test("a altura do chão é um campo de medida, muda só a elevação e recusa o que passa do topo (US-004, FR-083, FR-101, EC-16)", async ({
  page,
}) => {
  await insert(page, "Televisão");
  const elevation = field(page, "Altura do chão");
  await expect(elevation).toHaveValue("0,55");
  const before = (await saved(page)).find(({ name }) => name === "Televisão");

  await elevation.fill("1,2");
  await elevation.press("Enter");
  await expect(elevation).toHaveValue("1,20");
  await expect(
    announced(page, /^Televisão, altura do chão: 1,20\u00a0m$/),
  ).toHaveCount(1);
  await expect(undo(page)).toHaveAttribute(
    "title",
    "Desfazer: Televisão, altura do chão",
  );
  const after = (await saved(page)).find(({ name }) => name === "Televisão");
  expect(after?.elevationMm).toBe(1200);
  expect(after?.position).toEqual(before?.position);
  expect(after?.widthMm).toBe(before?.widthMm);
  await expect(field(page, "Largura")).toHaveValue("1,23");

  // Passar do topo é recusado com a faixa, e nada muda.
  await elevation.fill("12");
  await elevation.press("Enter");
  await expect(panel(page).getByRole("alert")).toContainText(
    /Televisão, altura do chão: 12,00\u00a0m fica fora da faixa, de 0,00 a 10,00 m\. Nada foi alterado\./,
  );
  await elevation.press("Escape");
  // O topo da televisão (0,72 m) não passa de 10 m: a faixa da altura do chão diminui com ele (EC-16).
  await elevation.fill("9,5");
  await elevation.press("Enter");
  await expect(panel(page).getByRole("alert")).toContainText(
    /fica fora da faixa, de 0,00 a 9,28 m\. Nada foi alterado\./,
  );
  await elevation.press("Escape");
  await expect(elevation).toHaveValue("1,20");

  // Zero é aceito: o objeto pousa no piso.
  await elevation.fill("0");
  await elevation.press("Enter");
  await expect(elevation).toHaveValue("0,00");
});
