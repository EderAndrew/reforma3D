import { MAX_JSON_LENGTH } from "@repo/geometry/limits";
import { expect, it } from "vitest";
import * as limits from "./limits.ts";

it("os valores do contrato (data-model.md § Constantes)", () => {
  expect({ ...limits }).toEqual({
    MAX_HISTORY_STEPS: 100,
    MAX_HISTORY_CHARACTERS: 16 * 1024 * 1024,
    MAX_HOUSE_FILE_BYTES: 4 * 1024 * 1024,
    MAX_HOUSE_CHARACTERS: 2 * 1024 * 1024,
    MAX_COLORS: 5000,
  });
});

it("um projeto no limite do Geometry Core, com o máximo de cores, cabe no texto de uma casa", () => {
  // `{"wallId":"…64…","side":"right","roomId":"…64…","color":"#ffffff"},` com identificadores comuns, de até 64.
  const largestColor = 64 + 64 + 64;
  expect(MAX_JSON_LENGTH + limits.MAX_COLORS * largestColor).toBeLessThan(
    limits.MAX_HOUSE_CHARACTERS,
  );
});

it("o passo mais recente sempre cabe no histórico", () => {
  expect(2 * limits.MAX_HOUSE_CHARACTERS).toBeLessThan(
    limits.MAX_HISTORY_CHARACTERS,
  );
});
