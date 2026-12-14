import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import {
  imageOfScene,
  instrumentWebGL,
  isSameScene,
  readProbe,
  waitForIdle,
} from "./webgl-probe";

/**
 * Cem alterações seguidas em `/visualizacao` (SPEC-004, EC-53, NFR-006, SC-010, SEC-004), na Fixture F. Os recursos são
 * contados no próprio WebGL: a aplicação não expõe nada para os testes. Os tempos e a memória do JavaScript são medidos
 * à parte, no Chrome com GPU, em `validation/performance.md`.
 */
const CHANGES = 100;
/** A cada tantas alterações a altura é a mesma de antes, e os recursos têm de ser os mesmos. */
const CHECK_EVERY = 10;
const HEIGHTS = ["2,80", "2,90"] as const;
const WALL = "Parede entre Sala de estar / Cozinha e Quarto / Lavanderia";

const region = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const canvas = (page: Page) => region(page, "Casa em 3D").locator("canvas");
const height = (page: Page) =>
  region(page, "Elemento selecionado").getByRole("textbox", {
    name: /^Altura,/,
  });
const undo = (page: Page) => page.getByRole("button", { name: /^Desfazer/ });
const redo = (page: Page) => page.getByRole("button", { name: /^Refazer/ });

async function resources(page: Page) {
  await waitForIdle(page);
  return (await readProbe(page)).resources;
}

// Alta o bastante para a página caber inteira: rolar move a cena na tela, e isso já muda a captura. Estreita, porque são
// centenas de quadros desenhados por software, e uma cena grande tira tempo dos testes que rodam junto.
test.use({ viewport: { width: 480, height: 2600 } });

async function openEditor(page: Page) {
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
  await waitForIdle(page);
}
const select = (page: Page, name: string) =>
  region(page, "Elementos da casa")
    .getByRole("button", { name, exact: true })
    .first()
    .click();

test("trocar a seleção muitas vezes não aumenta os recursos gráficos (FR-084)", async ({
  page,
}) => {
  await openEditor(page);
  const others = ["Quarto", "Janela em Sala de estar", WALL];
  const cycle = async () => {
    for (const name of others) {
      await select(page, name);
      await waitForIdle(page);
    }
    return (await resources(page)).inUse;
  };
  const steady = await cycle();
  for (let round = 0; round < 3; round += 1)
    expect(await cycle()).toEqual(steady);
});

test("100 alterações, todas desfeitas e refeitas, não aumentam os recursos gráficos (EC-53, SC-010)", async ({
  page,
}) => {
  test.setTimeout(300_000);
  await openEditor(page);
  await select(page, WALL);
  await expect(height(page)).toHaveValue("2,70");
  await waitForIdle(page);
  const start = await imageOfScene(canvas(page));
  const atStart = await resources(page);
  const contexts = (await readProbe(page)).created;

  let steady: unknown;
  await test.step("alterar", async () => {
    for (let change = 1; change <= CHANGES; change += 1) {
      const text = HEIGHTS[change % 2] ?? HEIGHTS[0];
      await height(page).fill(text);
      await height(page).press("Enter");
      // O botão só some quando a alteração foi aceita, com a cena já trocada.
      await expect(
        page.getByRole("button", { name: "Aplicar", exact: true }),
      ).toHaveCount(0);
      if (change % CHECK_EVERY > 0) continue;
      const { inUse } = await resources(page);
      steady ??= inUse;
      expect(inUse, `alteração ${String(change)}`).toEqual(steady);
    }
  });

  // Prova que a contagem funciona: cada alteração trouxe uma geometria e apagou a anterior.
  const edited = await resources(page);
  expect(edited.deleted.Buffer - atStart.deleted.Buffer).toBeGreaterThanOrEqual(
    CHANGES,
  );

  await test.step("desfazer", async () => {
    for (let step = CHANGES; step >= 1; step -= 1) {
      await undo(page).click();
      await expect(height(page)).toHaveValue(
        step === 1 ? "2,70" : (HEIGHTS[(step - 1) % 2] ?? ""),
      );
    }
    await expect(undo(page)).toBeDisabled();
  });
  expect((await resources(page)).inUse).toEqual(atStart.inUse);
  expect(await isSameScene(page, start, await imageOfScene(canvas(page)))).toBe(
    true,
  );

  await test.step("refazer", async () => {
    for (let step = 1; step <= CHANGES; step += 1) {
      await redo(page).click();
      await expect(height(page)).toHaveValue(HEIGHTS[step % 2] ?? "");
    }
    await expect(redo(page)).toBeDisabled();
  });
  expect((await resources(page)).inUse).toEqual(steady);

  // Uma só cena do início ao fim: nenhuma alteração recria o contexto gráfico.
  const end = await readProbe(page);
  expect(end.alive).toBe(1);
  expect(end.created).toBe(contexts);
});
