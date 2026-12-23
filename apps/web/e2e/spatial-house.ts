import { openHouse } from "@repo/editor/house";
import { writeHouse } from "@repo/editor/house-file";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import type { Page } from "@playwright/test";

import { expect } from "./fixtures";
import { waitForIdle } from "./webgl-probe";

/** Abrir, pela tela, a casa de referência com os móveis de um teste da conferência do espaço (SPEC-006). */
export const region = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });

export function houseText(objects: readonly unknown[]): string {
  const opened = openHouse(
    JSON.parse(JSON.stringify(referenceHouse.project)),
    undefined,
    JSON.parse(JSON.stringify(objects)),
  );
  if (!opened.ok) throw new Error(opened.reason);
  const written = writeHouse(opened.house);
  if (!written.ok) throw new Error("a casa não foi escrita");
  return written.text;
}

export async function openHouseFile(page: Page, text: string) {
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
  await expect(region(page, "Conferência do espaço")).toHaveAttribute(
    "data-spatial-status",
    "complete",
  );
  await waitForIdle(page);
}

export interface StoredHouse {
  readonly revision: number;
  readonly text: string;
}

/** O registro como está no navegador, lido por fora da aplicação. */
export const storedHouse = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<StoredHouse | null>((resolve, reject) => {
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
            resolve((get.result ?? null) as StoredHouse | null);
          };
        };
      }),
  );

/** Grava um registro por fora da aplicação, como se ele já estivesse no navegador. */
export const seedStoredHouse = (page: Page, value: StoredHouse) =>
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
