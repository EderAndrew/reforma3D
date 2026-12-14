/**
 * O valor digitado e ainda não aplicado de cada campo aberto (SPEC-004, data-model.md § Ciclo de uma alteração, FR-059,
 * EC-13, EC-44, P-06). Funções puras: a store guarda o mapa, e a tela decide quando perguntar. Nenhuma validação nem
 * geração de cena acontece ao digitar (SC-022).
 */

import type { ConfirmRef, Edit } from "@repo/editor/edits";

/** O que o campo muda. Serializável: a janela de escolha aplica um valor sem ter o campo na tela. */
export type FieldTarget =
  | {
      readonly type: "wall-size";
      readonly wallId: string;
      readonly field: "height" | "thickness";
    }
  | {
      readonly type: "opening-size";
      readonly openingId: string;
      readonly field: "width" | "height" | "elevation";
    }
  | { readonly type: "dimension-value"; readonly dimensionId: string };

export const keyOf = (target: FieldTarget): string => {
  switch (target.type) {
    case "wall-size":
      return `wall:${target.wallId}:${target.field}`;
    case "opening-size":
      return `opening:${target.openingId}:${target.field}`;
    case "dimension-value":
      return `dimension:${target.dimensionId}`;
  }
};

/** A alteração que o valor digitado pede. */
export const editOf = (target: FieldTarget, valueMm: number): Edit => ({
  ...target,
  valueMm,
});

/** A medida que o campo muda, para dizer o que perdeu a revisão. */
export function refOf(target: FieldTarget): ConfirmRef {
  switch (target.type) {
    case "wall-size":
      return { entity: "wall", id: target.wallId, field: target.field };
    case "opening-size":
      return { entity: "opening", id: target.openingId, field: target.field };
    case "dimension-value":
      return { entity: "dimension", id: target.dimensionId, field: "value" };
  }
}

export interface PendingValue {
  /** Identifica o campo: `keyOf(target)`. */
  readonly key: string;
  readonly target: FieldTarget;
  /** Para a janela de escolha: "Altura" e o elemento a que ela pertence. */
  readonly label: string;
  readonly where: string;
  /** O passo do histórico, em palavras: "altura da parede …" (FR-117). */
  readonly historyLabel: string;
  /** Por que o valor não foi aplicado. Fica ligado ao campo até o valor mudar (FR-056). */
  readonly message?: string;
  /** A posição do campo na tela, de cima para baixo: a barra primeiro e depois o painel. */
  readonly rank: number;
  /** O que foi digitado, como está no campo. */
  readonly text: string;
}

/** Um por campo. */
export type PendingValues = Readonly<Record<string, PendingValue>>;

/** Trocar o valor de um campo substitui o anterior. */
export const setPending = (
  pending: PendingValues,
  value: PendingValue,
): PendingValues => ({ ...pending, [value.key]: value });

export function dropPending(
  pending: PendingValues,
  keys: readonly string[],
): PendingValues {
  if (keys.length === 0) return pending;
  const dropped = new Set(keys);
  return Object.fromEntries(
    Object.entries(pending).filter(([key]) => !dropped.has(key)),
  );
}

export const inScreenOrder = (pending: PendingValues): PendingValue[] =>
  Object.values(pending).sort(
    (a, b) => a.rank - b.rank || (a.key < b.key ? -1 : 1),
  );

/** Voltar ao texto de antes, ou só mudar os espaços, não deixa nada pendente. */
export const isPendingText = (typed: string, current: string): boolean =>
  typed.trim() !== current.trim();

/**
 * Os valores que a ação pedida faria perder: os de campos que deixam de estar na tela. Passar a outro campo que
 * continua nela, e mover a câmera, não perdem nada (FR-059).
 */
export const losing = (
  pending: PendingValues,
  remains: (key: string) => boolean,
): PendingValue[] => inScreenOrder(pending).filter(({ key }) => !remains(key));

export type PendingAction =
  | "select"
  | "clear-selection"
  | "undo"
  | "redo"
  | "export"
  | "import"
  | "restore"
  | "erase";

export type Choice = "apply" | "discard" | "keep-editing";

export interface Resolution {
  /** A ação pedida acontece. */
  readonly proceed: boolean;
  /** Os campos aceitos, na ordem. */
  readonly applied: readonly string[];
  /** O primeiro campo recusado: ele e os seguintes continuam pendentes. */
  readonly refused: string | null;
}

/**
 * Aplica, descarta ou continua editando. Aplicar vai na ordem da tela, cada um como uma alteração, e para no primeiro
 * recusado. Depois de aceitar tudo, desfazer e refazer **não** acontecem: o valor aplicado mudou o que eles
 * desfariam (EC-44).
 */
export async function resolveChoice(
  choice: Choice,
  values: readonly PendingValue[],
  action: PendingAction,
  applyOne: (value: PendingValue) => Promise<boolean>,
): Promise<Resolution> {
  if (choice === "discard")
    return { proceed: true, applied: [], refused: null };
  if (choice === "keep-editing")
    return { proceed: false, applied: [], refused: null };
  const applied: string[] = [];
  for (const value of values) {
    if (!(await applyOne(value)))
      return { proceed: false, applied, refused: value.key };
    applied.push(value.key);
  }
  return {
    proceed: action !== "undo" && action !== "redo",
    applied,
    refused: null,
  };
}
