import { readFile } from "node:fs/promises";

import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { openHouse } from "@repo/editor/house";
import { writeHouse } from "@repo/editor/house-file";
import {
  atLimit,
  furnishedHouse,
  type FurnishedFixture,
} from "@repo/furniture/fixtures";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";

import { forbiddenWordsIn } from "../features/house-viewer/review-texts";

import { expect, test } from "./fixtures";

/**
 * Trocar a casa por arquivo, com objetos (SPEC-005, US-007 parte de arquivos, FR-133, SC-010, SC-011, SC-016, SC-020,
 * EC-40 a EC-50, EC-52, EC-61, SEC-006, SEC-012). A cena 3D não é o assunto: os testes só esperam a barra e a lista.
 */
const NAME = (page: Page) =>
  page.getByRole("textbox", { name: "Nome do projeto" });
const status = (page: Page) => page.locator("[data-save-status]");
const dialog = (page: Page) => page.getByRole("dialog");
const list = (page: Page) =>
  page.getByRole("region", { name: "Elementos da casa", exact: true });
const SAVED = "Salvo neste navegador";
const NOTHING_CHANGED = "Nada foi alterado.";
const PROBLEMS = "Este arquivo tem problemas.";

interface Stored {
  readonly revision: number;
  readonly text: string;
}

type Fixture = FurnishedFixture["objects"];

/** A casa de referência com os objetos dados, no texto do arquivo (versão 2). */
function houseText(objects: Fixture): string {
  const opened = openHouse(
    JSON.parse(JSON.stringify(referenceHouse.project)),
    undefined,
    objects.map(({ object }) => object),
  );
  if (!opened.ok) throw new Error(opened.reason);
  const written = writeHouse(opened.house);
  if (!written.ok) throw new Error("a casa não foi escrita");
  return written.text;
}

/** O que uma gravação da SPEC-004 guardava: versão 1, sem `objects`, as chaves na mesma ordem. */
function versionOneText(): string {
  const file = JSON.parse(houseText([])) as Record<string, unknown>;
  file.formatVersion = 1;
  delete file.objects;
  delete file.budget;
  return JSON.stringify(file);
}

/** O arquivo da versão 2 com a lista de objetos mudada só no que o teste precisa. */
function withObjectList(
  text: string,
  change: (objects: Record<string, unknown>[]) => unknown,
): string {
  const file = JSON.parse(text) as { objects: Record<string, unknown>[] };
  file.objects = change(file.objects) as Record<string, unknown>[];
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

async function rename(page: Page, name: string) {
  await NAME(page).fill(name);
  await NAME(page).press("Enter");
  await expect(NAME(page)).toHaveValue(name);
}

const openMenu = (page: Page) =>
  page.getByText("Arquivo", { exact: true }).click();

/** "Exportar para arquivo" pelo menu, lendo o que o navegador baixou. */
async function exported(page: Page): Promise<string> {
  await openMenu(page);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Exportar para arquivo" }).click(),
  ]);
  return readFile(await download.path(), "utf8");
}

/** "Abrir projeto salvo em arquivo" pelo menu, escolhendo o arquivo no seletor, como a pessoa faria. */
async function chooseFile(page: Page, name: string, text: string) {
  await openMenu(page);
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page
      .getByRole("button", { name: "Abrir projeto salvo em arquivo" })
      .click(),
  ]);
  await chooser.setFiles({
    name,
    mimeType: "application/octet-stream",
    buffer: Buffer.from(text, "utf8"),
  });
}

async function replaceWith(page: Page, name: string, text: string) {
  await chooseFile(page, name, text);
  await expect(dialog(page)).toBeVisible();
  await dialog(page).getByRole("button", { name: "Substituir" }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(status(page)).toHaveText(SAVED);
}

const undoIsEnabled = (page: Page) =>
  expect(page.getByRole("button", { name: /^Desfazer/ })).toHaveAttribute(
    "aria-disabled",
    "false",
  );

/** Quantos objetos a lista mostra, contados pelos botões que começam com o nome do tipo. */
const objectButtons = (page: Page, name: RegExp) =>
  list(page).getByRole("button", { name });

test("a casa mobiliada vai e volta byte a byte: exportar, importar, gravar, recarregar e exportar de novo (FR-133, SC-020)", async ({
  page,
  problems,
}) => {
  const file = houseText(furnishedHouse.objects);
  await open(page);
  await replaceWith(page, "mobiliada.json", file);

  expect((await record(page))?.text).toBe(file);
  await expect(
    list(page).getByRole("heading", { name: "Objetos" }),
  ).toBeVisible();
  await expect(objectButtons(page, /^Sofá/)).toHaveCount(1);
  expect(await exported(page)).toBe(file);

  await page.reload();
  await expect(NAME(page)).toBeVisible({ timeout: 15_000 });
  await expect(objectButtons(page, /^Sofá/)).toHaveCount(1);
  expect(await exported(page)).toBe(file);

  // Importar o que acabou de ser exportado dá a mesma casa e o mesmo texto.
  await replaceWith(page, "de-volta.json", await exported(page));
  expect((await record(page))?.text).toBe(file);
  expect(problems.cspViolations).toEqual([]);
  expect(problems.crossOriginRequests).toEqual([]);
});

test("a confirmação diz quantos objetos a casa atual tem, ao importar e ao voltar ao exemplo (US-010 cenário 4, FR-133)", async ({
  page,
}) => {
  await openWith(page, {
    revision: 2,
    text: houseText(furnishedHouse.objects),
  });
  const count = furnishedHouse.objects.length;

  await chooseFile(page, "outra.json", houseText([]));
  await expect(dialog(page)).toContainText(
    `A casa atual tem ${String(count)} objetos, que serão trocados junto com ela.`,
  );
  // O foco cai em "Cancelar": a janela descreve a troca para quem não a vê (NFR-003).
  await expect(dialog(page)).toHaveAccessibleDescription(
    new RegExp(`A casa atual tem ${String(count)} objetos`),
  );
  await dialog(page).getByRole("button", { name: "Cancelar" }).click();
  await expect(dialog(page)).toHaveCount(0);

  await openMenu(page);
  await page
    .getByRole("button", { name: "Voltar ao exemplo original" })
    .click();
  await expect(dialog(page)).toContainText(
    `A casa atual tem ${String(count)} objetos, que serão trocados junto com ela.`,
  );
  await dialog(page).getByRole("button", { name: "Substituir" }).click();
  await expect(dialog(page)).toHaveCount(0);

  // Sem objetos, a confirmação diz isso, e cancelar não troca nada.
  await openMenu(page);
  await page
    .getByRole("button", { name: "Voltar ao exemplo original" })
    .click();
  await expect(dialog(page)).toContainText("A casa atual não tem objetos.");
  await dialog(page).getByRole("button", { name: "Cancelar" }).click();
});

test("um arquivo da versão 1 é importado como casa sem objetos e gravado na versão 2 antes de trocar (EC-40, SC-011)", async ({
  page,
}) => {
  const version1 = versionOneText();
  await openWith(page, {
    revision: 3,
    text: houseText(furnishedHouse.objects),
  });
  await expect(objectButtons(page, /^Sofá/)).toHaveCount(1);

  await replaceWith(page, "antigo.json", version1);
  // "Salvo" já estava na tela antes da troca. A casa só muda depois de gravada: é ela que diz que a gravação acabou.
  await expect(objectButtons(page, /^Sofá/)).toHaveCount(0);

  const stored = await record(page);
  expect(stored?.text).toBe(houseText([]));
  expect(JSON.parse(stored?.text ?? "{}")).toMatchObject({
    formatVersion: 3,
    objects: [],
  });
  await expect(
    list(page).getByRole("heading", { name: "Objetos" }),
  ).toHaveCount(0);
  expect(await exported(page)).toBe(houseText([]));
});

test.describe("arquivos recusados com objetos (SEC-006, SEC-012)", () => {
  const good = houseText(furnishedHouse.objects);
  const hostileType = `${"a".repeat(50)}<img src=x onerror="window.__pwned=1">\u202E`;

  const cases: {
    name: string;
    text: string;
    detail: string | RegExp;
  }[] = [
    {
      name: "um tipo que o catálogo não conhece, longo e com marcação",
      text: withObjectList(good, (objects) =>
        objects.map((object, index) =>
          index === 1
            ? { ...object, type: hostileType, name: "Nome Secreto da Maria" }
            : object,
        ),
      ),
      detail: `O objeto 2 do arquivo tem um tipo que esta versão não conhece: “${"a".repeat(40)}”.`,
    },
    {
      name: "mais objetos que o limite",
      text: withObjectList(houseText(atLimit.objects), (objects) => [
        ...objects,
        { ...objects[0], id: "objeto-201" },
      ]),
      detail: "O arquivo tem objetos demais.",
    },
    {
      name: "o mesmo objeto duas vezes",
      text: withObjectList(good, (objects) => [...objects, objects[0]]),
      detail: `O objeto ${String(furnishedHouse.objects.length + 1)} do arquivo aparece repetido.`,
    },
    {
      name: "uma medida fora do que o catálogo aceita",
      text: withObjectList(good, (objects) =>
        objects.map((object, index) =>
          index === 0 ? { ...object, widthMm: 9_999_999 } : object,
        ),
      ),
      detail:
        "O objeto 1 do arquivo tem uma medida fora do que o Reforma3D aceita.",
    },
    {
      name: "um número grande demais para existir (1e999)",
      text: good.replace(/"xMm":-?\d+(\.\d+)?/, '"xMm":1e999'),
      detail: "O objeto 1 do arquivo não tem o formato esperado.",
    },
    {
      name: "uma chave __proto__ dentro de um objeto",
      text: good.replace(/"objects":\[\{/, '"objects":[{"__proto__":{"a":1},'),
      detail: "O objeto 1 do arquivo não tem o formato esperado.",
    },
    {
      name: "uma chave a mais no objeto",
      text: withObjectList(good, (objects) =>
        objects.map((object, index) =>
          index === 0 ? { ...object, extra: true } : object,
        ),
      ),
      detail: "O objeto 1 do arquivo não tem o formato esperado.",
    },
    {
      name: "a lista de objetos que não é uma lista",
      text: good.replace(
        /"objects":\[.*\],"budget"/s,
        '"objects":{"a":1},"budget"',
      ),
      detail: PROBLEMS,
    },
  ];

  test("cada recusa mostra o número do objeto, nunca o nome, e deixa casa, histórico e gravação como estavam", async ({
    page,
    problems,
  }) => {
    await openWith(page, { revision: 7, text: good });
    await rename(page, "Casa que fica");
    await expect(status(page)).toHaveText(SAVED);
    const before = await record(page);
    expect(before?.text).toContain("Casa que fica");

    for (const { name, text, detail } of cases) {
      await test.step(name, async () => {
        await chooseFile(page, "hostil.json", text);
        const box = dialog(page);
        await expect(
          box.getByRole("heading", { name: PROBLEMS }),
        ).toBeVisible();
        if (typeof detail === "string" && detail !== PROBLEMS)
          await expect(box).toContainText(detail);
        await expect(box).toContainText(NOTHING_CHANGED);
        await expect(box).not.toContainText("Maria");
        await expect(box).not.toContainText("Nome Secreto");
        await expect(box.locator("img")).toHaveCount(0);
        await expect(box.getByRole("button", { name: "Fechar" })).toBeFocused();
        await expect(
          box.getByRole("button", { name: "Substituir" }),
        ).toHaveCount(0);
        await box.getByRole("button", { name: "Fechar" }).click();
        await expect(dialog(page)).toHaveCount(0);

        await expect(NAME(page)).toHaveValue("Casa que fica");
        await expect(status(page)).toHaveText(SAVED);
        await undoIsEnabled(page);
        await expect(objectButtons(page, /^Sofá/)).toHaveCount(1);
        expect(await record(page)).toEqual(before);
      });
    }
    expect(
      await page.evaluate(
        () => (window as unknown as { __pwned?: number }).__pwned,
      ),
    ).toBeUndefined();
    expect(problems.cspViolations).toEqual([]);
  });

  test("a janela de recusa por objeto é acessível e não usa palavra proibida", async ({
    page,
  }) => {
    await open(page);
    const [first] = cases;
    if (!first) throw new Error("sem caso");
    await chooseFile(page, "hostil.json", first.text);
    await expect(
      dialog(page).getByRole("heading", { name: PROBLEMS }),
    ).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    const text = await page.evaluate(() => document.body.innerText);
    expect(forbiddenWordsIn(text)).toEqual([]);
  });

  test("um nome com marcação, que é válido, entra como texto e nada executa", async ({
    page,
    problems,
  }) => {
    const markup = `<img src=x onerror="window.__pwned=1">`;
    const text = withObjectList(good, (objects) =>
      objects.map((object, index) =>
        index === 0 ? { ...object, name: markup } : object,
      ),
    );
    await open(page);
    await replaceWith(page, "marcacao.json", text);
    await expect(
      list(page).getByRole("button", { name: markup }),
    ).toBeVisible();
    await expect(list(page).locator("img")).toHaveCount(0);
    expect(
      await page.evaluate(
        () => (window as unknown as { __pwned?: number }).__pwned,
      ),
    ).toBeUndefined();
    expect(problems.cspViolations).toEqual([]);
  });
});

test("'Voltar ao exemplo original' abre a casa sem objetos, grava e limpa o histórico (FR-144, EC-47)", async ({
  page,
  context,
}) => {
  const fresh = await context.newPage();
  await open(fresh);
  const example = await exported(fresh);
  await fresh.close();
  expect(JSON.parse(example)).toMatchObject({ objects: [] });

  await openWith(page, {
    revision: 5,
    text: houseText(furnishedHouse.objects),
  });
  await expect(objectButtons(page, /^Sofá/)).toHaveCount(1);
  await rename(page, "Mobiliada e mudada");
  await expect(status(page)).toHaveText(SAVED);

  await openMenu(page);
  await page
    .getByRole("button", { name: "Voltar ao exemplo original" })
    .click();
  await dialog(page).getByRole("button", { name: "Substituir" }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(status(page)).toHaveText(SAVED);

  await expect(
    list(page).getByRole("heading", { name: "Objetos" }),
  ).toHaveCount(0);
  await expect(objectButtons(page, /^Sofá/)).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Desfazer/ })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  expect((await record(page))?.text).toBe(example);
});

test("a casa no limite de objetos grava, reabre, exporta e importa de novo (SC-016, EC-49)", async ({
  page,
}) => {
  const file = houseText(atLimit.objects);
  expect((JSON.parse(file) as { objects: unknown[] }).objects).toHaveLength(
    200,
  );
  await open(page);
  await replaceWith(page, "no-limite.json", file);
  expect((await record(page))?.text).toBe(file);
  await expect(objectButtons(page, /^Sofá( \d+)?(, Sofá)?$/)).toHaveCount(10);

  await page.reload();
  await expect(NAME(page)).toBeVisible({ timeout: 15_000 });
  await expect(objectButtons(page, /^Sofá( \d+)?(, Sofá)?$/)).toHaveCount(10);
  expect(await exported(page)).toBe(file);

  await replaceWith(page, "no-limite-de-volta.json", file);
  expect((await record(page))?.text).toBe(file);
});
