import type { House } from "@repo/editor/house";
import { writeHouse } from "@repo/editor/house-file";

import { downloadText } from "./download-text";
import { houseFileName } from "./house-file-name";

/**
 * Exportar para arquivo (SPEC-004, FR-140, FR-143, SEC-008, EC-64, EC-65, EC-83). O conteúdo é o mesmo texto que vai
 * para o navegador (`writeHouse`), e o nome só leva a data e a hora do relógio recebido: `packages/editor` não tem relógio,
 * e a função não lê o da máquina. Só o último estado confirmado da casa vira arquivo. Nada sai do navegador.
 */
export type DownloadResult =
  | { readonly ok: true; readonly fileName: string }
  /** A casa passa do limite que a leitura aceitaria: um arquivo que não abriria não é entregue. */
  | { readonly ok: false; readonly reason: "too-large" };

export function downloadHouse(
  house: House,
  now: Date,
  deliver: (fileName: string, text: string) => void = downloadText,
): DownloadResult {
  const written = writeHouse(house);
  if (!written.ok) return { ok: false, reason: written.reason };
  const fileName = houseFileName(now);
  deliver(fileName, written.text);
  return { ok: true, fileName };
}
