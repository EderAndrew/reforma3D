import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { FIXTURE_F, openFixture, picker } from "./verification";
import {
  draws,
  instrumentWebGL,
  readProbe,
  waitForIdle,
  imageOfScene,
} from "./webgl-probe";

/**
 * Falhas compreensíveis em `/verificacao` (SPEC-003, US-009, SC-015, EC-40, EC-41). Os textos vêm de
 * contracts/ui-visualization.md, e as mensagens, do contrato de erros do Geometry Core.
 */
const region = (page: Page, name: string) => page.getByRole("region", { name });
const scene = (page: Page) => region(page, "Casa em 3D");
const canvas = (page: Page) => scene(page).locator("canvas");
const controls = (page: Page) => region(page, "Controles de visualização");
const walls = (page: Page) =>
  controls(page).getByRole("switch", { name: "Ocultar paredes da frente" });
const mode = (page: Page, name: string) =>
  controls(page).getByRole("radio", { name });

const UNSUPPORTED_BROWSER =
  "Seu navegador ou dispositivo não suporta a visualização 3D. As informações da casa continuam disponíveis.";
const INTERRUPTED = "A visualização 3D foi interrompida. Tentando recuperar…";

const SITUATIONS = {
  empty: [
    "Casa sem paredes",
    "Este projeto ainda não tem paredes nem ambientes.",
  ],
  incomplete: [
    "Faltam medidas",
    "Não é possível mostrar a casa sem todas as medidas das paredes e aberturas.",
  ],
  unsupported: [
    "Ainda não conseguimos mostrar esta casa",
    "O projeto usa um recurso que a visualização ainda não aceita.",
  ],
  draft: [
    "Este projeto é um rascunho",
    "Ele precisa ser concluído e validado antes de aparecer em 3D.",
  ],
  invalid: [
    "Este projeto tem problemas",
    "Não é possível mostrar a casa até que eles sejam corrigidos.",
  ],
} as const;

type Case = readonly [
  label: string,
  situation: keyof typeof SITUATIONS,
  message?: string,
];

/** As 20 entradas da Fixture G que são projetos, na ordem da tabela da SPEC-002. */
const FIXTURE_G: readonly Case[] = [
  [
    "G1: parede de comprimento zero",
    "invalid",
    "A parede é mais curta que o mínimo aceito.",
  ],
  ["G2: duas paredes iguais", "invalid", "Há duas paredes no mesmo lugar."],
  [
    "G3: dois ambientes com as mesmas faces",
    "invalid",
    "Dois ambientes ocupam o mesmo espaço.",
  ],
  [
    "G4: abertura além da parede",
    "invalid",
    "A abertura ultrapassa os limites da parede.",
  ],
  ["G5: aberturas sobrepostas", "invalid", "Duas aberturas se sobrepõem."],
  ["G6: identificador repetido", "invalid", "O identificador está repetido."],
  [
    "G7: abertura em parede inexistente",
    "invalid",
    "O item citado não existe no projeto.",
  ],
  ["G8: NaN em memória", "invalid", "O número precisa ser finito."],
  ["G9: 1e999 no texto", "invalid", "O número precisa ser finito."],
  ["G10: schemaVersion 2", "invalid", "A versão do formato não é aceita."],
  ["G11: 201 paredes", "invalid", "Um limite de segurança foi ultrapassado."],
  [
    "G12: limite virtual sobre parede",
    "invalid",
    "O limite virtual está sobre uma parede.",
  ],
  [
    "G13: abertura associada a limite virtual",
    "invalid",
    "Uma abertura não pode ficar em um limite virtual.",
  ],
  [
    "G14: ambiente aberto sem limite virtual",
    "invalid",
    "O contorno do ambiente não está fechado.",
  ],
  [
    "G15: cota com parede inexistente",
    "invalid",
    "O item citado não existe no projeto.",
  ],
  [
    "G16: parede isolada dentro de ambiente",
    "unsupported",
    "Ambientes com um vazio interno ainda não são aceitos.",
  ],
  [
    "G17: pilar isolado dentro de ambiente",
    "unsupported",
    "Ambientes com um vazio interno ainda não são aceitos.",
  ],
  [
    "G18: abertura de tipo desconhecido",
    "invalid",
    "O campo tem um valor que não é aceito.",
  ],
  [
    "G19: porta com elevação de 1,00 m",
    "invalid",
    "Portas e passagens precisam ter elevação zero.",
  ],
  [
    "G20: passagem com elevação de 1,00 m",
    "invalid",
    "Portas e passagens precisam ter elevação zero.",
  ],
];

/** Códigos, campos e nomes internos, que nunca são texto para a pessoa (SEC-008, NFR-008). */
const INTERNAL =
  /webgl|three|gpu|driver|undefined|\bNaN\b|\[object|[a-z]+_[a-z]+|walls\[|generation-failed|too-complex|demolished/i;

/** A região da cena, sem a lista de casas de teste, que tem nomes técnicos de propósito. */
async function expectNoInternalTerms(page: Page) {
  expect(await scene(page).innerText()).not.toMatch(INTERNAL);
}

async function expectSituation(page: Page, [, situation, message]: Case) {
  const [title, text] = SITUATIONS[situation];
  const status = scene(page).getByRole("status");
  await expect(
    status.getByRole("heading", { name: title, exact: true }),
  ).toBeVisible();
  await expect(status).toContainText(text);
  await expect(status.getByRole("listitem")).toHaveText(
    message === undefined ? [] : [message],
  );
  await expect(canvas(page)).toHaveCount(0);
  await expectNoInternalTerms(page);
}

/** Nada da casa anterior continua na página, e o contexto gráfico dela foi liberado. */
async function expectNoHouse(page: Page) {
  await expect(page.getByText("Residência de referência")).toHaveCount(1);
  for (const name of ["Controles de visualização", "Sobre a casa", "Medidas"])
    await expect(region(page, name)).toHaveCount(0);
  await expect.poll(async () => (await readProbe(page)).alive).toBe(0);
}

async function open(page: Page) {
  await page.goto("/verificacao");
  await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
}

/** Tudo o que a página escreveu no console, de qualquer nível. */
const consoles = new WeakMap<Page, string[]>();
const consoleOf = (page: Page) => (consoles.get(page) ?? []).join("\n");

test.beforeEach(({ page }) => {
  const messages: string[] = [];
  consoles.set(page, messages);
  page.on("console", (message) => messages.push(message.text()));
});

// Nada da planta vai para o console, em nenhum caso (SEC-008).
test.afterEach(({ page }) => {
  expect(consoleOf(page)).not.toMatch(
    /fixture-|verification-|Residência|Sala|Cozinha|thickness|"walls"/,
  );
});

test.describe("projetos que não aparecem", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(instrumentWebGL);
    await open(page);
  });

  const cases: readonly Case[] = [
    [
      "Incompleta: Casa sem as alturas",
      "incomplete",
      "A medida ainda é desconhecida. (4 vezes)",
    ],
    ["L: Rascunho com problemas", "draft"],
    [
      "G1: parede de comprimento zero",
      "invalid",
      "A parede é mais curta que o mínimo aceito.",
    ],
    [
      "G16: parede isolada dentro de ambiente",
      "unsupported",
      "Ambientes com um vazio interno ainda não são aceitos.",
    ],
  ];
  for (const item of cases)
    test(`${item[0]}: mensagem certa, e a casa anterior some`, async ({
      page,
    }) => {
      await waitForIdle(page);
      await openFixture(page, item[0]);
      await expectSituation(page, item);
      await expectNoHouse(page);
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    });

  test("casa vazia: estado em texto, sem cena, e nunca como confirmada (EC-01)", async ({
    page,
  }) => {
    const item: Case = ["Vazia: Casa sem paredes", "empty"];
    await openFixture(page, item[0]);
    await expectSituation(page, item);
    await expect(region(page, "Medidas")).toContainText("Casa sem paredes");
    await expect(page.getByText("Medidas do modelo revisadas")).toHaveCount(0);
    await expect(mode(page, "Visão 3D")).toBeDisabled();
  });

  test("as 20 entradas da Fixture G são recusadas, cada uma com a sua mensagem (SC-015)", async ({
    page,
  }) => {
    await openFixture(page, FIXTURE_F);
    expect(
      await picker(page)
        .locator('optgroup[label="Com problemas"] option')
        .allTextContents(),
    ).toEqual(FIXTURE_G.map(([label]) => label));

    for (const item of FIXTURE_G) {
      await test.step(item[0], async () => {
        await openFixture(page, item[0]);
        await expectSituation(page, item);
      });
    }
    await expectNoHouse(page);
  });

  test("voltar à casa abre tudo no início, sem nada da escolha anterior (EC-37)", async ({
    page,
  }) => {
    await walls(page).click();
    await mode(page, "Vista superior").click();
    await openFixture(page, "L: Rascunho com problemas");
    await expect(canvas(page)).toHaveCount(0);

    await openFixture(page, FIXTURE_F);
    await expect(canvas(page)).toBeVisible();
    await waitForIdle(page);
    await expect(mode(page, "Visão 3D")).toBeChecked();
    await expect(walls(page)).toBeChecked();
    await expect(scene(page).getByRole("heading", { level: 3 })).toHaveCount(0);
  });
});

/** Só as `allowed` primeiras chamadas recebem WebGL 2, até `__allowWebGL` ser ligado. A primeira é a da detecção. */
function blockWebGL2(allowed: number) {
  const state = window as unknown as { __allowWebGL?: boolean };
  let calls = 0;
  const original = Reflect.get(HTMLCanvasElement.prototype, "getContext") as (
    this: HTMLCanvasElement,
    ...args: unknown[]
  ) => RenderingContext | null;
  HTMLCanvasElement.prototype.getContext = function (
    this: HTMLCanvasElement,
    ...args: unknown[]
  ) {
    if (args[0] === "webgl2") {
      calls += 1;
      if (calls > allowed && !state.__allowWebGL) return null;
    }
    return original.apply(this, args);
  } as typeof HTMLCanvasElement.prototype.getContext;
}

/** A alternativa no lugar da cena, com as informações da casa iguais e os controles do 3D desabilitados (EC-40). */
async function expectFallback(page: Page) {
  await expect(scene(page).getByRole("alert")).toHaveText(UNSUPPORTED_BROWSER, {
    timeout: 15_000,
  });
  await expect(canvas(page)).toHaveCount(0);
  await expect(scene(page)).not.toHaveAccessibleDescription(/Arraste/);
  await expect(scene(page).getByText(/Arraste/)).toBeHidden();
  await expect(mode(page, "Vista superior")).toBeDisabled();
  await expect(walls(page)).toBeDisabled();
  await expect(region(page, "Sobre a casa")).toContainText(/59,62\sm²/);
  await expect(region(page, "Medidas")).toContainText(
    "Medidas do modelo revisadas",
  );
  await expectNoInternalTerms(page);
}

test.describe("falhas do 3D", () => {
  test("sem WebGL 2, a casa continua em texto, e um projeto com problemas é explicado", async ({
    page,
  }) => {
    await page.addInitScript(blockWebGL2, 0);
    await page.goto("/verificacao");
    await expectFallback(page);
    // Não há o que tentar de novo.
    await expect(scene(page).getByRole("button")).toHaveCount(0);

    await openFixture(page, "G1: parede de comprimento zero");
    await expect(scene(page).getByRole("alert")).toHaveCount(0);
    await expect(scene(page)).toContainText("Este projeto tem problemas");
  });

  test("um erro na cena fica contido, e 'Tentar novamente' recupera", async ({
    page,
    problems,
  }) => {
    await page.addInitScript(blockWebGL2, 1);
    await page.goto("/verificacao");
    await expectFallback(page);

    const retry = scene(page).getByRole("button", { name: "Tentar novamente" });
    await retry.click();
    await expectFallback(page);

    await page.evaluate(() => {
      (window as unknown as { __allowWebGL: boolean }).__allowWebGL = true;
    });
    await retry.click();
    await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
    await expect(scene(page).getByRole("alert")).toHaveCount(0);
    await expect(scene(page)).toHaveAccessibleDescription(/Arraste para girar/);
    await expect(walls(page)).toBeEnabled();

    // O three e o React registram a falha simulada. Nenhuma outra mensagem é aceita.
    await problems.settled();
    expect(problems.consoleErrors.length).toBeGreaterThan(0);
    problems.consoleErrors = problems.consoleErrors.filter(
      (message) => !message.includes("Error creating WebGL context"),
    );
  });
});

test.describe("perda do contexto gráfico (EC-41)", () => {
  const loseContext = (page: Page) =>
    page.evaluate(() => {
      const state = window as unknown as {
        __loseExtension?: WEBGL_lose_context | null;
      };
      state.__loseExtension = document
        .querySelector("canvas")
        ?.getContext("webgl2")
        ?.getExtension("WEBGL_lose_context");
      if (!state.__loseExtension) throw new Error("sem contexto vivo");
      state.__loseExtension.loseContext();
    });

  test.beforeEach(async ({ page }) => {
    await page.addInitScript(instrumentWebGL);
    await open(page);
    await walls(page).click();
    await mode(page, "Vista superior").click();
    await waitForIdle(page);
  });

  test("avisa e volta igual, com o modo e a ocultação preservados", async ({
    page,
  }) => {
    const before = await imageOfScene(canvas(page));
    await loseContext(page);
    await expect(scene(page).getByText(INTERRUPTED)).toBeVisible();

    const count = await draws(page);
    await page.evaluate(() => {
      (
        window as unknown as { __loseExtension: WEBGL_lose_context }
      ).__loseExtension.restoreContext();
    });
    await expect(scene(page).getByText(INTERRUPTED)).toHaveCount(0);
    await expect.poll(() => draws(page)).toBeGreaterThan(count);
    await waitForIdle(page);
    await expect(mode(page, "Vista superior")).toBeChecked();
    await expect(walls(page)).not.toBeChecked();
    expect((await imageOfScene(canvas(page))).equals(before)).toBe(true);
  });

  test("sem recuperação, mostra a alternativa, com as informações da casa", async ({
    page,
  }) => {
    await loseContext(page);
    await expect(scene(page).getByText(INTERRUPTED)).toBeVisible();
    await expectFallback(page);
    await expect(scene(page).getByText(INTERRUPTED)).toHaveCount(0);
    await expect(mode(page, "Vista superior")).toBeChecked();
    await expect(walls(page)).not.toBeChecked();
  });
});
