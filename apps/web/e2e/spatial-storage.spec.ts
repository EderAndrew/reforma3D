import { readFile } from "node:fs/promises";

import { objectAt } from "@repo/spatial-validation/fixtures";
import { typeOf } from "@repo/furniture/catalog";
import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import {
  houseText,
  openHouseFile,
  region,
  seedStoredHouse,
  storedHouse,
} from "./spatial-house";
import { instrumentWebGL, waitForIdle } from "./webgl-probe";

/**
 * As casas que já existem (SPEC-006, US-011, FR-170, FR-171, FR-182, SEC-006, SEC-008, SEC-010, SC-022, SC-023). Consultar
 * a conferência não grava, não exporta resultado nenhum e não manda nada para o console, a rede ou o endereço. A política
 * de segurança é conferida pela fixture de todos os testes.
 */
const panel = (page: Page) => region(page, "Elemento selecionado");
const list = (page: Page) => region(page, "Elementos da casa");
const check = (page: Page) => region(page, "Conferência do espaço");
const results = (page: Page) => region(page, "Resultados da conferência");
const status = (page: Page) => page.locator("[data-save-status]");
const NAME = (page: Page) =>
  page.getByRole("textbox", { name: "Nome do projeto" });
const SAVED = "Salvo neste navegador";

/** Um nome que não aparece em mais nada, para ser procurado fora da tela. */
const SECRET = "Cofre Zq7";
const width = typeOf("sofa").width.defaultMm;
const conflicted = () =>
  houseText([
    { ...objectAt({ id: "sofa-1", type: "sofa", at: [2000, 2400] }) },
    {
      ...objectAt({
        id: "sofa-2",
        type: "sofa",
        at: [2000 + width - 50, 2400],
      }),
      name: SECRET,
    },
  ]);

/** O que uma gravação da SPEC-004 guardava: versão 1, sem `objects`. */
function versionOne(): string {
  const file = JSON.parse(houseText([])) as Record<string, unknown>;
  file.formatVersion = 1;
  delete file.objects;
  delete file.budget;
  return JSON.stringify(file);
}

async function open(page: Page) {
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(NAME(page)).toBeVisible({ timeout: 15_000 });
  await expect(region(page, "Casa em 3D").locator("canvas")).toBeVisible({
    timeout: 15_000,
  });
  await waitForIdle(page);
}

async function reopenWith(page: Page, text: string) {
  await open(page);
  await seedStoredHouse(page, { revision: 4, text });
  await page.reload();
  await expect(NAME(page)).toBeVisible({ timeout: 15_000 });
  await expect(status(page)).toHaveText(SAVED);
  await expect(check(page)).not.toHaveAttribute(
    "data-spatial-status",
    "running",
  );
}

/** Lê o resumo, abre o resultado, seleciona por ele e passa da espera da gravação automática. */
async function consult(page: Page) {
  await check(page).getByRole("button", { name: "Ver a conferência" }).click();
  await results(page).locator("button[aria-expanded]").first().click();
  await results(page)
    .getByRole("button", { name: `Selecionar Sofá "${SECRET}"` })
    .click();
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(
    SECRET,
  );
  await page.waitForTimeout(1500);
}

const exported = async (page: Page) => {
  await page.getByText("Arquivo", { exact: true }).click();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Exportar para arquivo" }).click(),
  ]);
  return readFile(await download.path(), "utf8");
};

test("uma gravação da versão 2 com conflito é aberta e consultada sem mudar o armazenamento (SC-022, FR-171)", async ({
  page,
}) => {
  const text = conflicted();
  await reopenWith(page, text);
  await expect(check(page)).toHaveAttribute("data-conflicts", "1");
  await consult(page);
  expect(await storedHouse(page)).toEqual({ revision: 4, text });
});

test("uma gravação da versão 1 é aberta e conferida sem ser migrada (SC-022, FR-171)", async ({
  page,
}) => {
  const text = versionOne();
  await reopenWith(page, text);
  await expect(check(page)).toContainText("Nada a conferir");
  await page.waitForTimeout(1500);
  expect(await storedHouse(page)).toEqual({ revision: 4, text });
});

test("um arquivo da versão 1 é aberto e conferido, e a conferência não grava nada (SC-022)", async ({
  page,
}) => {
  await open(page);
  await openHouseFile(page, versionOne());
  await expect(status(page)).toHaveText(SAVED);
  const stored = await storedHouse(page);
  expect(stored).not.toBeNull();
  await expect(check(page)).toContainText("Nada a conferir");
  await page.waitForTimeout(1500);
  expect(await storedHouse(page)).toEqual(stored);
});

test("um arquivo com conflito é importado, e consultar não grava, não exporta resultados e não manda nada para fora (FR-170, SEC-008)", async ({
  page,
}) => {
  const messages: string[] = [];
  const requests: string[] = [];
  page.on("console", (message) => {
    messages.push(message.text());
  });
  await open(page);
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${decodeURIComponent(request.url())} ${request.postData() ?? ""}`,
    );
  });
  await openHouseFile(page, conflicted());
  await expect(check(page)).toHaveAttribute("data-conflicts", "1");
  await expect(status(page)).toHaveText(SAVED);
  const stored = await storedHouse(page);
  await consult(page);
  expect(await storedHouse(page)).toEqual(stored);

  // O que se grava e o que se exporta continuam sendo só a casa, na versão 2.
  for (const text of [stored?.text ?? "", await exported(page)]) {
    expect(Object.keys(JSON.parse(text) as object)).toEqual(
      Object.keys(JSON.parse(conflicted()) as object),
    );
    expect(text).not.toMatch(/K-0\d|findings|conflict/u);
  }
  const address = new URL(page.url());
  expect(`${address.search}${address.hash}`).toBe("");
  expect(messages.join("\n")).not.toMatch(/Cofre Zq7|K-0\d/u);
  expect(requests.filter((request) => !request.startsWith("GET "))).toEqual([]);
  expect(requests.join("\n")).not.toMatch(/Cofre Zq7|K-0\d/u);
});

test("uma falha da análise não afeta edição, gravação nem exportação, e a tela nunca diz que não há conflito (FR-182, SEC-006, SC-023)", async ({
  page,
}) => {
  const messages: string[] = [];
  page.on("console", (message) => {
    messages.push(message.text());
  });
  // Só a análise ordena peças com `solid`: a falha é ligada e desligada pelo teste.
  await page.addInitScript(() => {
    const original = Array.prototype.toSorted;
    Array.prototype.toSorted = function <T>(
      this: T[],
      compare?: (a: T, b: T) => number,
    ): T[] {
      const first: unknown = this[0];
      if (
        document.documentElement.dataset.failCheck === "on" &&
        typeof first === "object" &&
        first !== null &&
        "solid" in first
      )
        throw new Error("falha simulada");
      return original.call(this, compare as never) as T[];
    };
  });
  await open(page);
  await openHouseFile(page, conflicted());
  await expect(status(page)).toHaveText(SAVED);
  const before = await storedHouse(page);

  await page.evaluate(() => {
    document.documentElement.dataset.failCheck = "on";
  });
  await list(page)
    .getByRole("button", { name: `${SECRET}, Sofá`, exact: true })
    .click();
  await panel(page)
    .getByRole("group", { name: "Mover" })
    .getByRole("button", { name: "Para a direita" })
    .click();
  await expect(check(page)).toHaveAttribute(
    "data-spatial-status",
    "unavailable",
  );
  await expect(check(page)).toContainText(
    "Não foi possível conferir o espaço. A casa e a gravação continuam normais.",
  );
  await expect(check(page)).not.toContainText(/Nenhum conflito|falha/u);
  await expect(results(page)).toHaveCount(0);
  await expect(status(page)).toHaveText(SAVED);
  await expect
    .poll(async () => (await storedHouse(page))?.text)
    .not.toBe(before?.text);
  expect(await exported(page)).toContain(SECRET);
  await page.getByRole("button", { name: /^Desfazer/ }).click();
  await expect
    .poll(async () => (await storedHouse(page))?.text)
    .toBe(before?.text);

  await page.evaluate(() => {
    delete document.documentElement.dataset.failCheck;
  });
  await check(page).getByRole("button", { name: "Tentar de novo" }).click();
  await expect(check(page)).toHaveAttribute("data-conflicts", "1");
  expect(messages.join("\n")).not.toMatch(/falha simulada|Cofre Zq7/u);
});
