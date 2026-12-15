import { describe, expect, it } from "vitest";

import type { SaveStatus } from "./save-queue";
import { ANNOUNCED, SAVE_TEXTS } from "./save-texts";

const STATUSES: SaveStatus[] = [
  "unchanged",
  "unsaved",
  "saving",
  "saved",
  "failed",
  "other-tab",
  "disabled",
];

describe("textos da gravação", () => {
  it("cada situação tem o texto do contrato", () => {
    expect(SAVE_TEXTS).toEqual({
      unchanged: "Nenhuma mudança para salvar",
      unsaved: "Mudanças ainda não salvas",
      saving: "Salvando…",
      saved: "Salvo neste navegador",
      failed: "Não foi possível salvar",
      "other-tab": "Este projeto mudou em outra aba",
      disabled: "Mudanças não serão salvas: os dados guardados têm problema",
    });
  });

  it("só falha, conflito e gravação desligada são anunciados", () => {
    expect(STATUSES.filter((status) => ANNOUNCED.has(status))).toEqual([
      "failed",
      "other-tab",
      "disabled",
    ]);
  });

  it("nenhum texto mostra código de erro ou nome interno", () => {
    for (const text of Object.values(SAVE_TEXTS))
      expect(text).not.toMatch(/indexeddb|revision|revisão|erro \d|quota/i);
  });
});
