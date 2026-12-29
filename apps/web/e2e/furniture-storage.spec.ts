import { openHouse } from "@repo/editor/house";
import { writeHouse } from "@repo/editor/house-file";
import { furnishedHouse } from "@repo/furniture/fixtures";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";

/**
 * Guardar e reabrir os objetos em `/visualizacao` (SPEC-005, US-007 parte de gravar, FR-170, FR-171, FR-175, SC-028,
 * EC-57, EC-62). O registro é lido por fora da aplicação, como em `editor-storage.spec.ts`. A cena 3D não é o assunto:
 * os testes só esperam a barra e a lista.
 */
const NAME = (page: Page) =>
  page.getByRole("textbox", { name: "Nome do projeto" });
const status = (page: Page) => page.locator("[data-save-status]");
const region = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const list = (page: Page) => region(page, "Elementos da casa");
const panel = (page: Page) => region(page, "Elemento selecionado");
const objectButton = (page: Page, name: string) =>
  list(page).getByRole("button", { name, exact: true });
const SAVED = "Salvo neste navegador";
const UNCHANGED = "Nenhuma mudança para salvar";
const FAILED = "Não foi possível salvar";
const DAMAGED =
  "Não conseguimos abrir o projeto salvo neste navegador. Nada foi apagado.";

interface Stored {
  readonly revision: number;
  readonly text: string;
}

/** A casa de referência com os objetos dados, no texto do arquivo (versão 2). */
function houseText(withObjects: boolean): string {
  const opened = openHouse(
    JSON.parse(JSON.stringify(referenceHouse.project)),
    undefined,
    withObjects ? furnishedHouse.objects.map(({ object }) => object) : [],
  );
  if (!opened.ok) throw new Error(opened.reason);
  const written = writeHouse(opened.house);
  if (!written.ok) throw new Error("a casa não foi escrita");
  return written.text;
}

/** O que uma gravação da SPEC-004 guardava: versão 1, sem `objects`, as chaves na mesma ordem. */
function versionOneText(): string {
  const file = JSON.parse(houseText(false)) as Record<string, unknown>;
  file.formatVersion = 1;
  delete file.objects;
  delete file.budget;
  return JSON.stringify(file);
}

async function open(page: Page) {
  await page.goto("/visualizacao");
  await expect(NAME(page)).toBeVisible({ timeout: 15_000 });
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
  await expect(NAME(page)).toBeVisible({ timeout: 15_000 });
}

async function insertFromCatalog(page: Page, room: string, type: string) {
  const roomButton = list(page).getByRole("button", {
    name: room,
    exact: true,
  });
  await roomButton.first().click();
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

test("recarregar mantém os objetos, com o texto da versão 3 (FR-170)", async ({
  page,
}) => {
  await open(page);
  await expect(status(page)).toHaveText(UNCHANGED);
  await insertFromCatalog(page, "Sala de estar", "Sofá");
  await expect(status(page)).toHaveText(SAVED);
  const stored = await record(page);
  expect(JSON.parse(stored?.text ?? "{}")).toMatchObject({
    formatVersion: 3,
    objects: [expect.objectContaining({ type: "sofa" })],
  });

  await page.reload();
  await expect(NAME(page)).toBeVisible({ timeout: 15_000 });
  await expect(status(page)).toHaveText(SAVED);
  await expect(objectButton(page, "Sofá")).toHaveCount(1);
  // Reabrir não grava nada de novo.
  expect(await record(page)).toEqual(stored);
});

test("uma gravação da versão 2 com vários objetos reabre todos, no mesmo lugar (FR-170)", async ({
  page,
}) => {
  const text = houseText(true);
  await openWith(page, { revision: 7, text });
  await expect(status(page)).toHaveText(SAVED);
  for (const { object } of furnishedHouse.objects)
    await expect(
      list(page).getByRole("button", { name: new RegExp(`^${object.name}`) }),
    ).not.toHaveCount(0);
  expect(await record(page)).toEqual({ revision: 7, text });
});

test("a versão 1 abre sem objetos e nada é gravado até a primeira alteração confirmada (FR-171, SC-028, EC-57)", async ({
  page,
}) => {
  const text = versionOneText();
  await openWith(page, { revision: 4, text });
  await expect(status(page)).toHaveText(SAVED);
  await expect(list(page).getByRole("listitem").first()).toBeVisible();
  await expect(
    list(page).getByRole("heading", { name: "Objetos" }),
  ).toHaveCount(0);
  const before = await record(page);
  expect(before).toEqual({ revision: 4, text });

  // Selecionar pela lista, uma operação recusada e mover a câmera sobre a cena.
  const south = list(page)
    .getByRole("button", {
      name: "Parede externa (Sala de estar, Quarto)",
      exact: true,
    })
    .first();
  await south.click();
  const height = panel(page).getByRole("textbox", { name: /^Altura,/ });
  await height.fill("2,00");
  await height.press("Enter");
  await expect(panel(page).getByRole("alert")).toContainText(
    "Nada foi alterado.",
  );
  await height.press("Escape");
  const canvas = region(page, "Casa em 3D").locator("canvas");
  const box = await canvas.boundingBox();
  if (box === null) throw new Error("sem cena");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2, {
    steps: 5,
  });
  await page.mouse.up();

  await expect(status(page)).toHaveText(SAVED);
  expect(await record(page)).toEqual(before);

  // A primeira alteração confirmada grava a versão 3, no mesmo registro, com o que já existia.
  await insertFromCatalog(page, "Sala de estar", "Sofá");
  await expect(status(page)).toHaveText(SAVED);
  const after = await record(page);
  expect(after?.revision).toBe(5);
  const file = JSON.parse(after?.text ?? "{}") as {
    formatVersion: number;
    project: unknown;
    objects: unknown[];
  };
  expect(file.formatVersion).toBe(3);
  expect(file.objects).toHaveLength(1);
  const oldFile = JSON.parse(text) as { project: unknown };
  expect(file.project).toEqual(oldFile.project);
});

test("falha na primeira gravação da versão 3 mantém o registro da versão 1 e avisa (EC-62)", async ({
  page,
}) => {
  const text = versionOneText();
  await openWith(page, { revision: 4, text });
  await expect(status(page)).toHaveText(SAVED);
  await page.evaluate(() => {
    // eslint-disable-next-line @typescript-eslint/unbound-method -- o método volta ao mesmo protótipo, e nunca é chamado solto
    const original = IDBObjectStore.prototype.put;
    (window as unknown as { __restore: () => void }).__restore = () => {
      IDBObjectStore.prototype.put = original;
    };
    IDBObjectStore.prototype.put = () => {
      throw new DOMException("cheio", "QuotaExceededError");
    };
  });

  await insertFromCatalog(page, "Sala de estar", "Sofá");
  await expect(status(page)).toHaveText(FAILED);
  expect(await record(page)).toEqual({ revision: 4, text });

  await page.evaluate(() => {
    (window as unknown as { __restore: () => void }).__restore();
  });
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(status(page)).toHaveText(SAVED);
  const saved = await record(page);
  expect(saved?.revision).toBe(5);
  expect(JSON.parse(saved?.text ?? "{}")).toMatchObject({ formatVersion: 3 });
});

test("objeto inválido ou versão que o app não conhece: nada abre, nada é apagado, o texto diz o que houve (FR-175, R-13)", async ({
  page,
}) => {
  const broken = JSON.parse(houseText(true)) as { objects: unknown[] };
  broken.objects = [{ type: "sofa" }];
  const invalid: Stored = { revision: 3, text: JSON.stringify(broken) };
  await open(page);
  await seed(page, invalid);
  await page.reload();
  await expect(page.getByText(DAMAGED)).toBeVisible({ timeout: 15_000 });
  await expect(
    page.getByRole("button", { name: "Baixar os dados guardados" }),
  ).toBeVisible();
  expect(await record(page)).toEqual(invalid);

  const future: Stored = {
    revision: 9,
    text: JSON.stringify({ format: "reforma3d-house", formatVersion: 4 }),
  };
  await seed(page, future);
  await page.reload();
  await expect(page.getByText(DAMAGED)).toBeVisible({ timeout: 15_000 });
  expect(await record(page)).toEqual(future);
});
