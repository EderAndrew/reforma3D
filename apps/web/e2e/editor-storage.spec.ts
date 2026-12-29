import AxeBuilder from "@axe-core/playwright";
import type { BrowserContext, Locator, Page } from "@playwright/test";

import { forbiddenWordsIn } from "../features/house-viewer/review-texts";

import { expect, test } from "./fixtures";

/**
 * Guardar e reabrir a casa em `/visualizacao` (SPEC-004, US-009 cenários 1 a 5 e 9, SC-015, EC-46 a EC-48, EC-73, V13).
 * O nome do projeto é a alteração mais curta que passa por todo o caminho: campo, store, fila, IndexedDB. A cena 3D não
 * é o assunto aqui, e os testes só esperam a barra.
 */

const NAME = (page: Page) =>
  page.getByRole("textbox", { name: "Nome do projeto" });
const status = (page: Page) => page.locator("[data-save-status]");
const SAVED = "Salvo neste navegador";
const UNCHANGED = "Nenhuma mudança para salvar";
const FAILED = "Não foi possível salvar";
const OTHER_TAB = "Este projeto mudou em outra aba";
const DISABLED = "Mudanças não serão salvas: os dados guardados têm problema";
const DAMAGED =
  "Não conseguimos abrir o projeto salvo neste navegador. Nada foi apagado.";

async function open(page: Page) {
  await page.goto("/visualizacao");
  await expect(NAME(page)).toBeVisible({ timeout: 15_000 });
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
      new Promise<{ revision: number; text: string } | null>(
        (resolve, reject) => {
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
              resolve(
                (get.result ?? null) as {
                  revision: number;
                  text: string;
                } | null,
              );
            };
          };
        },
      ),
  );

const seed = (page: Page, value: unknown) =>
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

async function exampleName(context: BrowserContext) {
  const page = await context.newPage();
  await open(page);
  const name = await NAME(page).inputValue();
  await page.close();
  return name;
}

test("reabre a casa idêntica, com o histórico vazio (US-009 cenário 1)", async ({
  page,
}) => {
  await open(page);
  await expect(status(page)).toHaveText(UNCHANGED);
  await rename(page, "Casa da Rua Nova");
  await expect(status(page)).toHaveText(SAVED);

  await page.reload();
  await expect(NAME(page)).toHaveValue("Casa da Rua Nova");
  await expect(status(page)).toHaveText(SAVED);
  await expect(page.getByRole("button", { name: /^Desfazer/ })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await expect(page.getByRole("button", { name: /^Refazer/ })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  // O que foi gravado é o texto do contrato, sem o que se calcula.
  const stored = await record(page);
  expect(stored?.revision).toBe(1);
  expect(Object.keys(JSON.parse(stored?.text ?? "{}") as object)).toEqual([
    "format",
    "formatVersion",
    "project",
    "appearance",
    "objects",
    "budget",
  ]);
});

test("várias alterações seguidas viram uma casa só, a mais nova (FR-133)", async ({
  page,
}) => {
  await open(page);
  for (const name of ["Um", "Dois", "Três", "Quatro"]) await rename(page, name);
  await expect(status(page)).toHaveText(SAVED);
  await page.reload();
  await expect(NAME(page)).toHaveValue("Quatro");
});

test.describe("dado guardado com problema (EC-48)", () => {
  test.beforeEach(async ({ page }) => {
    await open(page);
    await seed(page, { revision: 4, text: '{"isto":"não é uma casa"}' });
    await page.reload();
    await expect(page.getByText(DAMAGED)).toBeVisible({ timeout: 15_000 });
  });

  test("nenhuma casa abre, e nada foi apagado", async ({ page }) => {
    await expect(NAME(page)).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Baixar os dados guardados" }),
    ).toBeFocused();
    expect((await record(page))?.revision).toBe(4);
  });

  test("baixar entrega o texto guardado, sem mudar nada", async ({ page }) => {
    const download = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "Baixar os dados guardados" })
      .click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(
      /^casa-reforma3d-\d{4}-\d{2}-\d{2}-\d{4}\.json$/,
    );
    const path = await file.path();
    const { readFile } = await import("node:fs/promises");
    expect(await readFile(path, "utf8")).toBe('{"isto":"não é uma casa"}');
    expect((await record(page))?.revision).toBe(4);
  });

  test("apagar e começar abre o exemplo e remove o registro", async ({
    page,
  }) => {
    await page.getByRole("button", { name: "Apagar e começar" }).click();
    await expect(NAME(page)).toBeVisible();
    await expect(status(page)).toHaveText(UNCHANGED);
    expect(await record(page)).toBeNull();
  });

  test("continuar com a gravação desligada: nenhuma alteração a religa (EC-73)", async ({
    page,
  }) => {
    await page
      .getByRole("button", { name: "Continuar com a gravação desligada" })
      .click();
    await expect(status(page)).toHaveText(DISABLED);
    for (const name of ["A", "B", "C"]) await rename(page, name);
    await page.getByRole("button", { name: /^Desfazer/ }).click();
    await expect(status(page)).toHaveText(DISABLED);
    const stored = await record(page);
    expect(stored).toEqual({ revision: 4, text: '{"isto":"não é uma casa"}' });
    // Os dados guardados ainda podem ser baixados, e a página reaberta pergunta de novo.
    await expect(
      page.getByRole("button", { name: "Baixar os dados guardados" }),
    ).toBeVisible();
    await page.reload();
    await expect(page.getByText(DAMAGED)).toBeVisible();
  });
});

test("registro de outra versão também não é aberto nem apagado", async ({
  page,
}) => {
  await open(page);
  await seed(page, {
    revision: 2,
    text: JSON.stringify({ format: "reforma3d-house", formatVersion: 4 }),
  });
  await page.reload();
  await expect(page.getByText(DAMAGED)).toBeVisible({ timeout: 15_000 });
  expect((await record(page))?.revision).toBe(2);
});

/** Baixa pelo botão e devolve o texto do arquivo. */
async function downloadedText(page: Page, button: Locator) {
  const download = page.waitForEvent("download");
  await button.click();
  const path = await (await download).path();
  const { readFile } = await import("node:fs/promises");
  return readFile(path, "utf8");
}

test("revisão ilegível com uma casa válida também não abre como casa, e o texto pode ser baixado (H08, M04)", async ({
  page,
}) => {
  await open(page);
  await rename(page, "Casa boa");
  await expect(status(page)).toHaveText(SAVED);
  const text = (await record(page))?.text ?? "";
  await seed(page, { revision: "1", text });
  await page.reload();
  await expect(page.getByText(DAMAGED)).toBeVisible({ timeout: 15_000 });
  await expect(NAME(page)).toHaveCount(0);
  expect(
    await downloadedText(
      page,
      page.getByRole("button", { name: "Baixar os dados guardados" }),
    ),
  ).toBe(text);
});

test("registro danificado no meio da edição desliga a gravação sem acusar outra aba (H08, M03, M04)", async ({
  page,
}) => {
  await open(page);
  await rename(page, "Antes");
  await expect(status(page)).toHaveText(SAVED);
  await seed(page, { revision: "x", text: "dado guardado" });

  await rename(page, "Depois");
  await expect(status(page)).toHaveText(DISABLED);
  await expect(page.getByText(OTHER_TAB)).toHaveCount(0);
  expect(await record(page)).toEqual({
    revision: "x",
    text: "dado guardado",
  });

  // O dado pode ser baixado na barra e na confirmação de apagar, antes de qualquer substituição.
  expect(
    await downloadedText(
      page,
      page.getByRole("button", { name: "Baixar os dados guardados" }),
    ),
  ).toBe("dado guardado");
  await page.getByText("Arquivo", { exact: true }).click();
  await page.getByRole("button", { name: "Apagar dados salvos" }).click();
  const dialog = page.getByRole("dialog");
  expect(
    await downloadedText(
      page,
      dialog.getByRole("button", { name: "Baixar os dados guardados" }),
    ),
  ).toBe("dado guardado");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Cancelar" }).click();
  expect(await record(page)).toEqual({
    revision: "x",
    text: "dado guardado",
  });
});

test("sem IndexedDB: abre o exemplo com aviso fixo, e edita sem guardar", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "indexedDB", { value: undefined });
  });
  await open(page);
  await expect(
    page.getByText(/Nada será salvo, e as mudanças se perdem/),
  ).toBeVisible();
  await rename(page, "Só nesta página");
  await expect(page.getByRole("button", { name: "Arquivo" })).toHaveCount(0);
});

test("IndexedDB que falha ao gravar: avisa, e tentar de novo salva (FR-135)", async ({
  page,
}) => {
  await open(page);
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
  await rename(page, "Não vai gravar");
  await expect(status(page)).toHaveText(FAILED);
  await expect(
    page.getByRole("button", { name: "Tentar de novo" }),
  ).toBeVisible();
  expect(await record(page)).toBeNull();

  await page.evaluate(() => {
    (window as unknown as { __restore: () => void }).__restore();
  });
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(status(page)).toHaveText(SAVED);
  expect((await record(page))?.revision).toBe(1);
});

test("duas abas: a segunda a gravar não sobrescreve sem escolha (US-009 cenário 4, EC-46, EC-47)", async ({
  context,
}) => {
  const first = await context.newPage();
  const second = await context.newPage();
  await open(first);
  await open(second);

  await rename(first, "Da primeira aba");
  await expect(status(first)).toHaveText(SAVED);

  await rename(second, "Da segunda aba");
  await expect(status(second)).toHaveText(OTHER_TAB);
  expect(JSON.parse((await record(second))?.text ?? "{}")).toMatchObject({
    project: { name: "Da primeira aba" },
  });
  // Com o conflito, nada mais é gravado até a pessoa escolher.
  await rename(second, "Ainda da segunda");
  await expect(status(second)).toHaveText(OTHER_TAB);
  expect(JSON.parse((await record(second))?.text ?? "{}")).toMatchObject({
    project: { name: "Da primeira aba" },
  });

  await second.getByRole("button", { name: "Abrir a outra" }).click();
  await expect(NAME(second)).toHaveValue("Da primeira aba");
  await expect(status(second)).toHaveText(SAVED);

  // Agora é a primeira que está atrás, e ela escolhe manter a sua.
  await rename(second, "Segunda de novo");
  await expect(status(second)).toHaveText(SAVED);
  await rename(first, "Primeira insiste");
  await expect(status(first)).toHaveText(OTHER_TAB);
  await first.getByRole("button", { name: "Manter esta" }).click();
  await expect(status(first)).toHaveText(SAVED);
  expect(JSON.parse((await record(first))?.text ?? "{}")).toMatchObject({
    project: { name: "Primeira insiste" },
  });
});

test.describe("apagar dados salvos (US-009 cenário 5, FR-136, FR-137)", () => {
  test("pede confirmação, com o foco em Cancelar, e cancelar não apaga", async ({
    page,
  }) => {
    await open(page);
    await rename(page, "Para guardar");
    await expect(status(page)).toHaveText(SAVED);

    await page.getByText("Arquivo", { exact: true }).click();
    await expect(
      page.getByText(/Este projeto fica salvo só neste navegador/),
    ).toBeVisible();
    await page.getByRole("button", { name: "Apagar dados salvos" }).click();
    const dialog = page.getByRole("dialog");
    await expect(
      dialog.getByText(
        "Apagar o projeto salvo neste navegador? Isso não pode ser desfeito.",
      ),
    ).toBeVisible();
    await expect(
      dialog.getByRole("button", { name: "Cancelar" }),
    ).toBeFocused();

    await dialog.getByRole("button", { name: "Cancelar" }).click();
    await expect(NAME(page)).toHaveValue("Para guardar");
    expect((await record(page))?.revision).toBe(1);
  });

  test("apagar abre o exemplo original, limpa o histórico e só grava na próxima alteração", async ({
    page,
    context,
  }) => {
    const original = await exampleName(context);
    await open(page);
    await rename(page, "Para apagar");
    await expect(status(page)).toHaveText(SAVED);
    await expect(
      page.getByRole("button", { name: /^Desfazer/ }),
    ).toHaveAttribute("aria-disabled", "false");
    const before = (await record(page))?.revision ?? 0;

    await page.getByText("Arquivo", { exact: true }).click();
    await page.getByRole("button", { name: "Apagar dados salvos" }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Apagar" })
      .click();

    await expect(NAME(page)).toHaveValue(original);
    await expect(status(page)).toHaveText(UNCHANGED);
    await expect(
      page.getByRole("button", { name: /^Desfazer/ }),
    ).toHaveAttribute("aria-disabled", "true");
    expect(await record(page)).toBeNull();

    await page.reload();
    await expect(NAME(page)).toHaveValue(original);
    expect(await record(page)).toBeNull();

    await rename(page, "De novo");
    await expect(status(page)).toHaveText(SAVED);
    // A revisão não recomeça depois de apagar, ou uma aba antiga gravaria por cima (P01, ADR-0011).
    expect((await record(page))?.revision).toBeGreaterThan(before);
  });

  test("apagar logo depois de alterar não deixa a gravação renascer (US-009 cenário 9)", async ({
    page,
  }) => {
    await open(page);
    await rename(page, "Alterada e apagada");
    // Sem esperar a situação: o apagar chega com a gravação ainda a caminho.
    await page.getByText("Arquivo", { exact: true }).click();
    await page.getByRole("button", { name: "Apagar dados salvos" }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Apagar" })
      .click();
    await expect(status(page)).toHaveText(UNCHANGED);
    await page.waitForTimeout(500);
    expect(await record(page)).toBeNull();
    await page.reload();
    await expect(NAME(page)).not.toHaveValue("Alterada e apagada");
  });
});

/** Sem violação de acessibilidade nem palavra proibida em cada tela nova (contracts/ui-editor.md § Nunca). */
async function accessible(page: Page) {
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  const text = await page.evaluate(() => document.body.innerText);
  expect(forbiddenWordsIn(text)).toEqual([]);
}

test("as telas da gravação são acessíveis: barra, menu, confirmação, dado com problema e gravação desligada", async ({
  page,
}) => {
  await open(page);
  await rename(page, "Acessível");
  await expect(status(page)).toHaveText(SAVED);
  await accessible(page);

  await page.getByText("Arquivo", { exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Apagar dados salvos" }),
  ).toBeVisible();
  await accessible(page);
  // `Esc` fecha o menu e devolve o foco ao botão.
  await page.getByRole("button", { name: "Apagar dados salvos" }).focus();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Apagar dados salvos" }),
  ).toBeHidden();
  await expect(page.getByText("Arquivo", { exact: true })).toBeFocused();

  await page.getByText("Arquivo", { exact: true }).click();
  await page.getByRole("button", { name: "Apagar dados salvos" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await accessible(page);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  expect((await record(page))?.revision).toBe(1);

  await seed(page, { revision: 9, text: "lixo" });
  await page.reload();
  await expect(page.getByText(DAMAGED)).toBeVisible({ timeout: 15_000 });
  await expect(
    page.getByRole("heading", { level: 1, name: "Casa de exemplo" }),
  ).toBeVisible();
  await accessible(page);

  await page
    .getByRole("button", { name: "Continuar com a gravação desligada" })
    .click();
  await expect(status(page)).toHaveText(DISABLED);
  await accessible(page);
});

test("em tela estreita, o menu aberto não faz a página rolar para o lado", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await open(page);
  await page.getByText("Arquivo", { exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Apagar dados salvos" }),
  ).toBeVisible();
  const widths = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }));
  expect(widths.scroll).toBeLessThanOrEqual(widths.client);
});
