import { formatLength } from "./format";
import { NOTICE_TEXTS, type NoticeKind, type NoticeText } from "./review-texts";
import type { ReadyHouse } from "./scene/house-context";

/**
 * Da situação das medidas e das cotas para os textos da página (US-008, contracts/ui-visualization.md § Textos por
 * situação). Uma divergência nunca é tratada como invalidez, e nenhuma medida é ajustada (FR-012).
 */

export type { NoticeKind };

export interface MeasurementNotice extends NoticeText {
  readonly kind: NoticeKind;
  /** Uma frase por cota que difere do desenho, no lugar do texto geral (FR-103). Vazio nos outros avisos. */
  readonly lines: readonly string[];
}

/** Uma cota, com os comprimentos já em metros, prontos para exibir. */
export interface DimensionDetail {
  readonly id: string;
  /** O valor informado, em milímetros: o que a confirmação leva como valor mostrado (D-13). */
  readonly declaredMm: number;
  /** Nome do ambiente em que a cota foi tirada. */
  readonly place: string;
  readonly declared: string;
  readonly drawn: string;
  /** Sem sinal. `null` quando a cota corresponde ao desenho, dentro da tolerância do Geometry Core. */
  readonly difference: string | null;
  readonly isUnconfirmed: boolean;
  /** Outros valores informados para o mesmo trecho, sem repetição, confirmados ou não. */
  readonly conflictsWith: readonly string[];
}

export interface MeasurementNotices {
  /** Nunca vazio. Uma casa com os dois problemas traz os dois avisos (FR-010). */
  readonly notices: readonly MeasurementNotice[];
  /** Só as cotas divergentes, em conflito ou não confirmadas. */
  readonly details: readonly DimensionDetail[];
  /** Todas as cotas, na ordem do projeto, as que combinam também (FR-102). */
  readonly dimensions: readonly DimensionDetail[];
}

/** Com até 300 cotas do mesmo trecho, listar todas em cada uma encheria a página. */
const MAX_CONFLICTS_SHOWN = 3;
const MAX_DIVERGENCES_SHOWN = 3;

export function noticesOf(house: ReadyHouse): MeasurementNotices {
  const rows = rowsOf(house);
  const lines = divergenceLines(rows.map(({ detail }) => detail));
  return {
    notices: kindsOf(house).map((kind) => ({
      kind,
      ...NOTICE_TEXTS[kind],
      lines: kind === "inconsistent" ? lines : [],
    })),
    details: rows
      .filter(({ needsAttention }) => needsAttention)
      .map(({ detail }) => detail),
    dimensions: rows.map(({ detail }) => detail),
  };
}

/** O mesmo tom com a cota revisada ou não: pode ser uma mudança em teste ou uma medida a corrigir (EC-81). */
function divergenceLines(dimensions: readonly DimensionDetail[]): string[] {
  const divergent = dimensions.filter(({ difference }) => difference !== null);
  const lines = divergent
    .slice(0, MAX_DIVERGENCES_SHOWN)
    .map(
      ({ place, declared, drawn, difference, isUnconfirmed }) =>
        `${place}: a medida informada (${declared}) difere do desenho (${drawn}) em ${String(difference)}. Pode ser uma mudança em teste ou uma medida a corrigir. ${isUnconfirmed ? "Ainda não revisada" : "Revisada"}.`,
    );
  const hidden = divergent.length - lines.length;
  if (hidden === 0) return lines;
  return [
    ...lines,
    hidden === 1
      ? "Mais 1 medida difere do desenho."
      : `Mais ${String(hidden)} medidas diferem do desenho.`,
  ];
}

/** Uma casa vazia não é apresentada como confirmada, embora o Geometry Core a classifique assim (EC-01, C-6). */
function kindsOf({
  isEmpty,
  hasInconsistency,
  hasUnconfirmed,
  analysis: { dimensions },
}: ReadyHouse): NoticeKind[] {
  const kinds: NoticeKind[] = [];
  if (isEmpty) kinds.push("empty");
  // O Geometry Core só aponta como problema a cota revisada (L-16). Para a pessoa, o desenho diferir de um valor
  // informado é o mesmo aviso, revisado ou não, pela classificação (FR-074, C-10).
  if (
    hasInconsistency ||
    dimensions.some(
      (dimension) =>
        dimension.available && dimension.classification === "divergent",
    )
  )
    kinds.push("inconsistent");
  if (hasUnconfirmed) kinds.push("unconfirmed");
  return kinds.length > 0 ? kinds : ["confirmed"];
}

function rowsOf({
  project: { rooms },
  analysis: { dimensions },
}: ReadyHouse): { detail: DimensionDetail; needsAttention: boolean }[] {
  const declaredById = new Map(
    dimensions.map(({ id, declaredMm }) => [id, declaredMm]),
  );
  return dimensions.flatMap((dimension) => {
    // Sem medida calculada, o projeto teria um erro e não seria desenhado.
    if (!dimension.available) return [];
    const { id, from, to, declaredMm, calculatedMm, conflictingIds } =
      dimension;
    const isDivergent = dimension.classification === "divergent";
    const isUnconfirmed = dimension.status !== "confirmed";

    // As duas faces de uma cota medida são sempre de um mesmo ambiente.
    const room = rooms.find(({ walls }) =>
      [from, to].every((face) =>
        walls.some(
          ({ wallId, side }) => wallId === face.wallId && side === face.side,
        ),
      ),
    );
    const detail: DimensionDetail = {
      id,
      declaredMm,
      place: room?.name ?? "Medida da casa",
      declared: formatLength(declaredMm),
      drawn: formatLength(calculatedMm),
      difference: isDivergent
        ? formatLength(dimension.absoluteDivergenceMm)
        : null,
      isUnconfirmed,
      conflictsWith: conflictValues(
        conflictingIds.flatMap((other) => declaredById.get(other) ?? []),
      ),
    };
    return {
      detail,
      needsAttention: isDivergent || isUnconfirmed || conflictingIds.length > 0,
    };
  });
}

function conflictValues(valuesMm: readonly number[]): string[] {
  const distinct = [...new Set(valuesMm)].sort((one, other) => one - other);
  const shown = distinct.slice(0, MAX_CONFLICTS_SHOWN).map(formatLength);
  const hidden = distinct.length - shown.length;
  return hidden > 0 ? [...shown, `mais ${String(hidden)}`] : shown;
}
