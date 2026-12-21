/**
 * O arraste de um objeto, como estado puro (SPEC-005, R-10, FR-081, FR-082, FR-084, data-model.md `ObjectDrag`). Vive numa
 * referência da cena e não na store: nada aqui é gravado nem entra no histórico até soltar. Estados: `idle → pending`
 * (botão apertado no objeto selecionado) `→ dragging` (passou do limiar de clique) `→ idle` (soltar ou cancelar). Em
 * `pending`, soltar sem passar do limiar é clique. As posições são do projeto, em milímetros.
 */
import { MAX_COORDINATE_MM } from "@repo/geometry/limits";

export interface Point {
  readonly xMm: number;
  readonly yMm: number;
}

export interface ClientPoint {
  readonly x: number;
  readonly y: number;
}

/** O mesmo limiar do clique da cena: abaixo dele o gesto é clique, e acima é arraste (R-10). */
export const DRAG_MOVE_PX = 5;
export const DRAG_MOVE_TOUCH_PX = 10;

interface Gesture {
  readonly objectId: string;
  readonly pointerId: number;
  /** A altura do plano horizontal do arraste, a do ponto atingido, em metros da cena. */
  readonly planeY: number;
  /** O ponto atingido no plano, quando o botão foi apertado. */
  readonly grab: Point;
  /** A posição gravada, para cancelar. */
  readonly start: Point;
  readonly client: ClientPoint;
  readonly limitPx: number;
}

export type DragState =
  | { readonly phase: "idle" }
  | ({ readonly phase: "pending" } & Gesture)
  | ({ readonly phase: "dragging"; readonly current: Point } & Gesture);

export const IDLE: DragState = { phase: "idle" };

/** A posição nunca passa do envelope técnico (EC-21): o objeto para ali, sem recusa. */
export function clampToEnvelope({ xMm, yMm }: Point): Point {
  const clamp = (value: number) =>
    Math.min(MAX_COORDINATE_MM, Math.max(-MAX_COORDINATE_MM, value));
  return { xMm: clamp(xMm), yMm: clamp(yMm) };
}

export function beginDrag(input: {
  objectId: string;
  pointerId: number;
  pointerType: string;
  planeY: number;
  grab: Point;
  start: Point;
  client: ClientPoint;
}): DragState {
  const { pointerType, ...gesture } = input;
  return {
    phase: "pending",
    ...gesture,
    limitPx: pointerType === "touch" ? DRAG_MOVE_TOUCH_PX : DRAG_MOVE_PX,
  };
}

/**
 * O ponteiro andou. `hit` é o ponto do plano sob ele. O objeto anda o deslocamento do ponto, sem saltar para o
 * ponteiro. Só passa a arrastar depois do limiar, e nunca volta a clique (R-10).
 */
export function moveDrag(
  state: DragState,
  client: ClientPoint,
  hit: Point | null,
): DragState {
  if (state.phase === "idle") return state;
  const isDragging =
    state.phase === "dragging" ||
    Math.hypot(client.x - state.client.x, client.y - state.client.y) >
      state.limitPx;
  if (!isDragging) return state;
  // Sem ponto no plano (raio paralelo a ele), o objeto fica onde estava.
  const current =
    hit === null
      ? state.phase === "dragging"
        ? state.current
        : state.start
      : clampToEnvelope({
          // Em milímetros inteiros: o mesmo ponto da tela dá sempre o mesmo valor.
          xMm: Math.round(state.start.xMm + (hit.xMm - state.grab.xMm)),
          yMm: Math.round(state.start.yMm + (hit.yMm - state.grab.yMm)),
        });
  return { ...state, phase: "dragging", current };
}

export type Release =
  /** Soltou sem passar do limiar: é um clique, e a seleção já é a do objeto. */
  | { readonly outcome: "click" }
  /** Soltou no mesmo lugar: nada acontece e nada entra no histórico (EC-23). */
  | { readonly outcome: "same" }
  | { readonly outcome: "drop"; readonly to: Point }
  | { readonly outcome: "none" };

/** Soltar: o resultado, e o estado é sempre `idle`. */
export function releaseDrag(state: DragState): Release {
  if (state.phase === "idle") return { outcome: "none" };
  if (state.phase === "pending") return { outcome: "click" };
  const { current, start } = state;
  // Menos de 1 mm é o mesmo lugar: a posição gravada pode ter frações, e o arraste anda em milímetros inteiros.
  return Math.hypot(current.xMm - start.xMm, current.yMm - start.yMm) < 1
    ? { outcome: "same" }
    : { outcome: "drop", to: current };
}

/** Cancelar: a posição a restaurar é a gravada no início, ou `null` se não havia gesto. */
export function cancelDrag(state: DragState): Point | null {
  return state.phase === "idle" ? null : state.start;
}

/** O ponteiro está dentro da cena? Sair dela cancela o arraste (FR-082). */
export function isInside(
  client: ClientPoint,
  box: {
    readonly left: number;
    readonly top: number;
    readonly width: number;
    readonly height: number;
  },
): boolean {
  return (
    client.x >= box.left &&
    client.x <= box.left + box.width &&
    client.y >= box.top &&
    client.y <= box.top + box.height
  );
}
