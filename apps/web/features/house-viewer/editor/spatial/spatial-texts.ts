/**
 * Os textos do resumo da conferência do espaço (SPEC-006, contracts/ui-spatial.md § Resumo). Nenhum afirma que algo
 * cabe, passa ou está seguro (FR-162). Enquanto só as relações entre móveis são conferidas, a ressalva do G-02 acompanha
 * todo resumo, e a quantidade diz "entre móveis".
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
/**
 * O que a conferência deixa de fora (FR-090, FR-161), sempre à vista junto dos resultados. Paredes, vãos e limites da
 * casa saem daqui quando passarem a ser conferidos.
 */
export const NOT_CHECKED: readonly string[] = [
  "Móveis que atravessam paredes",
  "Móveis em portas, passagens e janelas",
  "Móveis fora dos limites da casa",
  "Circulação pela casa",
  "Abertura de portas e janelas",
  "Espaço de instalação",
  "Altura em relação ao teto",
  "Apoio e peso",
  "Normas técnicas",
];

const CAVEAT = "Paredes e portas ainda não são conferidas.";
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
      ? `${problems} entre móveis.`
      : "Nenhum conflito entre móveis.";
  // Uma análise incompleta nunca diz que não há conflito (SC-023).
  return problems
    ? `Conferência incompleta: ao menos ${problems} entre móveis.`
    : "Conferência incompleta.";
}

const withCaveat = (sentence: string) => `${sentence} ${CAVEAT}`;

/** `nameOf` dá o nome de um objeto com o tipo, como `Sofá "Sofá 2"` (SEC-012). */
export function summaryOf(
  situation: Situation,
  objectCount: number,
  nameOf: (objectId: string) => string,
): SummaryText {
  if (objectCount === 0)
    return {
      headline: withCaveat("Nada a conferir: a casa ainda não tem móveis."),
      details: [],
    };
  if (situation.status === "running")
    return { headline: withCaveat("Conferindo o espaço…"), details: [] };
  if (situation.status === "unavailable")
    return {
      headline: withCaveat(
        "Não foi possível conferir o espaço. A casa e a gravação continuam normais.",
      ),
      details: [],
    };
  const { report } = situation;
  if (situation.status === "editing")
    return {
      headline:
        "Você está mudando a posição de um objeto. Estes números são de antes da mudança.",
      details: [withCaveat(sentenceOf(report))],
    };
  const { info } = report.counts;
  const names = report.unanalyzed.slice(0, NAMED).map(({ id }) => nameOf(id));
  const others = report.unanalyzed.length - names.length;
  return {
    headline: withCaveat(sentenceOf(report)),
    details: [
      ...(info > 0 ? [counted(info, "informação", "informações")] : []),
      ...(names.length > 0
        ? [
            `Não foi possível conferir: ${names.join(", ")}${others > 0 ? ` e mais ${String(others)}` : ""}`,
          ]
        : []),
    ],
  };
}
