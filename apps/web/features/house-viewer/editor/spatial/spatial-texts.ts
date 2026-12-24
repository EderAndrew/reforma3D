/**
 * Os textos do resumo da conferência do espaço (SPEC-006, contracts/ui-spatial.md § Resumo). Nenhum afirma que algo
 * cabe, passa ou está seguro (FR-162).
 */
import type { SpatialReport } from "@repo/spatial-validation/analyze";

import type { Situation } from "./check-state";
import { formatCount } from "./finding-texts";

export interface SummaryText {
  readonly headline: string;
  readonly details: readonly string[];
}

export const CHECK_TITLE = "Conferência do espaço";
export const RETRY = "Tentar de novo";

export const NOT_CHECKED_TITLE = "O que não é conferido";
/** O que a conferência deixa de fora (FR-090, FR-161), sempre à vista junto dos resultados. */
export const NOT_CHECKED: readonly string[] = [
  "Circulação pela casa",
  "Abertura de portas e janelas",
  "Espaço de instalação",
  "Altura em relação ao teto",
  "Apoio e peso",
  "Normas técnicas",
];

/** Quantos elementos sem análise são citados pelo nome antes de "e mais N". */
const NAMED = 5;

const counted = (count: number, one: string, many: string) =>
  `${formatCount(count)} ${count === 1 ? one : many}`;

/** "2 conflitos e 1 ponto de atenção". A quantidade zero não é escrita. */
function problemsOf({ counts }: SpatialReport): string {
  return [
    counts.conflict > 0 && counted(counts.conflict, "conflito", "conflitos"),
    counts.attention > 0 &&
      counted(counts.attention, "ponto de atenção", "pontos de atenção"),
  ]
    .filter(Boolean)
    .join(" e ");
}

function sentenceOf(report: SpatialReport): string {
  const problems = problemsOf(report);
  if (report.status === "complete")
    return problems
      ? `${problems}.`
      : "Nenhum conflito encontrado no que o sistema confere.";
  // Uma análise incompleta nunca diz que não há conflito (SC-023).
  return problems
    ? `Conferência incompleta: ao menos ${problems}.`
    : "Conferência incompleta.";
}

/** `nameOf` dá o nome de um objeto com o tipo, como `Sofá "Sofá 2"` (SEC-012). */
export function summaryOf(
  situation: Situation,
  objectCount: number,
  nameOf: (objectId: string) => string,
): SummaryText {
  if (objectCount === 0)
    return {
      headline: "Nada a conferir: a casa ainda não tem móveis.",
      details: [],
    };
  if (situation.status === "running")
    return { headline: "Conferindo o espaço…", details: [] };
  if (situation.status === "unavailable")
    return {
      headline:
        "Não foi possível conferir o espaço. A casa e a gravação continuam normais.",
      details: [],
    };
  const { report } = situation;
  if (situation.status === "editing")
    return {
      headline:
        "Você está mudando a posição de um objeto. Estes números são de antes da mudança.",
      details: [sentenceOf(report)],
    };
  const { info } = report.counts;
  const names = report.unanalyzed.slice(0, NAMED).map(({ id }) => nameOf(id));
  const others = report.unanalyzed.length - names.length;
  return {
    headline: sentenceOf(report),
    details: [
      ...(report.limits === "no-rooms"
        ? ["Não há ambientes para comparar os limites da casa."]
        : []),
      ...(info > 0 ? [counted(info, "informação", "informações")] : []),
      ...(names.length > 0
        ? [
            `Não foi possível conferir: ${names.join(", ")}${others > 0 ? ` e mais ${String(others)}` : ""}`,
          ]
        : []),
    ],
  };
}
