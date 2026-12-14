import type { Page } from "@playwright/test";

/** A região temporária "Verificação" de `/verificacao`, antes de `/visualizacao` (SPEC-003, FR-162; SPEC-004, FR-012). */
export const picker = (page: Page) =>
  page
    .getByRole("region", { name: "Verificação" })
    .getByRole("combobox", { name: "Casa de teste" });

/** Abre outra casa de teste pelo nome que aparece na lista. */
export async function openFixture(page: Page, label: string) {
  if (!(await picker(page).isVisible()))
    await page
      .getByRole("region", { name: "Verificação" })
      .getByText("Verificação", { exact: true })
      .click();
  await picker(page).selectOption({ label });
}

export const FIXTURE_F = "F: Residência de referência";
export const FIXTURE_I = "I: Medida diferente do desenho";
export const FIXTURE_P = "P: Medida não confirmada";
export const FIXTURE_I_AND_P = "I e P: Os dois problemas";
