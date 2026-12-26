/**
 * Os filtros da lista de resultados e a ordem de "Anterior" e "Próximo" (SPEC-006, US-008, FR-135). Funções puras: o
 * filtro muda só o que a lista mostra, nunca o relatório nem as quantidades do resumo (FR-137).
 */
import type { Finding, Severity } from "@repo/spatial-validation/analyze";

import { OUTSIDE_ROOMS } from "../element-list-items";

/** Quantos resultados a tela cria de cada vez (FR-136, SEC-004). */
export const STEP = 50;

export interface Filters {
  readonly severity: Severity | "all";
  /** `all`, `outside` ou `room:<id>`. */
  readonly room: string;
}

export const NO_FILTERS: Filters = { severity: "all", room: "all" };

/** O filtro e quanto de cada parte da lista está na tela. */
export interface ListView {
  readonly filters: Filters;
  readonly shown: number;
  readonly shownInfos: number;
}

export const INITIAL_VIEW: ListView = {
  filters: NO_FILTERS,
  shown: STEP,
  shownInfos: STEP,
};

/** Um filtro novo volta a mostrar os 50 primeiros. */
export const withFilters = (view: ListView, filters: Filters): ListView => ({
  ...view,
  filters,
  shown: STEP,
  shownInfos: STEP,
});

/** Quantos mostrar, de 50 em 50, para o item dessa posição estar na tela. */
export const countToShow = (index: number): number =>
  (Math.floor(index / STEP) + 1) * STEP;

export const isFiltering = ({ severity, room }: Filters): boolean =>
  severity !== "all" || room !== "all";

const isIn = ({ place }: Finding, room: string) =>
  room === "outside"
    ? place.roomIds.length === 0
    : place.roomIds.some((id) => `room:${id}` === room);

export function filterFindings(
  findings: readonly Finding[],
  filters: Filters,
): readonly Finding[] {
  if (!isFiltering(filters)) return findings;
  const { severity, room } = filters;
  return findings.filter(
    (finding) =>
      (severity === "all" || finding.severity === severity) &&
      (room === "all" || isIn(finding, room)),
  );
}

/** Os ambientes que têm resultados, por nome, e o escolhido, mesmo que os dele tenham sumido. */
export function roomOptionsOf(
  findings: readonly Finding[],
  chosen: string,
  nameOf: (roomId: string) => string,
): readonly { readonly value: string; readonly label: string }[] {
  const ids = new Set(findings.flatMap(({ place }) => place.roomIds));
  if (chosen.startsWith("room:")) ids.add(chosen.slice("room:".length));
  const rooms = [...ids]
    .map((id) => ({ value: `room:${id}`, label: nameOf(id) }))
    .sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
  const hasOutside =
    chosen === "outside" ||
    findings.some(({ place }) => place.roomIds.length === 0);
  return hasOutside
    ? [...rooms, { value: "outside", label: OUTSIDE_ROOMS }]
    : rooms;
}

/** A ordem em que a tela mostra: um título por categoria, e as informações depois do resto. */
export function sequenceOf(findings: readonly Finding[]): readonly Finding[] {
  const byCategory = (part: readonly Finding[]) =>
    [...Map.groupBy(part, ({ category }) => category).values()].flat();
  return [
    ...byCategory(findings.filter(({ severity }) => severity !== "info")),
    ...byCategory(findings.filter(({ severity }) => severity === "info")),
  ];
}

export function neighboursOf(sequence: readonly Finding[], key: string) {
  const index = sequence.findIndex((finding) => finding.key === key);
  return { index, previous: sequence[index - 1], next: sequence[index + 1] };
}
