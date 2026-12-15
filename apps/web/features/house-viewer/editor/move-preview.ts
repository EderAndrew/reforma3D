/**
 * Prévia do deslocamento de uma parede (SPEC-004, FR-106, FR-107, EC-77 a EC-80, R-19, data-model.md § Prévia do
 * deslocamento). É `proposeEdit` sem registrar o resultado, mais as distâncias livres antes e depois (G3). Não há
 * segunda regra geométrica: a recusa é a mesma que aplicar produziria.
 *
 * Fica fora do projeto, da cena, do histórico e da gravação. Sair do campo calcula e nunca aplica. O cálculo é
 * síncrono, e por isso o único resultado que pode chegar tarde é o do temporizador, que é cancelado a cada mudança.
 */
import {
  type EditResult,
  type MoveWallEdit,
  proposeEdit,
  type Rejection,
} from "@repo/editor/edits";
import type { House } from "@repo/editor/house";
import { parseMeters } from "@repo/editor/length-input";
import { type Clearance, clearancesOf } from "@repo/geometry/clearances";
import type { WallSide } from "@repo/geometry/project";

/** Depois desta pausa sem digitar, a prévia é calculada (FR-107). */
export const PREVIEW_DELAY_MS = 500;
/** Um cálculo mais lento que isto liga o modo lento: só a saída do campo ou aplicar calculam (FR-107, EC-79). */
export const SLOW_PREVIEW_MS = 100;

/** O que a pessoa digitou, no campo. */
export interface MoveInput {
  readonly wallId: string;
  readonly side: WallSide;
  /** O texto do campo, em metros. */
  readonly text: string;
}

/** Projeto, parede, lado e valor em milímetros: dois textos com o mesmo valor são a mesma combinação. */
interface Combination {
  readonly house: House;
  readonly edit: MoveWallEdit;
}

export type PreviewState =
  | { readonly kind: "none" }
  | { readonly kind: "waiting" }
  | {
      readonly kind: "ready";
      /** As distâncias livres da parede, na casa atual e na proposta. */
      readonly before: readonly Clearance[];
      readonly after: readonly Clearance[];
    }
  /** Nenhuma distância: a antiga não pode parecer válida (EC-77). */
  | { readonly kind: "refused"; readonly rejection: Rejection };

/** O resultado de uma combinação, para aplicar sem calcular de novo (EC-80). */
export interface PreviewProposal {
  readonly from: House;
  /** O pedido que gerou o resultado, com a distância já em milímetros. */
  readonly edit: MoveWallEdit;
  readonly result: EditResult;
}

interface Computed {
  readonly combination: Combination;
  readonly state: PreviewState;
  readonly proposal: PreviewProposal;
}

export interface MovePreviewOptions {
  /** A casa atual. Ela muda de referência a cada alteração. */
  readonly getHouse: () => House;
  readonly now?: () => number;
  readonly setTimer?: (run: () => void, delayMs: number) => unknown;
  readonly clearTimer?: (handle: unknown) => void;
  /** Para contar cálculos nos testes. */
  readonly propose?: typeof proposeEdit;
}

export interface MovePreview {
  readonly state: () => PreviewState;
  /** Ligado quando o último cálculo passou de 100 ms. Recomeça desligado em `reset`. */
  readonly isSlow: () => boolean;
  readonly subscribe: (listener: () => void) => () => void;
  /** O campo ou o lado mudou. `null` quando não há o que prever. */
  readonly input: (input: MoveInput | null) => void;
  /** Saiu do campo: calcula se estiver à espera. Nunca aplica. */
  readonly leave: () => void;
  /** Aplicar ou Enter: cancela a espera e devolve o resultado da combinação, calculando só se faltar. */
  readonly take: (input: MoveInput) => PreviewProposal | null;
  /** A casa mudou: uma prévia à espera ou à vista, de outra casa, é apagada na hora (EC-78). */
  readonly sync: () => void;
  /** Outro projeto foi aberto. */
  readonly reset: () => void;
}

export function createMovePreview({
  getHouse,
  now = () => performance.now(),
  setTimer = (run, delayMs) => setTimeout(run, delayMs),
  clearTimer = (handle) => {
    clearTimeout(handle as ReturnType<typeof setTimeout>);
  },
  propose = proposeEdit,
}: MovePreviewOptions): MovePreview {
  let state: PreviewState = { kind: "none" };
  let slow = false;
  let timer: { readonly handle: unknown } | null = null;
  let computed: Computed | null = null;
  /** A combinação que a pessoa pediu por último, calculada ou não. */
  let wanted: Combination | null = null;
  const listeners = new Set<() => void>();

  const publish = (next: PreviewState) => {
    state = next;
    for (const listener of listeners) listener();
  };
  const stopTimer = () => {
    if (timer) clearTimer(timer.handle);
    timer = null;
  };
  const combinationOf = (input: MoveInput | null): Combination | null => {
    if (!input) return null;
    const parsed = parseMeters(input.text);
    // Zero não é distância: não há o que prever.
    if (!parsed.ok || parsed.valueMm <= 0) return null;
    return {
      house: getHouse(),
      edit: {
        type: "move-wall",
        wallId: input.wallId,
        side: input.side,
        distanceMm: parsed.valueMm,
      },
    };
  };
  const isSame = (a: Combination | null, b: Combination | null): boolean =>
    a !== null &&
    b !== null &&
    a.house === b.house &&
    a.edit.wallId === b.edit.wallId &&
    a.edit.side === b.edit.side &&
    a.edit.distanceMm === b.edit.distanceMm;

  function compute(combination: Combination): Computed {
    const started = now();
    const result = propose(combination.house, combination.edit);
    const { house, edit } = combination;
    let next: PreviewState;
    if (result.ok && !result.unchanged)
      next = {
        kind: "ready",
        before: clearancesOf(house.project, house.analysis, edit.wallId),
        after: clearancesOf(
          result.house.project,
          result.house.analysis,
          edit.wallId,
        ),
      };
    else if (!result.ok)
      next = { kind: "refused", rejection: result.rejection };
    else next = { kind: "none" };
    // O tempo é o do cálculo de deslocamento do projeto, para decidir se a pausa ainda pode disparar.
    slow = now() - started > SLOW_PREVIEW_MS;
    computed = {
      combination,
      state: next,
      proposal: { from: house, edit, result },
    };
    publish(next);
    return computed;
  }

  return {
    state: () => state,
    isSlow: () => slow,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    input(input) {
      stopTimer();
      const combination = combinationOf(input);
      wanted = combination;
      if (!combination) {
        computed = null;
        if (state.kind !== "none") publish({ kind: "none" });
        return;
      }
      // A mesma combinação já calculada: nada a fazer, e nunca um resultado de outra (EC-78).
      if (isSame(computed?.combination ?? null, combination)) {
        if (state !== computed?.state && computed) publish(computed.state);
        return;
      }
      computed = null;
      if (state.kind !== "waiting") publish({ kind: "waiting" });
      if (slow) return;
      const handle = { handle: null as unknown };
      handle.handle = setTimer(() => {
        if (timer !== handle) return;
        timer = null;
        if (wanted) compute(wanted);
      }, PREVIEW_DELAY_MS);
      timer = handle;
    },
    leave() {
      stopTimer();
      if (state.kind === "waiting" && wanted && !computed) compute(wanted);
    },
    take(input) {
      stopTimer();
      const combination = combinationOf(input);
      if (!combination) return null;
      wanted = combination;
      if (computed && isSame(computed.combination, combination))
        return computed.proposal;
      return compute(combination).proposal;
    },
    sync() {
      const house = getHouse();
      const stale =
        (computed !== null && computed.combination.house !== house) ||
        (wanted !== null && wanted.house !== house);
      if (!stale) return;
      stopTimer();
      computed = null;
      wanted = null;
      if (state.kind !== "none") publish({ kind: "none" });
    },
    reset() {
      stopTimer();
      slow = false;
      computed = null;
      wanted = null;
      if (state.kind !== "none") publish({ kind: "none" });
    },
  };
}
