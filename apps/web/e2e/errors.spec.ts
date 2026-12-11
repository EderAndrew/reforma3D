import { expect, test } from "./fixtures";

// O Chrome registra a resposta 404 do próprio documento como console.error. É o resultado
// esperado deste teste, não um erro da aplicação; qualquer outra mensagem continua reprovando.
const EXPECTED_404_LOG =
  "Failed to load resource: the server responded with a status of 404 (Not Found)";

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

    const expected404 = problems.consoleErrors.indexOf(EXPECTED_404_LOG);
    expect(expected404).toBeGreaterThanOrEqual(0);
    problems.consoleErrors.splice(expected404, 1);

    await page.getByRole("link", { name: "Voltar ao início" }).click();
    await expect(page).toHaveURL("/");
    await expect(
      page.getByRole("heading", { level: 1, name: "Diagnóstico da fundação" }),
    ).toBeVisible();
  });
});
