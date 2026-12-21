import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { instrumentWebGL, waitForIdle } from "./webgl-probe";

/**
 * Girar um objeto pelos botões de 90° e pelo campo em graus em `/visualizacao` (SPEC-005, US-005, FR-090 a FR-094,
 * SC-029, EC-15, EC-18, EC-39), na Casa F. A tela não mostra coordenadas (NFR-008), e por isso a posição e o giro são lidos
 * do registro gravado no navegador, por fora da aplicação. Os valores esperados são feitos à mão: a frente de um objeto
 * girado θ é `(sen θ, −cos θ)` na planta, e a direita, `(cos θ, sen θ)`. Cada teste insere o próprio objeto.
 */
const region = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const canvas = (page: Page) => region(page, "Casa em 3D").locator("canvas");
const panel = (page: Page) => region(page, "Elemento selecionado");
const list = (page: Page) => region(page, "Elementos da casa");
const status = (page: Page) => page.locator("[data-save-status]");
const undo = (page: Page) => page.getByRole("button", { name: /^Desfazer/ });
const redo = (page: Page) => page.getByRole("button", { name: /^Refazer/ });
const announced = (page: Page, text: string | RegExp) =>
  page.getByRole("status").filter({ hasText: text });
const field = (page: Page, label: string) =>
  panel(page).getByRole("textbox", { name: new RegExp(`^${label},`) });
const rotation = (page: Page) =>
  panel(page).getByRole("textbox", { name: "Giro em graus", exact: true });
const rotate = (page: Page) =>
  panel(page).getByRole("group", { name: "Girar" });
const move = (page: Page) => panel(page).getByRole("group", { name: "Mover" });
const SAVED = "Salvo neste navegador";

interface Stored {
  readonly objects: readonly {
    readonly name: string;
    readonly position: { readonly xMm: number; readonly yMm: number };
    readonly elevationMm: number;
    readonly widthMm: number;
    readonly depthMm: number;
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

async function stored(page: Page, name: string) {
  const found = (await saved(page)).find((object) => object.name === name);
  if (!found) throw new Error(`sem ${name}`);
  return found;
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
  await region(page, "Catálogo de objetos")
    .getByRole("button", { name: `Inserir ${type}`, exact: true })
    .click();
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(type);
}

/** Espera o giro gravado: a gravação começa só depois de a alteração ser aplicada. */
const expectRotation = (page: Page, name: string, deg: number) =>
  expect.poll(async () => (await stored(page, name)).rotationDeg).toBe(deg);

/** Digita um giro e aplica com Enter. */
async function typeRotation(page: Page, typed: string) {
  await rotation(page).fill(typed);
  await rotation(page).press("Enter");
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
  await waitForIdle(page);
});

test("os botões giram 90° nos dois sentidos, em torno do ponto de referência, um passo do histórico por giro (US-005 cenário 1, FR-090, FR-091)", async ({
  page,
}) => {
  await insert(page, "Sofá");
  const start = await stored(page, "Sofá");
  expect(start.rotationDeg).toBe(0);
  await expect(panel(page)).toContainText("Giro atual: 0°");

  await rotate(page)
    .getByRole("button", { name: "Girar 90° para a esquerda" })
    .click();
  await expect(announced(page, "Sofá girado para 90°")).toHaveCount(1);
  await expect(panel(page)).toContainText("Giro atual: 90°");
  await expect(rotation(page)).toHaveValue("90");
  await expect(undo(page)).toHaveAttribute(
    "title",
    "Desfazer: girar Sofá 90° para a esquerda",
  );
  const left = await stored(page, "Sofá");
  expect(left.rotationDeg).toBe(90);
  // O ponto de referência não se move, e nenhuma outra medida muda (FR-090).
  expect(left.position).toEqual(start.position);
  expect(left.widthMm).toBe(start.widthMm);
  expect(left.depthMm).toBe(start.depthMm);
  expect(left.elevationMm).toBe(start.elevationMm);

  // À direita volta a 0°, e outra vez à direita dá 270°: o giro dá a volta.
  await rotate(page)
    .getByRole("button", { name: "Girar 90° para a direita" })
    .click();
  await expect(announced(page, "Sofá girado para 0°")).toHaveCount(1);
  await expectRotation(page, "Sofá", 0);
  await rotate(page)
    .getByRole("button", { name: "Girar 90° para a direita" })
    .click();
  await expectRotation(page, "Sofá", 270);
  await expect(panel(page)).toContainText("Giro atual: 270°");

  // Três giros, três passos: desfazer volta um por vez, e refazer os devolve.
  await undo(page).click();
  await expectRotation(page, "Sofá", 0);
  await undo(page).click();
  await expectRotation(page, "Sofá", 90);
  await redo(page).click();
  await expectRotation(page, "Sofá", 0);

  // O giro guardado sobrevive a recarregar a página.
  await page.reload();
  await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
  await list(page).getByRole("button", { name: "Sofá", exact: true }).click();
  await expect(panel(page)).toContainText("Giro atual: 0°");
  await expectRotation(page, "Sofá", 0);
});

test("o campo normaliza o valor, diz o que entendeu e guarda o mostrado: 370 vira 10 e −90 vira 270 (US-005 cenário 2, FR-092, P-07)", async ({
  page,
}) => {
  await insert(page, "Poltrona");
  const start = await stored(page, "Poltrona");

  await typeRotation(page, "370");
  await expect(rotation(page)).toHaveValue("10");
  await expect(panel(page)).toContainText("Entendido: 370° vira 10°.");
  await expect(announced(page, "Poltrona girado para 10°")).toHaveCount(1);
  await expect(panel(page)).toContainText("Giro atual: 10°");
  await expect(undo(page)).toHaveAttribute("title", "Desfazer: Poltrona, giro");
  const ten = await stored(page, "Poltrona");
  expect(ten.rotationDeg).toBe(10);
  expect(ten.position).toEqual(start.position);

  await typeRotation(page, "-90");
  await expect(rotation(page)).toHaveValue("270");
  await expect(panel(page)).toContainText("Entendido: −90° vira 270°.");
  await expectRotation(page, "Poltrona", 270);

  // Um valor já entendido como o atual não é passo do histórico.
  await typeRotation(page, "630");
  await expect(announced(page, "Nada mudou: o giro já é 270°.")).toHaveCount(1);
  await expect(undo(page)).toHaveAttribute("title", "Desfazer: Poltrona, giro");
  await undo(page).click();
  await expectRotation(page, "Poltrona", 10);

  // 45 e 359 ficam como foram digitados, e zero também.
  await typeRotation(page, "45");
  await expectRotation(page, "Poltrona", 45);
  await expect(panel(page)).not.toContainText("Entendido:");
  await typeRotation(page, "359");
  await expectRotation(page, "Poltrona", 359);
  await typeRotation(page, "0");
  await expectRotation(page, "Poltrona", 0);
});

test("fração, texto e vazio são recusados com o motivo, e nada muda; Esc descarta o que foi digitado (US-005 cenário 3, FR-092, EC-15)", async ({
  page,
}) => {
  await insert(page, "Poltrona");
  await typeRotation(page, "90");
  await expectRotation(page, "Poltrona", 90);
  const title = await undo(page).getAttribute("title");

  await typeRotation(page, "45,5");
  await expect(panel(page).getByRole("alert")).toContainText(
    'Poltrona, giro: "45,5" tem fração. Use graus inteiros, de 0 a 359. Nada foi alterado.',
  );
  await expect(rotation(page)).toHaveAttribute("aria-invalid", "true");
  // O que a pessoa digitou fica, para ela corrigir, e o guardado não muda.
  await expect(rotation(page)).toHaveValue("45,5");
  await expectRotation(page, "Poltrona", 90);

  for (const typed of ["abc", "--5", "45°", "1e2"]) {
    await typeRotation(page, typed);
    await expect(panel(page).getByRole("alert")).toContainText(
      `"${typed}" não é um número inteiro`,
    );
    await expectRotation(page, "Poltrona", 90);
  }

  await typeRotation(page, "");
  await expect(panel(page).getByRole("alert")).toContainText(
    "falta o valor. Use graus inteiros, de 0 a 359.",
  );

  // Digitar de novo limpa a recusa, e Esc volta ao valor guardado.
  await rotation(page).fill("12");
  await expect(panel(page).getByRole("alert")).toHaveCount(0);
  await rotation(page).press("Escape");
  await expect(rotation(page)).toHaveValue("90");
  await expect(undo(page)).toHaveAttribute("title", title ?? "");
});

test("a frente acompanha o giro e não depende das proporções: a mesa com a profundidade maior que a largura anda para os mesmos lados (US-005 cenário 5, FR-094, SC-029)", async ({
  page,
}) => {
  await insert(page, "Mesa");
  await field(page, "Largura").fill("0,8");
  await field(page, "Largura").press("Enter");
  await field(page, "Profundidade").fill("1,5");
  await field(page, "Profundidade").press("Enter");
  await expect
    .poll(() => stored(page, "Mesa"))
    .toMatchObject({ widthMm: 800, depthMm: 1500 });
  const at = async () => (await stored(page, "Mesa")).position;
  /** Um passo de 10 cm, e o quanto a mesa andou na planta, com tolerância de 1 mm. */
  const step = async (button: string, xMm: number, yMm: number) => {
    const from = await at();
    await move(page).getByRole("button", { name: button }).click();
    await expect.poll(at).not.toEqual(from);
    const to = await at();
    expect(Math.abs(to.xMm - from.xMm - xMm)).toBeLessThanOrEqual(1);
    expect(Math.abs(to.yMm - from.yMm - yMm)).toBeLessThanOrEqual(1);
  };
  /** Girar não move o ponto de referência. */
  const turnTo = async (deg: number) => {
    const from = await at();
    await typeRotation(page, String(deg));
    await expectRotation(page, "Mesa", deg);
    expect(await at()).toEqual(from);
  };

  // 0°: a frente é (0, −1), e a esquerda, (−1, 0).
  await step("Para a frente", 0, -100);
  await step("Para a esquerda", -100, 0);
  // 90°: a frente é (1, 0), e a esquerda, (0, −1).
  await turnTo(90);
  await step("Para a frente", 100, 0);
  await step("Para a esquerda", 0, -100);
  // 45°: a frente é (0,7071, −0,7071), e a esquerda, (−0,7071, −0,7071).
  await turnTo(45);
  await step("Para a frente", 71, -71);
  await step("Para a esquerda", -71, -71);
});

test("o giro é dito em texto, sem coordenadas, e os controles têm nome e rótulo (US-005 cenário 4, NFR-008)", async ({
  page,
}) => {
  await insert(page, "Sofá");
  await expect(rotate(page)).toBeVisible();
  await expect(
    rotate(page).getByRole("button", { name: "Girar 90° para a esquerda" }),
  ).toBeVisible();
  await expect(
    rotate(page).getByRole("button", { name: "Girar 90° para a direita" }),
  ).toBeVisible();
  await expect(rotation(page)).toBeVisible();
  await expect(rotation(page)).toHaveAccessibleDescription(
    /Graus inteiros, de 0 a 359, no sentido anti-horário visto de cima\./,
  );
  await expect(panel(page)).toContainText("Giro atual: 0°");
  await expect(panel(page)).not.toContainText(/eixo|offset|mesh|rotationDeg/i);

  // Com o foco no campo, os botões e o campo se alcançam pelo teclado, sem armadilha.
  await rotate(page)
    .getByRole("button", { name: "Girar 90° para a esquerda" })
    .focus();
  await page.keyboard.press("Enter");
  await expect(announced(page, "Sofá girado para 90°")).toHaveCount(1);
  // O Safari só põe botões na ordem de tabulação com `Option+Tab` (validation/browsers.md).
  const tab =
    page.context().browser()?.browserType().name() === "webkit"
      ? "Alt+Tab"
      : "Tab";
  await page.keyboard.press(tab);
  await page.keyboard.press(tab);
  await expect(rotation(page)).toBeFocused();
});

test("um giro digitado e não aplicado pergunta antes de trocar a seleção (EC-18)", async ({
  page,
}) => {
  await insert(page, "Sofá");
  await rotation(page).fill("30");
  await list(page)
    .getByRole("button", { name: "Sala de estar", exact: true })
    .first()
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Aplicar a mudança?");
  await expect(dialog).toContainText("30°");
  await dialog.getByRole("button", { name: "Aplicar", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expectRotation(page, "Sofá", 30);
});

test("girar um objeto que ficaria com um canto fora do envelope é recusado, e a posição não é ajustada (EC-39)", async ({
  page,
}) => {
  await insert(page, "Sofá");
  await field(page, "Largura").fill("2");
  await field(page, "Largura").press("Enter");
  await field(page, "Profundidade").fill("0,9");
  await field(page, "Profundidade").press("Enter");
  await expect
    .poll(() => stored(page, "Sofá"))
    .toMatchObject({ widthMm: 2000, depthMm: 900 });
  // A tela não leva um objeto a 100 m: a posição é posta no registro. Em 0° o canto fica em 99.850 mm, e em 90°, em
  // 100.400 mm.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open("reforma3d", 1);
        request.onerror = () => {
          reject(new Error("open"));
        };
        request.onsuccess = () => {
          const database = request.result;
          const transaction = database.transaction("houses", "readwrite");
          const houses = transaction.objectStore("houses");
          const get = houses.get("current");
          get.onsuccess = () => {
            const record = get.result as { text: string };
            const file = JSON.parse(record.text) as {
              objects: { position: object }[];
            };
            for (const object of file.objects)
              object.position = { xMm: 0, yMm: 99_400 };
            houses.put({ ...record, text: JSON.stringify(file) }, "current");
          };
          transaction.oncomplete = () => {
            database.close();
            resolve();
          };
        };
      }),
  );
  await page.reload();
  await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
  await list(page).getByRole("button", { name: "Sofá", exact: true }).click();
  const before = await stored(page, "Sofá");
  expect(before.position).toEqual({ xMm: 0, yMm: 99_400 });

  await rotate(page)
    .getByRole("button", { name: "Girar 90° para a esquerda" })
    .click();
  await expect(panel(page).getByRole("alert")).toContainText(
    "O objeto ficaria longe demais da casa. Nada foi alterado.",
  );
  await typeRotation(page, "90");
  await expect(panel(page).getByRole("alert")).toContainText(
    "O objeto ficaria longe demais da casa. Nada foi alterado.",
  );
  await expect(rotation(page)).toHaveValue("90");
  expect(await stored(page, "Sofá")).toEqual(before);

  // 180° cabe: a recusa é do canto, e não do lugar.
  await typeRotation(page, "180");
  await expectRotation(page, "Sofá", 180);
  expect(await stored(page, "Sofá")).toEqual({ ...before, rotationDeg: 180 });
});
