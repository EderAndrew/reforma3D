import { describe, expect, it } from "vitest";

import type { SaveStatus } from "./save-queue";
import {
  ANNOUNCED,
  budgetProblemText,
  CONTINUE_NOTE,
  CONTINUE_TITLE,
  EXPORT_NOTE,
  OPEN_FILE_NOTE,
  REFUSAL_TITLES,
  REPLACE_CURRENT,
  REPLACE_DISABLED_NOTE,
  REPLACE_FROM_FILE,
  REPLACE_NOTE,
  REPLACE_OBJECTS,
  REPLACE_TITLE,
  REPLACE_WRITE_FAILED,
  RESTORE_NOTE,
  RESTORE_TITLE,
  SAVE_TEXTS,
} from "./save-texts";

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

  it("os textos de trocar de casa são os do contrato", () => {
    expect(REPLACE_TITLE).toBe("Substituir o projeto?");
    expect(REPLACE_CURRENT("Casa A")).toBe("Projeto atual: Casa A.");
    expect(REPLACE_FROM_FILE("Casa B")).toBe("Projeto do arquivo: Casa B");
    expect(REPLACE_NOTE).toBe(
      "O projeto atual será substituído, e o histórico, limpo.",
    );
    expect(REPLACE_DISABLED_NOTE).toBe(
      "Os dados guardados com problema serão substituídos.",
    );
    expect(RESTORE_TITLE).toBe("Voltar ao exemplo original?");
    expect(RESTORE_NOTE("Casa A")).toBe(
      "Suas mudanças em Casa A serão substituídas, e o histórico, limpo.",
    );
    expect(REPLACE_OBJECTS(0)).toBe("A casa atual não tem objetos.");
    expect(REPLACE_OBJECTS(1)).toBe(
      "A casa atual tem 1 objeto, que será trocado junto com ela.",
    );
    expect(REPLACE_OBJECTS(20)).toBe(
      "A casa atual tem 20 objetos, que serão trocados junto com ela.",
    );
    expect(REPLACE_WRITE_FAILED).toBe(
      "Não foi possível salvar o outro projeto. Nada foi trocado.",
    );
    expect(CONTINUE_TITLE).toBe("Continuar sem salvar?");
    expect(CONTINUE_NOTE).toBe(
      "O histórico será perdido, e o projeto aberto se perde ao fechar a página. O anterior continua salvo até a próxima gravação dar certo.",
    );
    expect(EXPORT_NOTE).toBe(
      "O arquivo contém a planta deste projeto e não tem senha.",
    );
    expect(OPEN_FILE_NOTE).toBe(
      "Abre projetos exportados por este editor. Não lê plantas, imagens nem PDF.",
    );
    expect(REFUSAL_TITLES).toEqual({
      "not-a-house": "Este arquivo não é um projeto salvo pelo Reforma3D.",
      "unsupported-version":
        "Este arquivo é de uma versão que ainda não abrimos.",
      "too-large": "Este arquivo é grande demais.",
      problems: "Este arquivo tem problemas.",
    });
  });

  it("nenhum texto novo usa as palavras que o contrato proíbe", () => {
    const all = [
      EXPORT_NOTE,
      OPEN_FILE_NOTE,
      REPLACE_TITLE,
      REPLACE_NOTE,
      REPLACE_DISABLED_NOTE,
      RESTORE_TITLE,
      REPLACE_WRITE_FAILED,
      CONTINUE_TITLE,
      CONTINUE_NOTE,
      ...Object.values(REFUSAL_TITLES),
    ];
    for (const text of all) {
      expect(text).not.toMatch(
        /área total|confirmada|por você|sua casa|indexeddb|revision|revisão|erro \d|json|schema/i,
      );
      // Sem travessão nos textos novos.
      expect(text).not.toMatch(/[—–]/);
    }
  });
});

describe("orçamento do arquivo (SPEC-007, house-file-v3.md)", () => {
  it("diz a parte e o número do item, a partir de 1", () => {
    expect(
      budgetProblemText({ kind: "invalid", part: "materials", index: 2 }),
    ).toBe("O material 3 do arquivo tem um valor que não é aceito.");
    expect(
      budgetProblemText({ kind: "repeated", part: "walls", index: 0 }),
    ).toBe("A aplicação em parede 1 do arquivo aparece repetida.");
    expect(budgetProblemText({ kind: "too-many", part: "links" })).toBe(
      "O arquivo tem ligações demais.",
    );
  });
});
