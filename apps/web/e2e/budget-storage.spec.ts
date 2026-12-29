import { readFile } from "node:fs/promises";

import { openHouse } from "@repo/editor/house";
import { writeHouse } from "@repo/editor/house-file";
import { MAX_HOUSE_CHARACTERS } from "@repo/editor/limits";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";

/**
 * Guardar o orçamento (SPEC-007, FR-160 a FR-165, SEC-010, EC-48, EC-58). Ainda não há tela de orçamento: a casa com
 * materiais chega pelo registro do navegador ou por arquivo, e o registro é lido por fora da aplicação.
 */
const NAME = (page: Page) =>
  page.getByRole("textbox", { name: "Nome do projeto" });
const status = (page: Page) => page.locator("[data-save-status]");
const dialog = (page: Page) => page.getByRole("dialog");
const undoButton = (page: Page) =>
  page.getByRole("button", { name: /^Desfazer/ });
const SAVED = "Salvo neste navegador";
const FAILED = "Não foi possível salvar";
const TOO_LARGE_CAUSE =
  "O projeto está grande demais. Desfaça mudanças ou remova itens para voltar a salvar.";
const EMPTY_BUDGET = {
  links: [],
  materials: [],
  objectPrices: [],
  rooms: [],
  walls: [],
};

interface Stored {
  readonly revision: number;
  readonly text: string;
}

function textOf(
  project: unknown,
  appearance?: unknown,
  budget?: unknown,
): string {
  const opened = openHouse(project, appearance, [], budget);
  if (!opened.ok) throw new Error(opened.reason);
  const written = writeHouse(opened.house);
  if (!written.ok) throw new Error(written.reason);
  return written.text;
}

const clone = (): unknown =>
  JSON.parse(JSON.stringify(referenceHouse.project)) as unknown;

/** A casa de referência com uma tinta aplicada num trecho da sala. */
const budgeted = (): string =>
  textOf(clone(), undefined, {
    ...EMPTY_BUDGET,
    materials: [{ id: "material-1", type: "paint", name: "Tinta A" }],
    walls: [
      {
        wallId: "west",
        side: "left",
        roomId: "living",
        materialId: "material-1",
      },
    ],
  });

/** O que as versões 1 e 2 guardavam. */
function oldVersion(formatVersion: 1 | 2): string {
  const file = JSON.parse(textOf(clone())) as Record<string, unknown>;
  file.formatVersion = formatVersion;
  delete file.budget;
  if (formatVersion === 1) delete file.objects;
  return JSON.stringify(file);
}

async function open(page: Page) {
  await page.goto("/visualizacao");
  await expect(NAME(page)).toBeVisible({ timeout: 30_000 });
}

async function rename(page: Page, name: string) {
  await NAME(page).fill(name);
  await NAME(page).press("Enter");
  await expect(NAME(page)).toHaveValue(name);
}

/** O registro como está no navegador, lido por fora da aplicação. */
const record = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<Stored | null>((resolve, reject) => {
        const request = indexedDB.open("reforma3d", 1);
        request.onupgradeneeded = () => {
          request.result.createObjectStore("houses");
        };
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
            resolve((get.result ?? null) as Stored | null);
          };
        };
      }),
  );

const seed = (page: Page, value: Stored) =>
  page.evaluate(
    (stored) =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open("reforma3d", 1);
        request.onupgradeneeded = () => {
          request.result.createObjectStore("houses");
        };
        request.onerror = () => {
          reject(new Error("open"));
        };
        request.onsuccess = () => {
          const database = request.result;
          const transaction = database.transaction("houses", "readwrite");
          transaction.objectStore("houses").put(stored, "current");
          transaction.oncomplete = () => {
            database.close();
            resolve();
          };
        };
      }),
    value,
  );

/** Grava um registro e reabre a página, como se ele já estivesse no navegador. */
async function openWith(page: Page, stored: Stored) {
  await open(page);
  await seed(page, stored);
  await page.reload();
  await expect(NAME(page)).toBeVisible({ timeout: 30_000 });
}

const openMenu = (page: Page) =>
  page.getByText("Arquivo", { exact: true }).click();

async function chooseFile(page: Page, text: string) {
  await openMenu(page);
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page
      .getByRole("button", { name: "Abrir projeto salvo em arquivo" })
      .click(),
  ]);
  await chooser.setFiles({
    name: "casa.json",
    mimeType: "application/octet-stream",
    buffer: Buffer.from(text, "utf8"),
  });
  await expect(dialog(page)).toBeVisible();
}

const budgetOf = (stored: Stored | null): unknown =>
  (JSON.parse(stored?.text ?? "{}") as { budget?: unknown }).budget;

for (const version of [1, 2] as const)
  test(`abrir uma casa da versão ${String(version)} não grava, e a primeira alteração grava a 3 (FR-161, FR-162)`, async ({
    page,
  }) => {
    const stored = { revision: 4, text: oldVersion(version) };
    await openWith(page, stored);
    await expect(status(page)).toHaveText(SAVED);
    await page
      .getByRole("region", { name: "Elementos da casa", exact: true })
      .getByRole("button", { name: "Sala de estar", exact: true })
      .first()
      .click();
    expect(await record(page)).toEqual(stored);

    await rename(page, "Casa nova versão");
    await expect.poll(async () => (await record(page))?.revision).toBe(5);
    const saved = await record(page);
    expect(JSON.parse(saved?.text ?? "{}")).toMatchObject({ formatVersion: 3 });
    expect(budgetOf(saved)).toEqual(EMPTY_BUDGET);
  });

test("importação inválida mantém casa, histórico e registro, e diz o item (FR-163, SEC-010)", async ({
  page,
}) => {
  await openWith(page, { revision: 1, text: budgeted() });
  await rename(page, "Casa atual");
  await expect(status(page)).toHaveText(SAVED);
  const before = await record(page);

  const cases = [
    { text: "isto não é um projeto", detail: "não é um projeto" },
    {
      text: budgeted().replace(
        '"name":"Tinta A"',
        '"coats":0,"name":"Tinta A"',
      ),
      detail: "O material 1 do arquivo tem um valor que não é aceito.",
    },
    {
      text: budgeted().replace(
        /("budget":.*)"wallId":"west"/s,
        '$1"wallId":"attic"',
      ),
      detail:
        "A aplicação em parede 1 do arquivo cita algo que não está na casa.",
    },
  ];
  for (const { text, detail } of cases) {
    await chooseFile(page, text);
    await expect(dialog(page)).toContainText(detail);
    await dialog(page).getByRole("button", { name: "Fechar" }).click();
    await expect(dialog(page)).toHaveCount(0);
  }
  await expect(NAME(page)).toHaveValue("Casa atual");
  await expect(undoButton(page)).toHaveAttribute("aria-disabled", "false");
  expect(await record(page)).toEqual(before);
});

test("falha ao gravar a troca mantém casa, histórico e registro (FR-164)", async ({
  page,
}) => {
  await openWith(page, { revision: 1, text: budgeted() });
  await rename(page, "Casa atual");
  await expect(status(page)).toHaveText(SAVED);
  const before = await record(page);
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException("cheio", "QuotaExceededError");
    };
  });

  await chooseFile(page, textOf(clone()));
  await dialog(page).getByRole("button", { name: "Substituir" }).click();
  await expect(
    dialog(page).getByRole("heading", {
      name: "Não foi possível salvar o outro projeto. Nada foi trocado.",
    }),
  ).toBeVisible();
  await dialog(page).getByRole("button", { name: "Cancelar" }).click();

  await expect(NAME(page)).toHaveValue("Casa atual");
  await expect(undoButton(page)).toHaveAttribute("aria-disabled", "false");
  expect(await record(page)).toEqual(before);
});

test("voltar ao exemplo e trocar de casa não levam materiais nem preços (EC-48)", async ({
  page,
}) => {
  await openWith(page, { revision: 1, text: budgeted() });
  await openMenu(page);
  await page
    .getByRole("button", { name: "Voltar ao exemplo original" })
    .click();
  await dialog(page).getByRole("button", { name: "Substituir" }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect.poll(async () => (await record(page))?.revision).toBe(2);
  expect(budgetOf(await record(page))).toEqual(EMPTY_BUDGET);

  await chooseFile(page, budgeted());
  await dialog(page).getByRole("button", { name: "Substituir" }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect.poll(async () => (await record(page))?.revision).toBe(3);
  expect((await record(page))?.text).toBe(budgeted());

  await chooseFile(page, oldVersion(2));
  await dialog(page).getByRole("button", { name: "Substituir" }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect.poll(async () => (await record(page))?.revision).toBe(4);
  expect(budgetOf(await record(page))).toEqual(EMPTY_BUDGET);
});

const HUGE_NAME = "Casa enorme";

/**
 * Faz um nome de projeto valer mais que o máximo quando vira JSON, para a casa deixar de caber por uma edição dela. O
 * caminho do app é o real; uma casa de verdade desse tamanho é medida à parte (V-04).
 */
const inflate = (page: Page) =>
  page.addInitScript(
    ({ name, length }) => {
      const original = JSON.stringify;
      JSON.stringify = ((value: unknown, ...rest: [never?, never?]) =>
        value === name
          ? `"${"a".repeat(length)}"`
          : original.call(JSON, value, ...rest)) as typeof JSON.stringify;
    },
    { name: HUGE_NAME, length: MAX_HOUSE_CHARACTERS },
  );

test("casa acima do máximo não aparece como salva, e o registro anterior fica intacto (EC-58, SEC-010)", async ({
  page,
}) => {
  const stored = { revision: 1, text: budgeted() };
  await inflate(page);
  await openWith(page, stored);
  await expect(status(page)).toHaveText(SAVED);

  await rename(page, HUGE_NAME);
  await expect(status(page)).toHaveText(FAILED);
  await expect(page.getByText(TOO_LARGE_CAUSE).first()).toBeVisible();
  expect(await record(page)).toEqual(stored);

  // Desfazer nunca é recusado: a casa volta a caber e é gravada sozinha.
  await undoButton(page).click();
  await expect(status(page)).toHaveText(SAVED);
  await expect(page.getByText(TOO_LARGE_CAUSE)).toHaveCount(0);
  expect((await record(page))?.text).toBe(stored.text);
});

test("o arquivo exportado é o texto gravado, com o orçamento (FR-165)", async ({
  page,
}) => {
  await openWith(page, { revision: 1, text: budgeted() });
  await openMenu(page);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Exportar para arquivo" }).click(),
  ]);
  expect(await readFile(await download.path(), "utf8")).toBe(budgeted());
});
