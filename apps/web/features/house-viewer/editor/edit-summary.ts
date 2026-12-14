/**
 * O que a tela diz depois de aplicar uma alteração (SPEC-004, FR-058, FR-074, FR-075, contracts/ui-editor.md § Avisos de
 * medidas). Só o que mudou além do que a pessoa pediu: as áreas, as aberturas que alcançam outro ambiente, as revisões
 * perdidas e as cotas que passaram a diferir do desenho. Os números vêm da análise do Geometry Core.
 */
import type { ConfirmRef, EditEffects } from "@repo/editor/edits";

import { noticesOf } from "../measurement-notices";
import type { ReadyHouse } from "../scene/house-context";

import type { ElementNames } from "./element-names";

const APPLIED = "Mudança aplicada.";

/** Como cada campo é chamado na frase. */
const FIELD_WORDS: Readonly<Record<string, string>> = {
  height: "altura",
  thickness: "espessura",
  width: "largura",
  elevation: "distância do chão",
  offset: "posição",
  start: "ponta",
  end: "ponta",
  value: "cota",
};

/** Mais que isso encheria o anúncio: o resto vira uma quantidade. */
const MAX_LISTED = 3;

export function editSummaryOf({
  effects,
  subject,
  house,
  names,
}: {
  effects: EditEffects;
  /** O que a pessoa mudou. Não é repetido entre as revisões perdidas. */
  subject: readonly ConfirmRef[];
  /** A casa depois da alteração. */
  house: ReadyHouse;
  names: ElementNames;
}): readonly string[] {
  const sentences = [APPLIED];
  if (effects.resizedRoomIds.length > 0)
    sentences.push(
      `A área útil mudou em: ${effects.resizedRoomIds.map(names.room).join("; ")}.`,
    );
  for (const id of effects.relinkedOpeningIds)
    sentences.push(`${names.opening(id)} agora alcança outro ambiente.`);
  if (subject.length > 0)
    sentences.push(
      subject.length === 1
        ? "Esta medida ainda não foi revisada."
        : "Estas medidas ainda não foram revisadas.",
    );
  const lost = effects.unconfirmed.filter(
    (ref) => !subject.some((item) => sameRef(item, ref)),
  );
  if (lost.length > 0)
    sentences.push(
      `Também deixaram de estar revisadas: ${listed(lost.map((ref) => `${FIELD_WORDS[ref.field] ?? ref.field} de ${nameOf(ref, names)}`))}.`,
    );
  const { dimensions } = noticesOf(house);
  for (const id of effects.divergentDimensionIds) {
    const dimension = dimensions.find((item) => item.id === id);
    if (dimension?.difference)
      sentences.push(
        `${dimension.place} agora difere do desenho em ${dimension.difference}.`,
      );
  }
  return sentences;
}

/** Marcar como revisada só muda a situação: nada mais é dito (FR-076). */
export const confirmSummaryOf = (count: number): string =>
  count === 1
    ? "Medida marcada como revisada."
    : `${String(count)} medidas marcadas como revisadas.`;

const sameRef = (a: ConfirmRef, b: ConfirmRef): boolean =>
  a.entity === b.entity && a.id === b.id && a.field === b.field;

/** Os nomes têm "e" e vírgula: itens separados por ponto e vírgula não se confundem com eles. */
function listed(items: readonly string[]): string {
  const shown = items.slice(0, MAX_LISTED);
  const hidden = items.length - shown.length;
  return hidden > 0
    ? [...shown, `mais ${String(hidden)}`].join("; ")
    : shown.join("; ");
}

function nameOf(ref: ConfirmRef, names: ElementNames): string {
  switch (ref.entity) {
    case "wall":
      return names.wall(ref.id);
    case "opening":
      return names.opening(ref.id);
    case "virtualBoundary":
      return "divisão entre ambientes";
    case "dimension":
      return "cota";
  }
}
