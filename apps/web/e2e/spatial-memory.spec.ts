import { objectAt } from "@repo/spatial-validation/fixtures";
import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { memoryOf } from "./heap";
import { houseText, openHouseFile, region } from "./spatial-house";
import { instrumentWebGL, readProbe, waitForIdle } from "./webgl-probe";

/**
 * Cem alterações com um resultado aberto (SPEC-006, T101, NFR-006, SC-025): os recursos gráficos ficam como no início,
 * e os dados da aplicação, dentro de 5%. A meta vale para os dados, e não para o código que o motor compila (SPEC-005,
 * validation/performance.md). O sofá atravessa a parede e anda ao longo dela, e o resultado continua o mesmo.
 */
const CHANGES = 100;
const CHECK_EVERY = 20;
const CROSSING =
  'Sofá "Alvo" atravessa a parede entre Sala de estar / Cozinha e Quarto / Lavanderia.';

const house = () =>
  houseText([
    {
      ...objectAt({ id: "a", type: "sofa", at: [5950, 2000] }),
      name: "Alvo",
    },
  ]);

// Estreita e alta: a cena desenhada por software fica pequena, e a página cabe sem rolar.
test.use({ viewport: { width: 480, height: 2600 } });

const check = (page: Page) => region(page, "Conferência do espaço");
const finding = (page: Page) =>
  region(page, "Resultados da conferência").getByRole("button", {
    name: `Conflito: ${CROSSING}`,
  });

async function resources(page: Page) {
  await waitForIdle(page);
  return (await readProbe(page)).resources;
}

/** Escolhe o sofá e abre o resultado dele. */
async function openFinding(page: Page) {
  await region(page, "Elementos da casa")
    .getByRole("button", { name: "Alvo, Sofá", exact: true })
    .click();
  await finding(page).click();
  await expect(finding(page)).toHaveAttribute("aria-expanded", "true");
  await waitForIdle(page);
}

/** Uma alteração por vez, ida e volta, cada uma esperando a análise nova. */
async function move(page: Page, times: number) {
  const panel = region(page, "Elemento selecionado");
  for (let change = 0; change < times; change += 1) {
    const runs = Number(await check(page).getAttribute("data-runs"));
    await panel
      .getByRole("button", {
        name: change % 2 === 0 ? "Para a frente" : "Para trás",
      })
      .click();
    await expect(check(page)).toHaveAttribute("data-runs", String(runs + 1));
  }
}

test("100 alterações com um resultado aberto não acumulam recursos gráficos nem dados (NFR-006, SC-025)", async ({
  page,
}) => {
  test.setTimeout(300_000);
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  await expect(region(page, "Casa em 3D").locator("canvas")).toBeVisible({
    timeout: 15_000,
  });
  const text = house();
  // Aquecimento: o que só aparece na primeira vez fica fora da comparação.
  await openHouseFile(page, text);
  await openFinding(page);
  await move(page, 10);

  // Abrir de novo zera o histórico: as duas leituras da memória partem do mesmo estado.
  await openHouseFile(page, text);
  const cdp = await page.context().newCDPSession(page);
  const before = await memoryOf(cdp);
  await openFinding(page);
  const atStart = await resources(page);

  for (let done = CHECK_EVERY; done <= CHANGES; done += CHECK_EVERY) {
    await move(page, CHECK_EVERY);
    await expect(finding(page)).toHaveAttribute("aria-expanded", "true");
    const { inUse } = await resources(page);
    const { Program: programs, ...rest } = atStart.inUse;
    expect(inUse, `alteração ${String(done)}`).toMatchObject(rest);
    // Pode haver um a menos: o `Line` da drei descarta o material do traço que mudou, às vezes logo depois do desenho,
    // e o programa só é refeito no quadro seguinte. A mais seria acúmulo.
    expect(inUse.Program, `alteração ${String(done)}`).toBeLessThanOrEqual(
      programs,
    );
  }
  // Prova que a contagem enxerga a troca: houve geometria apagada no caminho.
  expect((await resources(page)).deleted.Buffer).toBeGreaterThan(
    atStart.deleted.Buffer,
  );

  await openHouseFile(page, text);
  await waitForIdle(page);
  const after = await memoryOf(cdp);
  console.log(
    `SC-025 dados da aplicação (KB): ${String(before.appKb)} -> ${String(after.appKb)}`,
  );
  expect(after.appKb).toBeLessThanOrEqual(before.appKb * 1.05);
});
