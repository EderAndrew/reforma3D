import { openHouse } from "@repo/editor/house";
import { writeHouse } from "@repo/editor/house-file";
import { typeOf } from "@repo/furniture/catalog";
import {
  furnishedHouse,
  outsideRooms,
  stacked,
  throughWalls,
  type FixtureObject,
} from "@repo/furniture/fixtures";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import {
  imageOfScene,
  instrumentWebGL,
  isSameScene,
  waitForIdle,
} from "./webgl-probe";

/**
 * Selecionar um objeto e ver o que ele é, em `/visualizacao` (SPEC-005, US-002, FR-065, FR-087, FR-157, SC-002, SC-023,
 * SC-026, EC-29, EC-51, EC-60), na Casa F. O que o teste lê vem da tela: a aplicação não expõe nada para os testes. As
 * casas entram pelo menu "Arquivo", como a pessoa faria.
 */
const region = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const canvas = (page: Page) => region(page, "Casa em 3D").locator("canvas");
const panel = (page: Page) => region(page, "Elemento selecionado");
const title = (page: Page) => panel(page).getByRole("heading", { level: 3 });
const list = (page: Page) => region(page, "Elementos da casa");
const mode = (page: Page, name: string) =>
  page.getByRole("radio", { name }).click();
const fact = (page: Page, label: string) =>
  panel(page).locator(`dt:text-is("${label}") + dd`);

const ROOM_NAMES: Readonly<Record<string, string>> = {
  living: "Sala de estar",
  bedroom: "Quarto",
  kitchen: "Cozinha",
  bathroom: "Banheiro",
  laundry: "Lavanderia",
};

const textOf = (object: FixtureObject["object"]): string => {
  const typeName = typeOf(object.type).name;
  return object.name === typeName ? typeName : `${object.name}, ${typeName}`;
};

/** O texto de um arquivo com a Casa F e os objetos. */
function fileOf(objects: readonly FixtureObject[]): string {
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

/** Abre a casa pelo menu "Arquivo" e espera a cena parar. */
async function openFile(page: Page, text: string) {
  await page.getByText("Arquivo", { exact: true }).click();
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
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Substituir" }).click();
  await expect(dialog).toHaveCount(0);
  await waitForIdle(page);
}

/** Escolhe pela lista, só com o teclado: o foco entra no botão e `Enter` o escolhe. */
async function selectFromList(page: Page, text: string) {
  const button = list(page).getByRole("button", { name: text, exact: true });
  await button.focus();
  await page.keyboard.press("Enter");
}

const boxOf = async (page: Page) => {
  const box = await canvas(page).boundingBox();
  if (!box) throw new Error("sem canvas");
  return box;
};

/** Na vista superior, um ponto da planta, em mm. O enquadramento é o de `frameTop`: a planta ocupa 84% da tela. */
async function planPoint(page: Page, xMm: number, yMm: number) {
  const { x, y, width, height } = await boxOf(page);
  const scale = Math.min((width * 0.84) / 10_300, (height * 0.84) / 6_400);
  return {
    x: x + width / 2 + (xMm - 5_000) * scale,
    y: y + height / 2 - (yMm - 3_050) * scale,
  };
}

/** O nome no painel depois de a tela se atualizar, ou `null` sem seleção. */
const nameShown = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<string | null>((resolve) => {
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            const heading = [...document.querySelectorAll("section h2")].find(
              ({ textContent }) => textContent === "Elemento selecionado",
            );
            const name = heading?.closest("section")?.querySelector("h3");
            resolve(name?.textContent ?? null);
          }),
        );
      }),
  );

test.beforeEach(async ({ page }) => {
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
  await waitForIdle(page);
});

test("a lista traz o grupo Objetos, por ambiente, com 'Fora dos ambientes' por último (FR-042, P-26)", async ({
  page,
}) => {
  await openFile(
    page,
    fileOf([
      ...furnishedHouse.objects,
      ...outsideRooms.objects.slice(1, 2).map(({ object, expectedRoom }) => ({
        object: { ...object, id: "objeto-fora", name: "Sofá fora" },
        expectedRoom,
      })),
    ]),
  );
  // O ambiente vem de um ponto de referência: o sofá em (-5000, -5000) fica fora de todos.
  await expect(
    list(page).getByRole("heading", { name: "Objetos" }),
  ).toHaveCount(1);
  const rooms = list(page).getByRole("heading", { level: 4 });
  await expect(rooms).toHaveText([
    "Banheiro",
    "Cozinha",
    "Lavanderia",
    "Quarto",
    "Sala de estar",
    "Fora dos ambientes",
  ]);
});

test("cada objeto é escolhido pela lista só com o teclado, e o painel diz o tipo, o ambiente e as medidas (US-002 1, SC-002)", async ({
  page,
}) => {
  test.slow();
  await openFile(page, fileOf(furnishedHouse.objects));
  for (const { object, expectedRoom } of furnishedHouse.objects) {
    await selectFromList(page, textOf(object));
    await expect(title(page)).toHaveText(object.name);
    await expect(fact(page, "Tipo:")).toHaveText(typeOf(object.type).name);
    await expect(fact(page, "Ambiente:")).toHaveText(
      ROOM_NAMES[expectedRoom ?? ""] ?? "Fora dos ambientes",
    );
    await expect(panel(page).getByText("Padrão do catálogo")).toHaveCount(3);
  }
  // As medidas do sofá, em metros, nos campos de medida (US-003): largura, profundidade e altura.
  await selectFromList(page, "Sofá");
  const measure = (label: string) =>
    panel(page).getByRole("textbox", { name: new RegExp(`^${label},`) });
  await expect(measure("Largura")).toHaveValue("2,00");
  await expect(measure("Profundidade")).toHaveValue("0,90");
  await expect(measure("Altura")).toHaveValue("0,85");
  await expect(measure("Altura do chão")).toHaveValue("0,00");
  // Sete campos: o nome, o código da cor (US-008), as três medidas, a altura do chão e o giro (US-005).
  await expect(panel(page).getByRole("textbox")).toHaveCount(7);
  await expect(panel(page)).toContainText(
    "O sistema ainda não verifica se eles cabem no ambiente",
  );
  await expect(panel(page)).not.toContainText(/eixo|offset|mesh/i);
});

test("objeto dentro da parede, coberto e longe da casa são achados e selecionados pela lista (FR-087, SC-023, EC-29, EC-51)", async ({
  page,
}) => {
  const cases: readonly (readonly [
    readonly FixtureObject[],
    string,
    string,
  ])[] = [
    [throughWalls.objects, "Sofá", ""],
    [stacked.objects, "Planta", "Cozinha"],
    [outsideRooms.objects, "Sofá 3, Sofá", "Fora dos ambientes"],
  ];
  for (const [objects, text, room] of cases) {
    await openFile(page, fileOf(objects));
    await selectFromList(page, text);
    await expect(title(page)).toHaveText(text.split(",")[0] ?? text);
    if (room) await expect(fact(page, "Ambiente:")).toHaveText(room);
  }
});

test("na vista superior, o clique no objeto o seleciona, o mais próximo da câmera vence e o destaque aparece (US-002 2, EC-29)", async ({
  page,
}) => {
  await openFile(page, fileOf(furnishedHouse.objects));
  await mode(page, "Vista superior");
  await waitForIdle(page);
  const before = await imageOfScene(canvas(page));

  const sofa = await planPoint(page, 3000, 3300);
  await page.mouse.click(sofa.x, sofa.y);
  await expect(title(page)).toHaveText("Sofá");
  await page.mouse.move(1, 1);
  await waitForIdle(page);
  expect(
    await isSameScene(page, before, await imageOfScene(canvas(page))),
  ).toBe(false);

  // A televisão está sobre o rack, no mesmo ponto da planta: a que está mais perto da câmera vence.
  await page.keyboard.press("Escape");
  const stack = await planPoint(page, 3000, 300);
  await page.mouse.click(stack.x, stack.y);
  await expect(title(page)).toHaveText("Televisão");
});

test("mover a câmera por cima de um objeto não o seleciona (US-002 3)", async ({
  page,
}) => {
  await openFile(page, fileOf(furnishedHouse.objects));
  await mode(page, "Vista superior");
  await waitForIdle(page);
  const sofa = await planPoint(page, 3000, 3300);
  await page.mouse.move(sofa.x, sofa.y);
  await page.mouse.down();
  await page.mouse.move(sofa.x + 60, sofa.y + 10, { steps: 4 });
  await page.mouse.move(sofa.x, sofa.y, { steps: 4 });
  await page.mouse.up();
  expect(await nameShown(page)).toBeNull();
});

test("na visão interna, o clique seleciona um objeto à vista, e a lista alcança os dos outros ambientes (FR-065)", async ({
  page,
}) => {
  test.slow();
  await openFile(page, fileOf(furnishedHouse.objects));
  await mode(page, "Visão interna");
  await waitForIdle(page);
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  const { x, y, width, height } = await boxOf(page);
  const sala = new Set(
    furnishedHouse.objects
      .filter(({ expectedRoom }) => expectedRoom === "living")
      .map(({ object }) => object.name),
  );
  const found = new Set<string>();
  for (let row = 0; row < 12; row += 1)
    for (let column = 0; column < 20; column += 1) {
      await page.mouse.click(
        x + ((column + 0.5) * width) / 20,
        y + ((row + 0.5) * height) / 12,
      );
      const name = await nameShown(page);
      if (name && sala.has(name)) found.add(name);
    }
  expect(found.size).toBeGreaterThan(0);

  // Um objeto de outro ambiente continua achado pela lista, sem mover a câmera. O último clique pode ter deixado um
  // objeto selecionado, e o destaque faria parte da imagem de antes.
  await page.keyboard.press("Escape");
  await page.mouse.move(1, 1);
  await waitForIdle(page);
  const before = await imageOfScene(canvas(page));
  await selectFromList(page, "Geladeira");
  await expect(title(page)).toHaveText("Geladeira");
  await expect(fact(page, "Ambiente:")).toHaveText("Cozinha");
  await page.keyboard.press("Escape");
  await waitForIdle(page);
  expect(
    await isSameScene(page, before, await imageOfScene(canvas(page))),
  ).toBe(true);
});

test("um objeto a 90 m da casa não muda a câmera inicial nem 'Restaurar câmera' (FR-157, SC-026, EC-60)", async ({
  page,
}) => {
  const near = furnishedHouse.objects.slice(0, 1);
  const far = outsideRooms.objects.slice(2, 3);
  const withFar = [
    ...near,
    ...far.map(({ object, expectedRoom }) => ({
      object: { ...object, id: "objeto-longe", name: "Sofá longe" },
      expectedRoom,
    })),
  ];
  const restore = () =>
    page.getByRole("button", { name: "Restaurar câmera", exact: true });
  const shots: Buffer[] = [];
  for (const objects of [near, withFar]) {
    await openFile(page, fileOf(objects));
    shots.push(await imageOfScene(canvas(page)));
    await restore().click();
    await waitForIdle(page);
    shots.push(await imageOfScene(canvas(page)));
  }
  const [initial, restored, initialFar, restoredFar] = shots;
  if (!initial || !restored || !initialFar || !restoredFar)
    throw new Error("faltou uma imagem");
  expect(await isSameScene(page, initial, initialFar)).toBe(true);
  expect(await isSameScene(page, restored, restoredFar)).toBe(true);
  // O objeto longe continua na lista, achado e selecionável (EC-51).
  await selectFromList(page, "Sofá longe, Sofá");
  await expect(fact(page, "Ambiente:")).toHaveText("Fora dos ambientes");
});
