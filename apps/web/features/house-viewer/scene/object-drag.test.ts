import { MAX_COORDINATE_MM } from "@repo/geometry/limits";
import { describe, expect, it } from "vitest";

import {
  beginDrag,
  cancelDrag,
  clampToEnvelope,
  DRAG_MOVE_PX,
  DRAG_MOVE_TOUCH_PX,
  IDLE,
  isInside,
  moveDrag,
  releaseDrag,
} from "./object-drag";

const START = { xMm: 1000, yMm: 2000 };
const GRAB = { xMm: 1100, yMm: 2100 };
const begin = (pointerType = "mouse") =>
  beginDrag({
    objectId: "o1",
    pointerId: 7,
    pointerType,
    planeY: 0.4,
    grab: GRAB,
    start: START,
    client: { x: 100, y: 100 },
  });

/** O estado `idle → pending → dragging → idle` do arraste (SPEC-005, R-10, FR-081, FR-082, EC-21, EC-23). */
describe("o arraste", () => {
  it("começa pendente, com o limiar do mouse ou do toque", () => {
    expect(begin()).toMatchObject({ phase: "pending", limitPx: DRAG_MOVE_PX });
    expect(begin("touch")).toMatchObject({ limitPx: DRAG_MOVE_TOUCH_PX });
  });

  it("abaixo do limiar continua pendente, e soltar é clique", () => {
    const moved = moveDrag(begin(), { x: 103, y: 102 }, GRAB);
    expect(moved.phase).toBe("pending");
    expect(releaseDrag(moved)).toEqual({ outcome: "click" });
  });

  it("acima do limiar arrasta o deslocamento do ponto, sem saltar para o ponteiro", () => {
    const moved = moveDrag(
      begin(),
      { x: 120, y: 100 },
      {
        xMm: GRAB.xMm + 300,
        yMm: GRAB.yMm - 200,
      },
    );
    expect(moved).toMatchObject({
      phase: "dragging",
      current: { xMm: 1300, yMm: 1800 },
    });
    expect(releaseDrag(moved)).toEqual({
      outcome: "drop",
      to: { xMm: 1300, yMm: 1800 },
    });
  });

  it("não volta a clique: depois de arrastar, voltar ao ponto é arraste", () => {
    const far = moveDrag(begin(), { x: 150, y: 100 }, { xMm: 1500, yMm: 2100 });
    const back = moveDrag(far, { x: 100, y: 100 }, GRAB);
    expect(back.phase).toBe("dragging");
    // Voltou ao mesmo lugar: soltar não faz nada (EC-23).
    expect(releaseDrag(back)).toEqual({ outcome: "same" });
  });

  it("para no envelope em vez de recusar (EC-21)", () => {
    const moved = moveDrag(
      begin(),
      { x: 200, y: 100 },
      {
        xMm: 1e9,
        yMm: -1e9,
      },
    );
    expect(moved).toMatchObject({
      current: { xMm: MAX_COORDINATE_MM, yMm: -MAX_COORDINATE_MM },
    });
    expect(clampToEnvelope({ xMm: 5, yMm: -5 })).toEqual({ xMm: 5, yMm: -5 });
  });

  it("sem ponto no plano o objeto fica onde estava", () => {
    const first = moveDrag(begin(), { x: 150, y: 100 }, null);
    expect(first).toMatchObject({ phase: "dragging", current: START });
    const moved = moveDrag(first, { x: 160, y: 100 }, { xMm: 1400, yMm: 2100 });
    const lost = moveDrag(moved, { x: 170, y: 100 }, null);
    expect(lost).toMatchObject({ current: { xMm: 1300, yMm: 2000 } });
  });

  it("cancelar devolve a posição gravada, e sem gesto não devolve nada", () => {
    const dragging = moveDrag(
      begin(),
      { x: 150, y: 100 },
      {
        xMm: 5000,
        yMm: 5000,
      },
    );
    expect(cancelDrag(dragging)).toEqual(START);
    expect(cancelDrag(begin())).toEqual(START);
    expect(cancelDrag(IDLE)).toBeNull();
  });

  it("sem gesto, mover e soltar não fazem nada", () => {
    expect(moveDrag(IDLE, { x: 1, y: 1 }, GRAB)).toBe(IDLE);
    expect(releaseDrag(IDLE)).toEqual({ outcome: "none" });
  });

  it("o ponteiro fora da cena é detectado", () => {
    const box = { left: 10, top: 10, width: 100, height: 50 };
    expect(isInside({ x: 50, y: 30 }, box)).toBe(true);
    expect(isInside({ x: 5, y: 30 }, box)).toBe(false);
    expect(isInside({ x: 50, y: 61 }, box)).toBe(false);
  });
});
