"use client";

import { useThree } from "@react-three/fiber";
import type { FurnitureObject } from "@repo/furniture/object";
import {
  toProject,
  toScene,
  type SceneOrigin,
} from "@repo/renderer/coordinates";
import { placementOf } from "@repo/renderer/furniture-mesh";
import { useEffect, useRef } from "react";
import { Mesh, Plane, Raycaster, Vector2, Vector3, type Object3D } from "three";

import {
  beginDrag,
  cancelDrag,
  IDLE,
  isInside,
  moveDrag,
  releaseDrag,
  type DragState,
  type Point,
} from "./object-drag";

/** A tabela de trechos que `FurnitureItem` põe em cada malha, para saber de qual objeto é o que o raio acertou. */
const partsOf = (object: Object3D): readonly unknown[] =>
  (object.userData as { parts?: readonly unknown[] }).parts ?? [];

const objectIdOf = (object: Object3D): string | null =>
  (object.parent?.userData as { objectId?: string } | undefined)?.objectId ??
  null;

/**
 * O arraste do objeto selecionado, nas vistas superior e 3D (SPEC-005, US-004, R-10, FR-081 a FR-084, EC-21 a EC-28).
 * Um ouvinte de `pointerdown` em captura, no contêiner da cena, testa se o ponteiro principal acertou o objeto já
 * selecionado. Se sim, para o evento antes de a câmera o receber, captura o ponteiro e começa o gesto. Se não, nada muda:
 * a câmera e a seleção funcionam como sempre. A posição é temporária, no `<group>`, e cada movimento só pede um desenho:
 * nada vai para a store, o histórico ou a gravação até soltar, quando sai uma só alteração (FR-082).
 *
 * Esc, `pointercancel`, perda da captura, perda de foco da janela, saída do ponteiro da cena, um segundo ponteiro e a perda
 * do contexto gráfico cancelam e devolvem o objeto ao lugar gravado. A sombra do objeto fica desligada só durante o gesto.
 */
export function ObjectDragLayer({
  objects,
  selectedId,
  origin,
  onDrop,
  onDragChange,
}: {
  objects: readonly FurnitureObject[];
  /** O objeto selecionado. `null` quando não há objeto selecionado: nada é arrastado. */
  selectedId: string | null;
  origin: SceneOrigin;
  /** Solta: uma só alteração. `true` quando a posição mudou. Com identidade estável. */
  onDrop: (objectId: string, to: Point) => Promise<boolean>;
  /** O gesto começou ou terminou: o Delete e a câmera dependem disso. Com identidade estável. */
  onDragChange: (isDragging: boolean) => void;
}) {
  const gl = useThree((state) => state.gl);
  const get = useThree((state) => state.get);
  const invalidate = useThree((state) => state.invalidate);
  const latest = useRef({ objects, selectedId, origin });
  useEffect(() => {
    latest.current = { objects, selectedId, origin };
  }, [objects, selectedId, origin]);

  useEffect(() => {
    const canvas = gl.domElement;
    const container = canvas.parentElement ?? canvas;
    const raycaster = new Raycaster();
    const ndc = new Vector2();
    const hitPoint = new Vector3();
    let state: DragState = IDLE;
    /** O primeiro ponteiro, para devolvê-lo à câmera se um segundo chegar (EC-24). */
    let first: PointerEventInit | null = null;
    let isDragging = false;
    /** O primeiro ponteiro, devolvido à câmera: este ouvinte não o toma de novo. */
    let isReplaying = false;

    const aim = (clientX: number, clientY: number) => {
      const box = canvas.getBoundingClientRect();
      ndc.set(
        ((clientX - box.left) / box.width) * 2 - 1,
        -((clientY - box.top) / box.height) * 2 + 1,
      );
      raycaster.setFromCamera(ndc, get().camera);
    };

    /** O grupo do objeto, e a malha dele. */
    const groupOf = (objectId: string): Object3D | null => {
      let found: Object3D | null = null;
      get().scene.traverse((object) => {
        if ((object.userData as { objectId?: string }).objectId === objectId)
          found = object;
      });
      return found;
    };

    const setShadow = (objectId: string, casts: boolean) => {
      const mesh = groupOf(objectId)?.children.find(
        (child): child is Mesh => child instanceof Mesh,
      );
      if (mesh) mesh.castShadow = casts;
      // O mapa de sombras só é refeito quando se pede: sem isto, a sombra do lugar antigo ficaria até soltar.
      gl.shadowMap.needsUpdate = true;
    };

    const place = (objectId: string, at: Point, elevationMm: number) => {
      const [x, y, z] = toScene(
        { x: at.xMm, y: at.yMm, z: elevationMm },
        latest.current.origin,
      );
      groupOf(objectId)?.position.set(x, y, z);
      invalidate();
    };

    const restore = (objectId: string) => {
      const object = latest.current.objects.find(({ id }) => id === objectId);
      const group = groupOf(objectId);
      if (!object || !group) return;
      const { position } = placementOf(object, latest.current.origin);
      group.position.set(...position);
    };

    const setDragging = (next: boolean) => {
      if (next === isDragging) return;
      isDragging = next;
      onDragChange(next);
    };

    const finish = (objectId: string, wasDragging: boolean) => {
      if (wasDragging) setShadow(objectId, true);
      canvas.style.cursor = "";
      setDragging(false);
      invalidate();
    };

    const release = (pointerId: number) => {
      if (canvas.hasPointerCapture(pointerId))
        canvas.releasePointerCapture(pointerId);
    };

    /** Cancela: o objeto volta ao lugar gravado, e nada entra no histórico nem na gravação. */
    const cancel = () => {
      if (state.phase === "idle") return;
      const { objectId, pointerId, phase } = state;
      const back = cancelDrag(state);
      state = IDLE;
      first = null;
      release(pointerId);
      if (back) restore(objectId);
      finish(objectId, phase === "dragging");
    };

    const onDown = (event: PointerEvent) => {
      if (state.phase !== "idle") {
        // Um segundo ponteiro é gesto de câmera: cancela o arraste e devolve o primeiro à câmera (EC-24).
        const replay = first;
        cancel();
        if (replay) {
          isReplaying = true;
          try {
            canvas.dispatchEvent(new PointerEvent("pointerdown", replay));
          } finally {
            isReplaying = false;
          }
        }
        return;
      }
      if (isReplaying) return;
      if (!event.isPrimary || event.button !== 0) return;
      const {
        objects: shown,
        selectedId: selected,
        origin: at,
      } = latest.current;
      const object = shown.find(({ id }) => id === selected);
      if (!object) return;
      aim(event.clientX, event.clientY);
      const meshes: Object3D[] = [];
      // `traverseVisible` não desce em quem está oculto, e por isso confere também os pais.
      get().scene.traverseVisible((child) => {
        if (partsOf(child).length > 0) meshes.push(child);
      });
      const [nearest] = raycaster.intersectObjects(meshes, false);
      // Só vale se o mais perto do ponteiro é o objeto selecionado: outro na frente é seleção, e não arraste.
      if (!nearest || objectIdOf(nearest.object) !== object.id) return;
      const grab = toProject(
        [nearest.point.x, nearest.point.y, nearest.point.z],
        at,
      );
      state = beginDrag({
        objectId: object.id,
        pointerId: event.pointerId,
        pointerType: event.pointerType,
        planeY: nearest.point.y,
        grab: { xMm: grab.x, yMm: grab.y },
        start: object.position,
        client: { x: event.clientX, y: event.clientY },
      });
      first = {
        pointerId: event.pointerId,
        pointerType: event.pointerType,
        isPrimary: true,
        button: event.button,
        buttons: event.buttons,
        clientX: event.clientX,
        clientY: event.clientY,
        bubbles: true,
        cancelable: true,
      };
      // A câmera não recebe este gesto, e o clique da cena também não: o objeto já é o selecionado.
      event.stopPropagation();
      event.preventDefault();
      canvas.setPointerCapture(event.pointerId);
    };

    const onMove = (event: PointerEvent) => {
      if (state.phase === "idle" || event.pointerId !== state.pointerId) {
        return;
      }
      const client = { x: event.clientX, y: event.clientY };
      if (!isInside(client, canvas.getBoundingClientRect())) {
        // O ponteiro saiu da cena (FR-082).
        cancel();
        return;
      }
      aim(event.clientX, event.clientY);
      const plane = new Plane(new Vector3(0, 1, 0), -state.planeY);
      const point = raycaster.ray.intersectPlane(plane, hitPoint);
      const hit = point
        ? toProject([point.x, point.y, point.z], latest.current.origin)
        : null;
      const before = state.phase;
      const next = moveDrag(
        state,
        client,
        hit ? { xMm: hit.x, yMm: hit.y } : null,
      );
      state = next;
      if (next.phase !== "dragging") return;
      if (before !== "dragging") {
        setDragging(true);
        canvas.style.cursor = "grabbing";
        setShadow(next.objectId, false);
      }
      const object = latest.current.objects.find(
        ({ id }) => id === next.objectId,
      );
      place(next.objectId, next.current, object?.elevationMm ?? 0);
    };

    const onUp = (event: PointerEvent) => {
      if (state.phase === "idle" || event.pointerId !== state.pointerId) return;
      const { objectId, pointerId, phase } = state;
      const result = releaseDrag(state);
      state = IDLE;
      first = null;
      release(pointerId);
      if (result.outcome === "drop") {
        // O objeto fica onde foi solto até a alteração valer, e só então a posição vem da casa.
        void onDrop(objectId, result.to)
          .then((changed) => {
            if (!changed) restore(objectId);
          })
          .catch(() => {
            restore(objectId);
          })
          .finally(() => {
            finish(objectId, true);
          });
        return;
      }
      if (result.outcome === "same") restore(objectId);
      finish(objectId, phase === "dragging");
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || state.phase === "idle") return;
      // Esc cancela o arraste antes de fechar o catálogo ou limpar a seleção.
      event.preventDefault();
      event.stopPropagation();
      cancel();
    };

    container.addEventListener("pointerdown", onDown, true);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", cancel);
    canvas.addEventListener("lostpointercapture", cancel);
    canvas.addEventListener("webglcontextlost", cancel);
    window.addEventListener("blur", cancel);
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      container.removeEventListener("pointerdown", onDown, true);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", cancel);
      canvas.removeEventListener("lostpointercapture", cancel);
      canvas.removeEventListener("webglcontextlost", cancel);
      window.removeEventListener("blur", cancel);
      document.removeEventListener("keydown", onKeyDown, true);
      cancel();
      canvas.style.cursor = "";
    };
  }, [gl, get, invalidate, onDrop, onDragChange]);

  return null;
}
