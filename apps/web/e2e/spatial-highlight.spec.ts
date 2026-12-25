import { objectAt } from "@repo/spatial-validation/fixtures";
import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { houseText, openHouseFile, region } from "./spatial-house";
import { instrumentWebGL, waitForIdle } from "./webgl-probe";

/**
 * O resultado aberto na cena e o painel do elemento (SPEC-006, US-008, FR-134, FR-150 a FR-153, FR-184). A casa é a de
 * referência. O traço é conferido pela imagem da cena, e a geometria dele, em finding-highlight-geometry.test.ts.
 */
const scene = (page: Page) => region(page, "Casa em 3D").locator("canvas");
const panel = (page: Page) => region(page, "Elemento selecionado");
const list = (page: Page) => region(page, "Elementos da casa");
const results = (page: Page) => region(page, "Resultados da conferência");
const own = (page: Page) =>
  panel(page).getByRole("region", { name: "Conferência deste elemento" });

const sofa = (at: [number, number]) => ({
  ...objectAt({ id: "a", type: "sofa", at }),
  name: "Alvo",
});
const CROSSING =
  'Sofá "Alvo" atravessa a parede entre Sala de estar / Cozinha e Quarto / Lavanderia.';

async function start(page: Page, objects: readonly unknown[]) {
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(scene(page)).toBeVisible({ timeout: 15_000 });
  await waitForIdle(page);
  await openHouseFile(page, houseText(objects));
}

async function pick(page: Page, name: string) {
  await list(page)
    .getByRole("button", { name: `${name}, Sofá`, exact: true })
    .click();
  await waitForIdle(page);
}

const shot = async (page: Page) => {
  // O ponteiro fora da cena, para o destaque de passagem não entrar na imagem.
  await page.mouse.move(0, 0);
  await waitForIdle(page);
  return scene(page).screenshot();
};

const finding = (page: Page) =>
  results(page).getByRole("button", { name: `Conflito: ${CROSSING}` });

test("abrir um resultado traceja os elementos sem mudar a seleção nem a câmera, e fechar volta ao que era (US-008, cenário 3)", async ({
  page,
}) => {
  await start(page, [sofa([5950, 2000])]);
  const before = await shot(page);

  await finding(page).click();
  const opened = await shot(page);
  expect(opened.equals(before)).toBe(false);
  await expect(panel(page)).toHaveCount(0);

  await finding(page).click();
  expect((await shot(page)).equals(before)).toBe(true);
});

test("o móvel selecionado mostra os seus resultados, e o traço soma ao contorno da seleção (US-008, cenário 5, FR-151)", async ({
  page,
}) => {
  await start(page, [sofa([5950, 2000])]);
  await pick(page, "Alvo");
  await expect(own(page)).toContainText(CROSSING);
  const selected = await shot(page);

  await own(page)
    .getByRole("button", { name: `Conflito: ${CROSSING}` })
    .click();
  await expect(own(page)).toContainText("Para separar");
  // Um só resultado fica aberto, onde foi aberto.
  await expect(finding(page)).toHaveAttribute("aria-expanded", "false");
  expect((await shot(page)).equals(selected)).toBe(false);
});

test("o painel diz os ambientes ocupados sem tratar como problema (US-004, cenário 3)", async ({
  page,
}) => {
  await start(page, [sofa([3000, 3800])]);
  await pick(page, "Alvo");
  await expect(own(page)).toContainText(
    "Ambientes que ocupa: Sala de estar e Cozinha.",
  );
  await expect(own(page)).toContainText(
    "Nenhum resultado sobre este elemento.",
  );
});

test("a cadeira sob a mesa é dita no painel, sem resultado (US-001, cenário 2)", async ({
  page,
}) => {
  await start(page, [
    {
      ...objectAt({ id: "c", type: "chair", at: [3000, 2300] }),
      name: "Alvo",
    },
    objectAt({ id: "m", type: "table", at: [3000, 1900] }),
  ]);
  await list(page)
    .getByRole("button", { name: "Alvo, Cadeira", exact: true })
    .click();
  await expect(own(page)).toContainText(
    'Em parte no espaço de Mesa "Mesa", sem partes que se cruzam.',
  );
  await expect(own(page)).toContainText(
    "Nenhum resultado sobre este elemento.",
  );
});

test("a televisão diz em que encosta, sem falar em apoio (US-005, cenário 1)", async ({
  page,
}) => {
  await start(page, [
    objectAt({ id: "r", type: "tv-stand", at: [3000, 1900] }),
    {
      ...objectAt({
        id: "t",
        type: "television",
        at: [3000, 1900],
        elevation: 550,
      }),
      name: "Alvo",
    },
  ]);
  await list(page)
    .getByRole("button", { name: /^Alvo,/u })
    .click();
  await expect(own(page)).toContainText(
    /Encostado em: Rack[^.]*\(embaixo\)\./u,
  );
  await expect(own(page)).not.toContainText(/apoi|segur|firme/iu);
});

test("uma porta selecionada diz os resultados e que a folha não é conferida (FR-064, FR-134)", async ({
  page,
}) => {
  await start(page, [sofa([5950, 1050])]);
  await list(page)
    .getByRole("button", {
      name: "Porta entre Sala de estar e Quarto",
      exact: true,
    })
    .first()
    .click();
  await expect(own(page)).toContainText("A abertura da folha não é conferida.");
  await expect(own(page)).toContainText("ocupada");
});

test("sem a cena, a lista e os textos continuam (FR-184, EC-67)", async ({
  page,
}) => {
  await start(page, [sofa([5950, 2000])]);
  await scene(page).evaluate((element) => {
    (element as HTMLCanvasElement)
      .getContext("webgl2")
      ?.getExtension("WEBGL_lose_context")
      ?.loseContext();
  });
  await finding(page).click();
  await expect(results(page)).toContainText("Para separar");
});

/** Um guarda-roupa mais alto que as paredes: o resultado cita só ele. */
const TALL = {
  ...objectAt({
    id: "g",
    type: "wardrobe",
    at: [3000, 2000],
    size: [2000, 550, 2750],
  }),
  name: "Alvo",
};
const tallFinding = (page: Page) =>
  own(page).getByRole("button", { name: /^Atenção: .*acima das paredes/u });

async function pickTall(page: Page) {
  await list(page)
    .getByRole("button", { name: /^Alvo,/u })
    .first()
    .click();
  await waitForIdle(page);
}

const nextFrames = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            resolve();
          }),
        );
      }),
  );

/** Um ponto sobre o móvel selecionado, onde o cursor vira a mão aberta. */
async function findSelected(page: Page) {
  const box = await scene(page).boundingBox();
  if (!box) throw new Error("sem cena");
  for (let y = box.y + 20; y < box.y + box.height - 20; y += 30)
    for (let x = box.x + 20; x < box.x + box.width - 20; x += 30) {
      await page.mouse.move(x, y);
      await nextFrames(page);
      const cursor = await scene(page).evaluate(
        (element) => element.style.cursor,
      );
      if (cursor === "grab") return { x, y };
    }
  throw new Error("o móvel não foi achado na cena");
}

test("um guarda-roupa mais alto que as paredes: o painel dele diz as alturas e que o teto não é conhecido (US-005, cenário 4)", async ({
  page,
}) => {
  await start(page, [TALL]);
  await pickTall(page);
  await tallFinding(page).click();
  await expect(own(page)).toContainText(
    /fica acima das paredes do ambiente: 2,75\sm e 2,70\sm\. O sistema não conhece o teto\./u,
  );
  await expect(own(page)).toContainText("Possível");
});

test("o traço não muda a cor do móvel, some dele durante o arraste e volta ao cancelar (FR-122, FR-152)", async ({
  page,
}) => {
  await start(page, [TALL]);
  await pickTall(page);
  await region(page, "Controles de visualização")
    .getByRole("radio", { name: "Vista superior" })
    .click();
  await waitForIdle(page);
  const from = await findSelected(page);
  // Dentro do móvel, longe das bordas.
  const inside = { x: from.x + 40, y: from.y + 15, width: 6, height: 6 };
  const color = async () => {
    await page.mouse.move(0, 0);
    await waitForIdle(page);
    return page.screenshot({ clip: inside });
  };
  const moving = async () => {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x, from.y + 60, { steps: 6 });
    await expect(region(page, "Conferência do espaço")).toHaveAttribute(
      "data-spatial-status",
      "editing",
    );
    await waitForIdle(page);
    const image = await scene(page).screenshot();
    await page.keyboard.press("Escape");
    await page.mouse.up();
    return image;
  };

  const plainColor = await color();
  const plain = await shot(page);
  const plainMoving = await moving();

  await tallFinding(page).click();
  const lined = await shot(page);
  expect(lined.equals(plain)).toBe(false);
  expect((await color()).equals(plainColor)).toBe(true);

  // Arrastado com o resultado aberto, é a mesma imagem de sem resultado: nenhum traço ficou para trás.
  expect((await moving()).equals(plainMoving)).toBe(true);
  expect((await shot(page)).equals(lined)).toBe(true);
});
