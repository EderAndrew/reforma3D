import { objectAt } from "@repo/spatial-validation/fixtures";

import { expect, test } from "./fixtures";
import { houseText, openHouseFile, region } from "./spatial-house";
import { instrumentWebGL } from "./webgl-probe";

/**
 * Muitos resultados (SPEC-006, US-008, FR-136, SEC-004, SC-020, EC-60): 200 móveis no mesmo ponto dão 19.900 conflitos. O
 * total é exato, a tela cria 50 itens por vez e continua respondendo.
 */
test("200 móveis no mesmo ponto: total exato e 50 itens por vez", async ({
  page,
}) => {
  await page.addInitScript(instrumentWebGL);
  await page.goto("/visualizacao");
  const scene = region(page, "Casa em 3D").locator("canvas");
  await expect(scene).toBeVisible({ timeout: 15_000 });
  await openHouseFile(
    page,
    houseText(
      Array.from({ length: 200 }, (_, index) => ({
        ...objectAt({
          id: `sofa-${String(index).padStart(3, "0")}`,
          type: "sofa",
          at: [3000, 2000],
        }),
        name: `Sofá ${String(index + 1)}`,
      })),
    ),
  );
  const check = region(page, "Conferência do espaço");
  const results = region(page, "Resultados da conferência");
  const items = results.locator("button[aria-expanded]");

  await expect(check).toContainText("19.900 conflitos.");
  await expect(results.getByRole("heading", { level: 3 })).toHaveText(
    "Móveis no mesmo espaço: 19.900",
  );
  await expect(items).toHaveCount(50);
  await expect(results).toContainText(
    "Mostrando 50 de 19.900. Todos foram conferidos.",
  );

  // "Próximo", no 50º, mostra mais 50 e leva o foco ao 51º (FR-135).
  await items.nth(49).click();
  await expect(results).toContainText("50 de 19.900");
  await results.getByRole("button", { name: "Próximo", exact: true }).click();
  await expect(items).toHaveCount(100);
  await expect(items.nth(50)).toBeFocused();
  await expect(items.nth(50)).toHaveAttribute("aria-expanded", "true");

  // Um filtro novo volta aos 50 primeiros, e o total continua à vista.
  await results.getByLabel("Gravidade").selectOption({ label: "Conflito" });
  await expect(items).toHaveCount(50);
  await expect(results).toContainText("Com o filtro: 19.900 de 19.900.");
  await results.getByLabel("Gravidade").selectOption({ label: "Todas" });

  await results.getByRole("button", { name: "Mostrar mais 50" }).click();
  await expect(items).toHaveCount(100);
  await expect(results).toContainText("Mostrando 100 de 19.900.");

  await items.nth(99).click();
  await expect(items.nth(99)).toHaveAttribute("aria-expanded", "true");
  await expect(results).toContainText("Identificado");
});
