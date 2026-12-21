import type { Locator, Page } from "@playwright/test";
import { openHouse } from "@repo/editor/house";
import { writeHouse } from "@repo/editor/house-file";
import { furnishedHouse } from "@repo/furniture/fixtures";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";

import { expect, test } from "./fixtures";

/**
 * Continuar editando a casa com os objetos dentro (SPEC-005, US-010, FR-130 a FR-132, SC-009, EC-30 a EC-34, P-16): o
 * caso `editedWithObjects` de `contracts/fixtures.md`, na tela. Depois de deslocar a parede do meio, engrossá-la,
 * baixar todas as paredes e mover uma porta, nenhum objeto muda, nem ao desfazer e refazer cada passo. O que cada
 * passo guardou é lido no registro do navegador, por fora da aplicação. Só o ambiente de referência é recalculado.
 */
const NAME = (page: Page) =>
  page.getByRole("textbox", { name: "Nome do projeto" });
const status = (page: Page) => page.locator("[data-save-status]");
const region = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const list = (page: Page) => region(page, "Elementos da casa");
const panel = (page: Page) => region(page, "Elemento selecionado");
const SAVED = "Salvo neste navegador";
const MIDDLE = "Parede entre Sala de estar / Cozinha e Quarto / Lavanderia";
const DOOR = "Porta entre Sala de estar e Quarto";
const TO_LIVING = /^Para o lado de Cozinha e Sala de estar$/;

interface Stored {
  readonly revision: number;
  readonly text: string;
}

const objectsOf = () => furnishedHouse.objects.map(({ object }) => object);

/** A casa de referência com os objetos da `furnishedHouse`, no texto do arquivo. */
function furnishedText(): string {
  const opened = openHouse(
    JSON.parse(JSON.stringify(referenceHouse.project)),
    undefined,
    objectsOf(),
  );
  if (!opened.ok) throw new Error(opened.reason);
  const written = writeHouse(opened.house);
  if (!written.ok) throw new Error("a casa não foi escrita");
  return written.text;
}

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

/** O que está gravado, separado em objetos e projeto. */
async function stored(page: Page) {
  await expect(status(page)).toHaveText(SAVED);
  const text = (await record(page))?.text ?? "{}";
  const file = JSON.parse(text) as { objects: unknown[]; project: unknown };
  return { objects: file.objects, project: JSON.stringify(file.project) };
}

const item = (page: Page, name: string) =>
  list(page).getByRole("button", { name, exact: true }).first();
const select = async (page: Page, name: string) => {
  await item(page, name).click();
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(name);
};
const field = (page: Page, label: string) =>
  panel(page).getByRole("textbox", { name: new RegExp(`^${label},`) });
const fact = (page: Page, label: string) =>
  panel(page).locator(`dt:text-is("${label}") + dd`);
const undo = (page: Page) => page.getByRole("button", { name: /^Desfazer/ });
const redo = (page: Page) => page.getByRole("button", { name: /^Refazer/ });

async function apply(input: Locator, text: string) {
  await input.fill(text);
  await input.press("Enter");
}

/** Escolhe o objeto na lista e lê o ambiente de referência que o painel mostra. */
async function roomOf(page: Page, object: string): Promise<string> {
  await item(page, object).click();
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(
    object,
  );
  return (await fact(page, "Ambiente:").textContent()) ?? "";
}

test("deslocar e engrossar a parede, baixar as paredes e mover a porta não mudam nenhum objeto, nem ao desfazer e refazer (US-010, FR-131, SC-009)", async ({
  page,
}) => {
  const text = furnishedText();
  await page.goto("/visualizacao");
  await expect(NAME(page)).toBeVisible({ timeout: 15_000 });
  await seed(page, { revision: 1, text });
  await page.reload();
  await expect(NAME(page)).toBeVisible({ timeout: 15_000 });
  await expect(status(page)).toHaveText(SAVED);

  const start = await stored(page);
  expect(start.objects).toEqual(
    (JSON.parse(text) as { objects: unknown[] }).objects,
  );
  expect(start.objects).toHaveLength(furnishedHouse.objects.length);
  // O quadro está a 12 cm da parede do meio, na sala (a fixture manda "living").
  expect(await roomOf(page, "Quadro")).toBe("Sala de estar");

  // Cada passo é uma operação da SPEC-004, aceita como em uma casa sem objetos (FR-130, FR-132).
  const steps: { name: string; run: () => Promise<void> }[] = [
    {
      name: "deslocar a parede do meio para o lado da sala",
      run: async () => {
        await select(page, MIDDLE);
        await page.getByRole("radio", { name: TO_LIVING }).click();
        await apply(
          panel(page).getByRole("textbox", {
            name: /^Distância para mover a parede/,
          }),
          "0,10",
        );
      },
    },
    {
      name: "engrossar a parede do meio",
      run: async () => {
        await select(page, MIDDLE);
        await apply(field(page, "Espessura"), "0,20");
      },
    },
    {
      name: "baixar a parede do meio",
      run: async () => {
        await select(page, MIDDLE);
        await apply(field(page, "Altura"), "2,20");
      },
    },
    {
      name: "baixar todas as paredes",
      run: async () => {
        await select(page, MIDDLE);
        await page
          .getByRole("button", {
            name: "Aplicar esta altura a todas as paredes",
          })
          .click();
      },
    },
    {
      name: "mover a porta",
      run: async () => {
        await select(page, DOOR);
        const gap = panel(page).getByRole("textbox", {
          name: /^Distância até o canto com .*, medida de entrada, em metros$/,
        });
        const now = Number((await gap.inputValue()).replace(",", "."));
        await apply(gap, (now + 0.1).toFixed(2).replace(".", ","));
      },
    },
  ];

  const projects: string[] = [start.project];
  for (const { name, run } of steps) {
    await test.step(name, async () => {
      await run();
      await expect(
        page
          .locator('[role="status"]')
          .filter({ hasText: "Mudança aplicada." }),
      ).toBeVisible();
      const after = await stored(page);
      // A casa mudou, e os objetos continuam byte a byte como estavam.
      expect(after.project).not.toBe(projects.at(-1));
      expect(after.objects).toEqual(start.objects);
      projects.push(after.project);
    });
  }

  // Desfazer volta só a casa de cada passo, e os objetos ficam como estavam (EC-34).
  for (let index = steps.length - 1; index >= 0; index -= 1) {
    await undo(page).click();
    const after = await stored(page);
    expect(after.project).toBe(projects[index]);
    expect(after.objects).toEqual(start.objects);
  }
  await expect(undo(page)).toHaveAttribute("aria-disabled", "true");

  for (let index = 1; index <= steps.length; index += 1) {
    await redo(page).click();
    const after = await stored(page);
    expect(after.project).toBe(projects[index]);
    expect(after.objects).toEqual(start.objects);
  }
  await expect(redo(page)).toHaveAttribute("aria-disabled", "true");
});

test("o ambiente de referência é recalculado, e o objeto não muda (US-010 cenário 2, EC-30, P-16)", async ({
  page,
}) => {
  const text = furnishedText();
  await page.goto("/visualizacao");
  await expect(NAME(page)).toBeVisible({ timeout: 15_000 });
  await seed(page, { revision: 1, text });
  await page.reload();
  await expect(NAME(page)).toBeVisible({ timeout: 15_000 });
  await expect(status(page)).toHaveText(SAVED);
  const start = await stored(page);
  expect(await roomOf(page, "Quadro")).toBe("Sala de estar");

  // Deslocar a parede para dentro da sala, até passar pelo quadro (a 12 cm dela).
  await select(page, MIDDLE);
  await page.getByRole("radio", { name: TO_LIVING }).click();
  await apply(
    panel(page).getByRole("textbox", {
      name: /^Distância para mover a parede/,
    }),
    "0,50",
  );
  await expect(
    page.locator('[role="status"]').filter({ hasText: "Mudança aplicada." }),
  ).toBeVisible();

  // O painel mostra o ambiente de agora, e o objeto é o mesmo, no mesmo lugar (FR-131).
  expect(await roomOf(page, "Quadro")).not.toBe("Sala de estar");
  expect((await stored(page)).objects).toEqual(start.objects);

  await undo(page).click();
  expect(await roomOf(page, "Quadro")).toBe("Sala de estar");
  expect((await stored(page)).objects).toEqual(start.objects);
});

test("renomear um ambiente aparece no painel do objeto, e nada nele muda (EC-32)", async ({
  page,
}) => {
  const text = furnishedText();
  await page.goto("/visualizacao");
  await expect(NAME(page)).toBeVisible({ timeout: 15_000 });
  await seed(page, { revision: 1, text });
  await page.reload();
  await expect(NAME(page)).toBeVisible({ timeout: 15_000 });
  const start = await stored(page);

  await item(page, "Sala de estar").click();
  const name = page.getByRole("textbox", { name: "Nome do ambiente" });
  await apply(name, "Sala grande");
  await expect(status(page)).toHaveText(SAVED);

  expect(await roomOf(page, "Sofá")).toBe("Sala grande");
  expect((await stored(page)).objects).toEqual(start.objects);
});
