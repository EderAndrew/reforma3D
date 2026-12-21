"use client";

import { useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { Raycaster, Vector2, type Object3D } from "three";

import type { Selection } from "../editor/editor-store";
import { sameSelection } from "../editor/selection";

import { elementAt, type HitPart } from "./element-at";

/** Até onde o ponteiro anda entre apertar e soltar para ainda ser um clique. Mais que isso é câmera (R-07). */
const CLICK_MOVE_PX = 5;
const CLICK_MOVE_TOUCH_PX = 10;

/** A tabela de trechos que `HouseModel` põe em cada malha. */
const partsOf = (object: Object3D): readonly HitPart[] =>
  (object.userData as { parts?: readonly HitPart[] }).parts ?? [];

/**
 * O único ouvinte do ponteiro na cena (SPEC-004, R-07, FR-020, FR-023 a FR-026, FR-122). Lança um raio só contra os
 * objetos visíveis, pais incluídos, porque o Three.js não olha `visible`. Um clique é um só ponteiro, o botão
 * principal e pouco movimento. A passagem do ponteiro lança no máximo um raio por quadro e só pede novo desenho quando o
 * elemento muda. Nada disto passa pela store: só o clique a escolhe.
 */
export function ElementPicker({
  onSelect,
  onHover,
  grabbable,
}: {
  /** Um clique em nada cancela a seleção, com `null`. */
  onSelect: (selection: Selection | null) => void;
  /** O elemento sob o ponteiro, só quando ele muda. Fica fora da store. */
  onHover: (selection: Selection | null) => void;
  /** O elemento que se arrasta: sob o ponteiro, o cursor é a mão aberta (SPEC-005, contracts/ui-furniture.md § Arraste). */
  grabbable?: Selection | null;
}) {
  const grabbableRef = useRef(grabbable ?? null);
  useEffect(() => {
    grabbableRef.current = grabbable ?? null;
  }, [grabbable]);
  const gl = useThree((state) => state.gl);
  const get = useThree((state) => state.get);
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    const canvas = gl.domElement;
    const raycaster = new Raycaster();
    const ndc = new Vector2();

    /** O elemento mais perto da câmera sob o ponto, entre os objetos visíveis. */
    const pick = (clientX: number, clientY: number): Selection | null => {
      const { scene, camera } = get();
      const box = canvas.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) return null;
      ndc.set(
        ((clientX - box.left) / box.width) * 2 - 1,
        -((clientY - box.top) / box.height) * 2 + 1,
      );
      raycaster.setFromCamera(ndc, camera);
      const meshes: Object3D[] = [];
      // `traverseVisible` não desce em quem está oculto, e por isso confere também os pais.
      scene.traverseVisible((object) => {
        if (partsOf(object).length > 0) meshes.push(object);
      });
      const [nearest] = raycaster.intersectObjects(meshes, false);
      const { faceIndex } = nearest ?? {};
      if (!nearest || faceIndex == null) return null;
      const vertex = faceIndex * 3;
      const part = partsOf(nearest.object).find(
        ({ start, count }) => vertex >= start && vertex < start + count,
      );
      return part ? elementAt(part) : null;
    };

    // Passagem do ponteiro: só mouse e caneta, sem botão apertado, no máximo uma vez por quadro.
    let frame = 0;
    let last: { x: number; y: number } | null = null;
    let hovered: Selection | null = null;
    const setHover = (next: Selection | null) => {
      if (sameSelection(hovered, next)) return;
      hovered = next;
      onHover(next);
      canvas.style.cursor = !next
        ? ""
        : sameSelection(next, grabbableRef.current)
          ? "grab"
          : "pointer";
      invalidate();
    };
    let down: {
      id: number;
      x: number;
      y: number;
      limit: number;
      isClick: boolean;
    } | null = null;
    const onDown = (event: PointerEvent) => {
      // Um gesto de câmera não leva junto o contorno do que estava sob o ponteiro.
      last = null;
      setHover(null);
      // Um segundo ponteiro é gesto de câmera, como o beliscar.
      if (down !== null) {
        down.isClick = false;
        return;
      }
      if (!event.isPrimary || event.button !== 0) return;
      down = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        limit:
          event.pointerType === "touch" ? CLICK_MOVE_TOUCH_PX : CLICK_MOVE_PX,
        isClick: true,
      };
    };
    const onMoveWhileDown = (event: PointerEvent) => {
      if (down?.id !== event.pointerId) return;
      if (
        Math.hypot(event.clientX - down.x, event.clientY - down.y) > down.limit
      )
        down.isClick = false;
    };
    const onUp = (event: PointerEvent) => {
      if (down?.id !== event.pointerId) return;
      const click =
        down.isClick &&
        Math.hypot(event.clientX - down.x, event.clientY - down.y) <=
          down.limit;
      down = null;
      if (click) onSelect(pick(event.clientX, event.clientY));
    };
    const onCancel = (event: PointerEvent) => {
      if (down?.id === event.pointerId) down = null;
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch" || event.buttons !== 0) return;
      last = { x: event.clientX, y: event.clientY };
      if (frame !== 0) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (last) setHover(pick(last.x, last.y));
      });
    };
    const onLeave = () => {
      last = null;
      setHover(null);
    };

    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMoveWhileDown);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onCancel);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);
    return () => {
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMoveWhileDown);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onCancel);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      cancelAnimationFrame(frame);
      canvas.style.cursor = "";
    };
  }, [gl, get, invalidate, onSelect, onHover]);

  return null;
}
