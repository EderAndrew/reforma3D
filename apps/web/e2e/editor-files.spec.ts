import { readFile } from "node:fs/promises";

import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";

import { forbiddenWordsIn } from "../features/house-viewer/review-texts";

import { expect, test } from "./fixtures";

/**
 * Exportar, importar e restaurar em `/visualizacao` (SPEC-004, US-009 cenários 6 a 8, 10 e 11, FR-140 a FR-147, EC-61,
 * EC-71, EC-83, EC-84, SEC-007, SC-020, SC-027, V14). O nome do projeto é a alteração mais curta que passa por todo o
 * caminho. A cena 3D não é o assunto aqui, e os testes só esperam a barra.
 */

const NAME = (page: Page) =>
  page.getByRole("textbox", { name: "Nome do projeto" });
const status = (page: Page) => page.locator("[data-save-status]");
const dialog = (page: Page) => page.getByRole("dialog");
const SAVED = "Salvo neste navegador";
const UNCHANGED = "Nenhuma mudança para salvar";
const FAILED = "Não foi possível salvar";
const OTHER_TAB = "Este projeto mudou em outra aba";
const FILE_NAME = /^casa-reforma3d-\d{4}-\d{2}-\d{2}-\d{4}\.json$/;

async function open(page: Page) {
  await page.goto("/visualizacao");
  await expect(NAME(page)).toBeVisible({ timeout: 15_000 });
}

async function rename(page: Page, name: string) {
  await NAME(page).fill(name);
  await NAME(page).press("Enter");
  await expect(NAME(page)).toHaveValue(name);
}

const openMenu = (page: Page) =>
  page.getByText("Arquivo", { exact: true }).click();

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

/** "Exportar para arquivo" pelo menu, lendo o que o navegador baixou. */
async function exported(page: Page) {
  await openMenu(page);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Exportar para arquivo" }).click(),
  ]);
  return {
    name: download.suggestedFilename(),
    text: await readFile(await download.path(), "utf8"),
  };
}

interface Upload {
  readonly name: string;
  readonly text?: string;
  readonly buffer?: Buffer;
}

/** "Abrir projeto salvo em arquivo" pelo menu, escolhendo o arquivo no seletor, como a pessoa faria. */
async function chooseFile(page: Page, { name, text, buffer }: Upload) {
  await openMenu(page);
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page
      .getByRole("button", { name: "Abrir projeto salvo em arquivo" })
      .click(),
  ]);
  await chooser.setFiles({
    name,
    // O tipo do arquivo não é conferido: o mesmo vale para qualquer um.
    mimeType: "application/octet-stream",
    buffer: buffer ?? Buffer.from(text ?? "", "utf8"),
  });
}

interface FileShape {
  project: { name: string; rooms: { id: string }[] };
  appearance: { floors: unknown[]; walls: unknown[] };
}

/** O arquivo exportado, mudado só no que o teste precisa. As chaves seguem na ordem do texto exportado. */
function edited(text: string, change: (file: FileShape) => void): string {
  const file = JSON.parse(text) as FileShape;
  change(file);
  return JSON.stringify(file);
}

const withColors = (text: string, name: string) =>
  edited(text, (file) => {
    file.project.name = name;
    file.appearance.floors = file.project.rooms
      .slice(0, 2)
      .map(({ id }, index) => ({
        color: index === 0 ? "#dcbf9c" : "#c3d9e8",
        roomId: id,
      }))
      // Listas são conjuntos, gravados em ordem de identificador (contracts/house-file.md § Regras).
      .sort((a, b) => (a.roomId < b.roomId ? -1 : 1));
  });

/** Sem violação de acessibilidade nem palavra proibida em cada tela nova (contracts/ui-editor.md § Nunca). */
async function accessible(page: Page) {
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  const text = await page.evaluate(() => document.body.innerText);
  expect(forbiddenWordsIn(text)).toEqual([]);
}

const undoIsDisabled = (page: Page) =>
  expect(page.getByRole("button", { name: /^Desfazer/ })).toHaveAttribute(
    "aria-disabled",
    "true",
  );

/** Faz toda gravação nova falhar, como um armazenamento cheio. Devolve como desfazer. */
const breakStorage = (page: Page) =>
  page.evaluate(() => {
    // eslint-disable-next-line @typescript-eslint/unbound-method -- o método volta ao mesmo protótipo, e nunca é chamado solto
    const original = IDBObjectStore.prototype.put;
    (window as unknown as { __restore: () => void }).__restore = () => {
      IDBObjectStore.prototype.put = original;
    };
    IDBObjectStore.prototype.put = () => {
      throw new DOMException("cheio", "QuotaExceededError");
    };
  });
const fixStorage = (page: Page) =>
  page.evaluate(() => {
    (window as unknown as { __restore: () => void }).__restore();
  });

test.describe("exportar", () => {
  test("baixa o arquivo com o nome da hora local, sem dado do projeto, e o texto é o mesmo do navegador (FR-140, EC-83)", async ({
    page,
  }) => {
    await open(page);
    await rename(page, "Casa da Maria Rua das Flores");
    await expect(status(page)).toHaveText(SAVED);
    const file = await exported(page);
    expect(file.name).toMatch(FILE_NAME);
    expect(file.name).not.toMatch(/maria|flores/i);
    // O mesmo texto vai para o navegador e para o arquivo (R-11, R-12).
    expect(file.text).toBe((await record(page))?.text);
    expect(Object.keys(JSON.parse(file.text) as object)).toEqual([
      "format",
      "formatVersion",
      "project",
      "appearance",
      "objects",
      "budget",
    ]);
  });

  test("avisa que o arquivo contém a planta e não tem senha, e que abrir não lê plantas, imagens nem PDF (SEC-014, FR-146)", async ({
    page,
  }) => {
    await open(page);
    await openMenu(page);
    await expect(
      page.getByText(
        "O arquivo contém a planta deste projeto e não tem senha.",
      ),
    ).toBeVisible();
    await expect(
      page.getByText(
        "Abre projetos exportados por este editor. Não lê plantas, imagens nem PDF.",
      ),
    ).toBeVisible();
    await accessible(page);
  });

  test("exportar não altera nada: a gravação, o histórico e o nome continuam iguais", async ({
    page,
  }) => {
    await open(page);
    await rename(page, "Antes de exportar");
    await expect(status(page)).toHaveText(SAVED);
    const before = await record(page);
    await exported(page);
    await expect(status(page)).toHaveText(SAVED);
    expect(await record(page)).toEqual(before);
    await expect(
      page.getByRole("button", { name: /^Desfazer/ }),
    ).toHaveAttribute("aria-disabled", "false");
  });

  test("com a gravação falha, 'Exportar' está na barra e funciona (FR-135, EC-65)", async ({
    page,
  }) => {
    await open(page);
    await breakStorage(page);
    await rename(page, "Não vai gravar");
    await expect(status(page)).toHaveText(FAILED);
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Exportar", exact: true }).click(),
    ]);
    const text = await readFile(await download.path(), "utf8");
    expect(JSON.parse(text)).toMatchObject({
      project: { name: "Não vai gravar" },
    });
    expect(await record(page)).toBeNull();
  });
});

test.describe("abrir projeto salvo em arquivo", () => {
  test("ida e volta idêntica, com nome, cores e confirmações, e sem exceção de CSP nem requisição de fora (US-009 cenário 6, FR-143, SC-020, SEC-007)", async ({
    page,
    problems,
  }) => {
    await open(page);
    const original = await exported(page);
    const file = withColors(original.text, "Casa que veio do arquivo");

    await chooseFile(page, { name: "minha-casa.json", text: file });
    await expect(dialog(page)).toBeVisible();
    await dialog(page).getByRole("button", { name: "Substituir" }).click();
    await expect(dialog(page)).toHaveCount(0);

    await expect(NAME(page)).toHaveValue("Casa que veio do arquivo");
    await expect(status(page)).toHaveText(SAVED);
    await undoIsDisabled(page);
    // O que ficou gravado é o texto do arquivo, e exportar de novo devolve o mesmo.
    expect((await record(page))?.text).toBe(file);
    expect((await exported(page)).text).toBe(file);

    await page.reload();
    await expect(NAME(page)).toHaveValue("Casa que veio do arquivo");
    expect((await record(page))?.text).toBe(file);

    expect(problems.cspViolations).toEqual([]);
    expect(problems.crossOriginRequests).toEqual([]);
  });

  test("a confirmação mostra o projeto atual, o do arquivo e o nome do arquivo, e cancelar não muda nada (FR-142, FR-147, SC-027)", async ({
    page,
  }) => {
    await open(page);
    await rename(page, "Casa atual");
    await expect(status(page)).toHaveText(SAVED);
    const before = await record(page);
    const file = withColors((await exported(page)).text, "Casa do arquivo");

    await chooseFile(page, { name: "outra-casa.json", text: file });
    const box = dialog(page);
    await expect(
      box.getByRole("heading", { name: "Substituir o projeto?" }),
    ).toBeVisible();
    await expect(box).toContainText("Projeto atual: Casa atual.");
    await expect(box).toContainText(
      "Projeto do arquivo: Casa do arquivo, em outra-casa.json.",
    );
    await expect(box).toContainText(
      "O projeto atual será substituído, e o histórico, limpo.",
    );
    // Quem troca nunca recebe o foco inicial.
    await expect(box.getByRole("button", { name: "Cancelar" })).toBeFocused();
    await accessible(page);

    await box.getByRole("button", { name: "Cancelar" }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(NAME(page)).toHaveValue("Casa atual");
    expect(await record(page)).toEqual(before);
    await expect(status(page)).toHaveText(SAVED);

    // `Esc` também cancela.
    await chooseFile(page, { name: "outra-casa.json", text: file });
    await expect(dialog(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toHaveCount(0);
    await expect(NAME(page)).toHaveValue("Casa atual");
    expect(await record(page)).toEqual(before);
  });

  test("projetos com o mesmo nome continuam distintos na confirmação (EC-84)", async ({
    page,
  }) => {
    await open(page);
    await rename(page, "Mesmo nome");
    const file = (await exported(page)).text;
    await chooseFile(page, { name: "mesmo-nome.json", text: file });
    const box = dialog(page);
    await expect(box).toContainText("Projeto atual: Mesmo nome.");
    await expect(box).toContainText(
      "Projeto do arquivo: Mesmo nome, em mesmo-nome.json.",
    );
    await box.getByRole("button", { name: "Cancelar" }).click();
  });

  test("o nome do arquivo com marcação aparece só como texto, e um nome longo não estoura a janela (EC-84, SEC-012)", async ({
    page,
  }) => {
    await open(page);
    const file = (await exported(page)).text;
    const name = `<img src=x onerror="document.title='x'">${"a".repeat(180)}.json`;
    await chooseFile(page, { name, text: file });
    const box = dialog(page);
    await expect(box).toContainText(`<img src=x onerror="document.title='x'">`);
    await expect(box.locator("img")).toHaveCount(0);
    expect(await page.title()).not.toBe("x");
    const fits = await box.evaluate(
      (element) => element.scrollWidth <= element.clientWidth,
    );
    expect(fits).toBe(true);
    await box.getByRole("button", { name: "Cancelar" }).click();
  });

  test("'Exportar antes' baixa a casa atual e deixa a janela aberta (FR-142)", async ({
    page,
  }) => {
    await open(page);
    await rename(page, "Casa para guardar antes");
    await expect(status(page)).toHaveText(SAVED);
    const file = withColors((await exported(page)).text, "Casa nova");
    await chooseFile(page, { name: "nova.json", text: file });
    const box = dialog(page);
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      box.getByRole("button", { name: "Exportar antes" }).click(),
    ]);
    const text = await readFile(await download.path(), "utf8");
    expect(JSON.parse(text)).toMatchObject({
      project: { name: "Casa para guardar antes" },
    });
    await expect(box).toBeVisible();
    await expect(NAME(page)).toHaveValue("Casa para guardar antes");
    await box.getByRole("button", { name: "Substituir" }).click();
    await expect(NAME(page)).toHaveValue("Casa nova");
  });

  test("substituir limpa o histórico: nada antes do arquivo pode ser desfeito (US-009 cenário 6)", async ({
    page,
  }) => {
    await open(page);
    await rename(page, "Uma alteração");
    await expect(
      page.getByRole("button", { name: /^Desfazer/ }),
    ).toHaveAttribute("aria-disabled", "false");
    const file = withColors((await exported(page)).text, "Do arquivo");
    await chooseFile(page, { name: "a.json", text: file });
    await dialog(page).getByRole("button", { name: "Substituir" }).click();
    await expect(NAME(page)).toHaveValue("Do arquivo");
    await undoIsDisabled(page);
    await expect(
      page.getByRole("button", { name: /^Refazer/ }),
    ).toHaveAttribute("aria-disabled", "true");
  });
});

test.describe("arquivo recusado (US-009 cenário 7, FR-141, SEC-013, SC-027)", () => {
  const cases: {
    name: string;
    title: string;
    upload: (valid: string) => Upload;
  }[] = [
    {
      name: "texto qualquer",
      title: "Este arquivo não é um projeto salvo pelo Reforma3D.",
      upload: () => ({ name: "carta.txt", text: "Olá, isto é uma carta." }),
    },
    {
      name: "imagem (o tipo não é conferido)",
      title: "Este arquivo não é um projeto salvo pelo Reforma3D.",
      upload: () => ({
        name: "planta.png",
        buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      }),
    },
    {
      name: "JSON de outra coisa",
      title: "Este arquivo não é um projeto salvo pelo Reforma3D.",
      upload: () => ({ name: "outro.json", text: '{"nome":"outra coisa"}' }),
    },
    {
      name: "versão que ainda não abrimos",
      title: "Este arquivo é de uma versão que ainda não abrimos.",
      upload: (valid) => ({
        name: "futuro.json",
        text: valid.replace('"formatVersion":3', '"formatVersion":4'),
      }),
    },
    {
      name: "maior que o limite",
      title: "Este arquivo é grande demais.",
      upload: () => ({
        name: "enorme.json",
        buffer: Buffer.alloc(4_194_305, "a"),
      }),
    },
    {
      name: "campo a mais",
      title: "Este arquivo tem problemas.",
      upload: (valid) => ({
        name: "campo-a-mais.json",
        text: valid.replace(/^\{/, '{"extra":true,'),
      }),
    },
    {
      name: "cor inválida",
      title: "Este arquivo tem problemas.",
      upload: (valid) => ({
        name: "cor.json",
        text: edited(valid, (file) => {
          file.appearance.floors = [
            { color: "vermelho", roomId: file.project.rooms[0]?.id },
          ];
        }),
      }),
    },
    {
      name: "referência a um ambiente que não existe",
      title: "Este arquivo tem problemas.",
      upload: (valid) => ({
        name: "sem-ambiente.json",
        text: edited(valid, (file) => {
          file.appearance.floors = [{ color: "#dcbf9c", roomId: "nao-existe" }];
        }),
      }),
    },
  ];

  for (const { name, title, upload } of cases) {
    test(`recusa ${name}, e deixa a casa, o histórico e a gravação como estavam`, async ({
      page,
    }) => {
      await open(page);
      await rename(page, "Casa que fica");
      await expect(status(page)).toHaveText(SAVED);
      const valid = (await exported(page)).text;
      const before = await record(page);

      await chooseFile(page, upload(valid));
      const box = dialog(page);
      await expect(box.getByRole("heading", { name: title })).toBeVisible();
      await expect(box).toContainText("Nada foi alterado.");
      await expect(box.getByRole("button", { name: "Fechar" })).toBeFocused();
      // Nenhuma recusa oferece trocar.
      await expect(box.getByRole("button", { name: "Substituir" })).toHaveCount(
        0,
      );
      await box.getByRole("button", { name: "Fechar" }).click();

      await expect(dialog(page)).toHaveCount(0);
      await expect(NAME(page)).toHaveValue("Casa que fica");
      await expect(status(page)).toHaveText(SAVED);
      await expect(
        page.getByRole("button", { name: /^Desfazer/ }),
      ).toHaveAttribute("aria-disabled", "false");
      expect(await record(page)).toEqual(before);
    });
  }

  test("um projeto inválido lista até 10 problemas, em texto fixo", async ({
    page,
  }) => {
    await open(page);
    const valid = (await exported(page)).text;
    const broken = edited(valid, (file) => {
      const project = file.project as unknown as {
        walls: { id: string }[];
      };
      project.walls = project.walls.map((wall) => ({
        ...wall,
        id: "repetida",
      }));
    });
    await chooseFile(page, { name: "quebrado.json", text: broken });
    const box = dialog(page);
    await expect(
      box.getByRole("heading", { name: "Este arquivo tem problemas." }),
    ).toBeVisible();
    const items = box.getByRole("listitem");
    expect(await items.count()).toBeGreaterThan(0);
    expect(await items.count()).toBeLessThanOrEqual(10);
    await accessible(page);
    await box.getByRole("button", { name: "Fechar" }).click();
  });

  test("escolher o mesmo arquivo de novo depois de uma recusa abre a janela outra vez", async ({
    page,
  }) => {
    await open(page);
    for (let attempt = 0; attempt < 2; attempt += 1) {
      await chooseFile(page, { name: "igual.txt", text: "não é uma casa" });
      await expect(dialog(page)).toBeVisible();
      await dialog(page).getByRole("button", { name: "Fechar" }).click();
      await expect(dialog(page)).toHaveCount(0);
    }
  });
});

test.describe("voltar ao exemplo original (FR-144)", () => {
  test("pergunta com o nome do projeto atual, e só troca depois de gravar", async ({
    page,
    context,
  }) => {
    const fresh = await context.newPage();
    await open(fresh);
    const exampleName = await NAME(fresh).inputValue();
    const example = (await exported(fresh)).text;
    await fresh.close();

    await open(page);
    await rename(page, "Minha reforma");
    await expect(status(page)).toHaveText(SAVED);

    await openMenu(page);
    await page
      .getByRole("button", { name: "Voltar ao exemplo original" })
      .click();
    const box = dialog(page);
    await expect(
      box.getByRole("heading", { name: "Voltar ao exemplo original?" }),
    ).toBeVisible();
    await expect(box).toContainText(
      "Suas mudanças em Minha reforma serão substituídas, e o histórico, limpo.",
    );
    await expect(box.getByRole("button", { name: "Cancelar" })).toBeFocused();
    await accessible(page);

    // Cancelar não muda nada.
    await box.getByRole("button", { name: "Cancelar" }).click();
    await expect(NAME(page)).toHaveValue("Minha reforma");

    await openMenu(page);
    await page
      .getByRole("button", { name: "Voltar ao exemplo original" })
      .click();
    await dialog(page).getByRole("button", { name: "Substituir" }).click();
    await expect(NAME(page)).toHaveValue(exampleName);
    await expect(status(page)).toHaveText(SAVED);
    await undoIsDisabled(page);
    expect((await record(page))?.text).toBe(example);
  });
});

test.describe("outra aba gravou antes (FR-142, EC-46, EC-61)", () => {
  test("a troca para com o aviso da outra aba, sem oferecer seguir sem salvar", async ({
    context,
  }) => {
    const first = await context.newPage();
    const second = await context.newPage();
    await open(first);
    await open(second);
    const original = await NAME(first).inputValue();
    const file = withColors((await exported(first)).text, "Casa do arquivo");

    await rename(second, "Gravada na segunda aba");
    await expect(status(second)).toHaveText(SAVED);

    await chooseFile(first, { name: "a.json", text: file });
    await dialog(first).getByRole("button", { name: "Substituir" }).click();

    await expect(dialog(first)).toHaveCount(0);
    await expect(status(first)).toHaveText(OTHER_TAB);
    await expect(NAME(first)).toHaveValue(original);
    await expect(
      first.getByRole("button", { name: "Abrir a outra" }),
    ).toBeVisible();
    await expect(
      first.getByRole("button", { name: "Continuar sem salvar" }),
    ).toHaveCount(0);
    // O que a outra aba gravou continua lá.
    expect(JSON.parse((await record(first))?.text ?? "{}")).toMatchObject({
      project: { name: "Gravada na segunda aba" },
    });
  });
});

test.describe("só a gravação falhou (EC-71, FR-145, V14)", () => {
  async function failingImport(page: Page) {
    await open(page);
    await rename(page, "Casa anterior");
    await expect(status(page)).toHaveText(SAVED);
    const before = await record(page);
    const file = withColors((await exported(page)).text, "Casa nova");
    await breakStorage(page);
    await chooseFile(page, { name: "nova.json", text: file });
    await dialog(page).getByRole("button", { name: "Substituir" }).click();
    // A gravação falha de verdade antes de o teste mexer no armazenamento.
    await expect(
      dialog(page).getByRole("heading", {
        name: "Não foi possível salvar o outro projeto. Nada foi trocado.",
      }),
    ).toBeVisible();
    return { before, file };
  }

  test("avisa que nada foi trocado, e cancelar deixa tudo como estava, sem segunda confirmação", async ({
    page,
  }) => {
    const { before } = await failingImport(page);
    const box = dialog(page);
    await expect(
      box.getByRole("heading", {
        name: "Não foi possível salvar o outro projeto. Nada foi trocado.",
      }),
    ).toBeVisible();
    await expect(box.getByRole("button", { name: "Cancelar" })).toBeFocused();
    await accessible(page);

    await box.getByRole("button", { name: "Cancelar" }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(NAME(page)).toHaveValue("Casa anterior");
    await expect(status(page)).toHaveText(SAVED);
    await fixStorage(page);
    expect(await record(page)).toEqual(before);
  });

  test("'Tentar de novo' grava a casa nova assim que o armazenamento volta", async ({
    page,
  }) => {
    const { file } = await failingImport(page);
    await fixStorage(page);
    await dialog(page).getByRole("button", { name: "Tentar de novo" }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(NAME(page)).toHaveValue("Casa nova");
    await expect(status(page)).toHaveText(SAVED);
    expect((await record(page))?.text).toBe(file);
  });

  test("'Continuar sem salvar' pede uma segunda confirmação, abre a casa nova sem salvar e mantém o registro anterior até gravar", async ({
    page,
  }) => {
    const { before, file } = await failingImport(page);
    await dialog(page)
      .getByRole("button", { name: "Continuar sem salvar" })
      .click();

    const box = dialog(page);
    await expect(
      box.getByRole("heading", { name: "Continuar sem salvar?" }),
    ).toBeVisible();
    await expect(box).toContainText(
      "O histórico será perdido, e o projeto aberto se perde ao fechar a página. O anterior continua salvo até a próxima gravação dar certo.",
    );
    await expect(box.getByRole("button", { name: "Cancelar" })).toBeFocused();
    await accessible(page);

    // Cancelar a segunda confirmação também deixa tudo como estava.
    await box.getByRole("button", { name: "Cancelar" }).click();
    await expect(NAME(page)).toHaveValue("Casa anterior");
    await expect(status(page)).toHaveText(SAVED);

    // Pela segunda vez, agora confirmando.
    await chooseFile(page, { name: "nova.json", text: file });
    await dialog(page).getByRole("button", { name: "Substituir" }).click();
    await dialog(page)
      .getByRole("button", { name: "Continuar sem salvar" })
      .click();
    await dialog(page)
      .getByRole("button", { name: "Continuar sem salvar" })
      .click();
    await expect(dialog(page)).toHaveCount(0);

    await expect(NAME(page)).toHaveValue("Casa nova");
    await expect(status(page)).toHaveText(FAILED);
    await undoIsDisabled(page);
    // O registro anterior não foi tocado.
    expect(await record(page)).toEqual(before);

    // A próxima gravação que dá certo o substitui.
    await fixStorage(page);
    await page.getByRole("button", { name: "Tentar de novo" }).click();
    await expect(status(page)).toHaveText(SAVED);
    expect((await record(page))?.text).toBe(file);
    expect((await record(page))?.revision).toBe((before?.revision ?? 0) + 1);
  });
});

test("o menu 'Arquivo' com as quatro ações é acessível", async ({ page }) => {
  await open(page);
  const selected = page.getByRole("region", {
    name: "Elemento selecionado",
    exact: true,
  });
  await page
    .getByRole("region", { name: "Elementos da casa", exact: true })
    .getByRole("button", { name: "Sala de estar", exact: true })
    .first()
    .click();
  await expect(selected).toBeVisible();
  await openMenu(page);
  for (const name of [
    "Exportar para arquivo",
    "Abrir projeto salvo em arquivo",
    "Voltar ao exemplo original",
    "Apagar dados salvos",
  ])
    await expect(page.getByRole("button", { name })).toBeVisible();
  await accessible(page);
  await page.keyboard.press("Escape");
  await expect(page.getByText("Arquivo", { exact: true })).toBeFocused();
  // Esc fecha só o menu, e a seleção continua.
  await expect(selected).toBeVisible();
  await expect(status(page)).toHaveText(UNCHANGED);
});
