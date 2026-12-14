import { describe, expect, it } from "vitest";

import {
  forbiddenWordsIn,
  measurementStateOf,
  NOTICE_TEXTS,
  ORIGIN_TEXTS,
  REVIEW_HELP_TEXT,
  STATUS_TEXTS,
} from "./review-texts";

/** Vocabulário da tela (C-11, FR-016, FR-104, EC-82, R-20). */

describe("origem e situação", () => {
  it("traduzem cada origem dos dados", () => {
    expect(ORIGIN_TEXTS).toEqual({
      user: "Informada no projeto",
      derived: "Recalculada pelo editor",
      plan: "Lida da planta",
      inferred: "Estimada",
    });
  });

  it("diz revisada, e não confirmada", () => {
    expect(STATUS_TEXTS).toEqual({
      confirmed: "revisada",
      unconfirmed: "não revisada",
    });
    expect(measurementStateOf("user", "unconfirmed")).toBe(
      "Informada no projeto · não revisada",
    );
    expect(measurementStateOf("plan", "confirmed")).toBe(
      "Lida da planta · revisada",
    );
  });
});

describe("palavras proibidas", () => {
  it.each([
    "Medidas confirmadas",
    "Confirmar a mudança",
    "Confirmado",
    "Informada por você no projeto",
    "fora do eixo",
    "medida no local",
    "sua casa",
    "Minha casa",
    "medida errada",
    "valor inválido",
  ])("reconhece %s", (text) => {
    expect(forbiddenWordsIn(text)).not.toEqual([]);
  });

  it.each([
    "Marcar como revisada",
    REVIEW_HELP_TEXT,
    "Informada no projeto · não revisada",
    "difere do desenho",
    "Casa de exemplo",
  ])("aceita %s", (text) => {
    expect(forbiddenWordsIn(text)).toEqual([]);
  });

  it("os textos dos avisos seguem o vocabulário, com o aviso de medir no local", () => {
    for (const { title, text } of Object.values(NOTICE_TEXTS)) {
      expect(forbiddenWordsIn(`${title} ${text}`)).toEqual([]);
    }
  });
});
