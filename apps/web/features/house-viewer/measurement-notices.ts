import { formatLength } from "./format";
import type { ReadyHouse } from "./scene/house-context";

/**
 * Da situação das medidas e das cotas para os textos da página (US-008, contracts/ui-visualization.md § Textos por
 * situação). Uma divergência nunca é tratada como invalidez, e nenhuma medida é ajustada (FR-012).
 */

export type NoticeKind = "confirmed" | "unconfirmed" | "inconsistent" | "empty";

interface NoticeText {
  readonly title: string;
  readonly text: string;
}

export interface MeasurementNotice extends NoticeText {
  readonly kind: NoticeKind;
}

export const NOTICE_TEXTS: Readonly<Record<NoticeKind, NoticeText>> = {
  confirmed: {
    title: "Medidas confirmadas",
    text: "Todas as medidas desta casa foram confirmadas.",
  },
  unconfirmed: {
    title: "Há medidas não confirmadas",
    text: "O desenho usa medidas que ainda não foram confirmadas. Confira-as antes de comprar ou contratar.",
  },
  inconsistent: {
    title: "Há medidas que não combinam",
    text: "Uma medida informada é diferente da medida no desenho. O desenho não foi alterado.",
  },
  empty: {
    title: "Casa sem paredes",
    text: "Este projeto ainda não tem paredes nem ambientes.",
  },
};

/** Cota divergente, em conflito ou não confirmada. Comprimentos já em metros, prontos para exibir. */
export interface DimensionDetail {
  readonly id: string;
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
  readonly details: readonly DimensionDetail[];
}

/** Com até 300 cotas do mesmo trecho, listar todas em cada uma encheria a página. */
const MAX_CONFLICTS_SHOWN = 3;

export function noticesOf(house: ReadyHouse): MeasurementNotices {
  return {
    notices: kindsOf(house).map((kind) => ({ kind, ...NOTICE_TEXTS[kind] })),
    details: detailsOf(house),
  };
}

/** Uma casa vazia não é apresentada como confirmada, embora o Geometry Core a classifique assim (EC-01, C-6). */
function kindsOf({
  isEmpty,
  hasInconsistency,
  hasUnconfirmed,
}: ReadyHouse): NoticeKind[] {
  const kinds: NoticeKind[] = [];
  if (isEmpty) kinds.push("empty");
  if (hasInconsistency) kinds.push("inconsistent");
  if (hasUnconfirmed) kinds.push("unconfirmed");
  return kinds.length > 0 ? kinds : ["confirmed"];
}

function detailsOf({
  project: { rooms },
  analysis: { dimensions },
}: ReadyHouse): DimensionDetail[] {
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
    if (!isDivergent && !isUnconfirmed && conflictingIds.length === 0)
      return [];

    // As duas faces de uma cota medida são sempre de um mesmo ambiente.
    const room = rooms.find(({ walls }) =>
      [from, to].every((face) =>
        walls.some(
          ({ wallId, side }) => wallId === face.wallId && side === face.side,
        ),
      ),
    );
    return {
      id,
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
  });
}

function conflictValues(valuesMm: readonly number[]): string[] {
  const distinct = [...new Set(valuesMm)].sort((one, other) => one - other);
  const shown = distinct.slice(0, MAX_CONFLICTS_SHOWN).map(formatLength);
  const hidden = distinct.length - shown.length;
  return hidden > 0 ? [...shown, `mais ${String(hidden)}`] : shown;
}
