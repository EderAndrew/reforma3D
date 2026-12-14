/**
 * Vocabulário da tela (SPEC-004, contracts/ui-editor.md § Vocabulário da tela, FR-016, FR-104, C-11). Os dados dizem
 * `confirmed` e `user`, e a tela diz "revisada" e "Informada no projeto". Uma só versão do texto vale para o editor e
 * para `/verificacao`.
 */

export type MeasurementOrigin = "user" | "derived" | "plan" | "inferred";
export type MeasurementStatus = "confirmed" | "unconfirmed";

export const ORIGIN_TEXTS: Readonly<Record<MeasurementOrigin, string>> = {
  user: "Informada no projeto",
  derived: "Recalculada pelo editor",
  plan: "Lida da planta",
  inferred: "Estimada",
};

export const STATUS_TEXTS: Readonly<Record<MeasurementStatus, string>> = {
  confirmed: "revisada",
  unconfirmed: "não revisada",
};

/** "Informada no projeto · não revisada". */
export const measurementStateOf = (
  source: MeasurementOrigin,
  status: MeasurementStatus,
): string => `${ORIGIN_TEXTS[source]} · ${STATUS_TEXTS[status]}`;

/**
 * Explica "Marcar como revisada". A primeira frase responde à sessão com uma pessoa de fora, que leu o botão como "uma
 * confirmação" (SC-031): o valor já vale antes de marcar.
 */
export const REVIEW_HELP_TEXT =
  "Este valor já está aplicado na casa. O botão só registra que ele foi revisado. Não substitui medir no local.";

/** Valor calculado: nunca vem de uma entrada, e por isso não tem origem a mostrar. */
export const NOT_CALCULATED = "Não calculado";
export const NOT_CALCULATED_AREA = "Não calculada";

/** Palavras que não aparecem em texto visível, nome acessível nem anúncio (C-11). */
const FORBIDDEN: readonly RegExp[] = [
  "confirmad[oa]s?",
  "confirmar a mudança",
  "por você",
  "medidas? no local",
  "(?:sua|minha) casa",
  "errad[oa]s?",
  "inválid[oa]s?",
  "coordenadas?",
  "eixos?",
  "topologia",
  "offset",
  // `\b` não serve: para ele, "ê" não é letra, e "por você" nunca seria achado.
].map((words) => new RegExp(`(?<!\\p{L})(?:${words})(?!\\p{L})`, "iu"));

/** As palavras proibidas que o texto contém. Vazio quando o texto segue o vocabulário. */
export const forbiddenWordsIn = (text: string): string[] =>
  FORBIDDEN.flatMap((pattern) => pattern.exec(text)?.[0] ?? []);

export type NoticeKind = "confirmed" | "unconfirmed" | "inconsistent" | "empty";

export interface NoticeText {
  readonly title: string;
  readonly text: string;
}

export const NOTICE_TEXTS: Readonly<Record<NoticeKind, NoticeText>> = {
  confirmed: {
    title: "Medidas do modelo revisadas",
    text: "Os valores do modelo foram revisados. Isso não substitui medir no local.",
  },
  unconfirmed: {
    title: "Há medidas não revisadas",
    text: "O desenho usa medidas que ainda não foram revisadas. Você pode continuar e salvar assim. Confira no local antes de comprar ou contratar.",
  },
  inconsistent: {
    title: "Há medidas que diferem do desenho",
    text: "Uma medida informada difere do desenho. O desenho não foi alterado.",
  },
  empty: {
    title: "Casa sem paredes",
    text: "Este projeto ainda não tem paredes nem ambientes.",
  },
};
