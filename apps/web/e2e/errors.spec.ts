import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";

import { expect, test, type PageProblems } from "./fixtures";

// O Chrome registra a resposta 404 do próprio documento como console.error. É o resultado
// esperado deste teste, não um erro da aplicação; qualquer outra mensagem continua reprovando.
// O Firefox e o Safari não registram nada.
const EXPECTED_404_LOG =
  "Failed to load resource: the server responded with a status of 404 (Not Found)";

function discardExpected404(problems: PageProblems, page: Page) {
  const index = problems.consoleErrors.indexOf(EXPECTED_404_LOG);
  if (page.context().browser()?.browserType().name() !== "chromium") {
    expect(index).toBe(-1);
    return;
  }
  expect(index).toBeGreaterThanOrEqual(0);
  problems.consoleErrors.splice(index, 1);
}

// contracts/ui-diagnostic-page.md § Páginas de erro (US-002 cenário 4, FR-022).
test.describe("página não encontrada", () => {
  test("rota inexistente responde 404 com link de volta ao início", async ({
    page,
    problems,
  }) => {
    const response = await page.goto("/nao-existe");

    expect(response?.status()).toBe(404);
    await expect(
      page.getByRole("heading", { level: 1, name: "Página não encontrada" }),
    ).toBeVisible();

    discardExpected404(problems, page);

    await page.getByRole("link", { name: "Voltar ao início" }).click();
    await expect(page).toHaveURL("/");
    await expect(
      page.getByRole("heading", { level: 1, name: "Diagnóstico da fundação" }),
    ).toBeVisible();
  });

  // O axe só vê o estado atual da página, então o hover precisa de uma análise própria.
  test("o botão primário mantém o contraste AA no hover e ao ser pressionado (FR-034)", async ({
    page,
    problems,
  }) => {
    // Sem transição, a cor final vale de imediato.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/nao-existe");
    await page.getByRole("link", { name: "Voltar ao início" }).hover();

    const contrastViolations = async () =>
      (await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze())
        .violations;
    expect(await contrastViolations()).toEqual([]);

    await page.mouse.down();
    expect(await contrastViolations()).toEqual([]);
    await page.mouse.move(0, 0);
    await page.mouse.up();

    discardExpected404(problems, page);
  });
});
