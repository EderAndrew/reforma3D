"use client";

import { Line } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import type { FurnitureObject } from "@repo/furniture/object";
import type { HouseScene } from "@repo/renderer/house-scene";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { BufferAttribute, BufferGeometry, type Group } from "three";

import type { EditGuideTarget, Selection } from "../editor/editor-store";

import { sameSelection } from "../editor/selection";

import { ElementPicker } from "./element-picker";
import { EditGuideLayer } from "./edit-guide";
import { highlightOf } from "./highlight-geometry";
import { ObjectHighlight } from "./object-highlight";

/**
 * Contorno duplo: escuro por fora e claro por dentro. As duas cores têm 15,1:1 entre si, e por isso uma delas aparece
 * sobre qualquer tinta (SPEC-004, R-08).
 */
const OUTER = "#262626";
const INNER = "#ffffff";
const FILL_OPACITY = 0.22;
const ABOVE = 20;

type Style = "selected" | "hover";

const WIDTHS: Readonly<Record<Style, { outer: number; inner: number }>> = {
  selected: { outer: 4.5, inner: 2 },
  hover: { outer: 2.5, inner: 1 },
};

type Point = readonly [number, number, number];

const pointsOf = (segments: Float32Array): Point[] =>
  Array.from({ length: segments.length / 3 }, (_, index): Point => [
    segments[index * 3] ?? 0,
    segments[index * 3 + 1] ?? 0,
    segments[index * 3 + 2] ?? 0,
  ]);

/**
 * O destaque de um elemento: um objeto à parte, com os triângulos que a cena já tem (FR-030 a FR-032, R-08). Quando a
 * parede do elemento está oculta, o contorno vai para a marca dela no piso. Cada preenchimento tem a sua geometria, e a
 * anterior é liberada na troca: só trocar o atributo deixaria o buffer antigo preso na GPU (FR-084, EC-53).
 */
export function ElementHighlight({
  scene,
  selection,
  style,
  hiddenRef,
  onHiddenChange,
}: {
  scene: HouseScene;
  selection: Selection;
  style: Style;
  /** As paredes ocultas até o último quadro. */
  hiddenRef: RefObject<ReadonlySet<string> | null>;
  /** Avisa só quando a parede do elemento passa a estar oculta ou deixa de estar. */
  onHiddenChange?: (isHidden: boolean) => void;
}) {
  const found = useMemo(
    () => highlightOf(scene, selection),
    [scene, selection],
  );
  const parts = useMemo(
    () =>
      found && {
        fill: new BufferGeometry().setAttribute(
          "position",
          new BufferAttribute(found.fill, 3),
        ),
        edges: pointsOf(found.edges),
        footprint: found.footprint ? pointsOf(found.footprint) : [],
      },
    [found],
  );
  useEffect(() => () => parts?.fill.dispose(), [parts]);
  const wall = useRef<Group>(null);
  const floor = useRef<Group>(null);
  const hidden = useRef(false);
  const wallId = found?.wallId ?? null;

  // O elemento é outro: a marca de antes não vale.
  useEffect(() => {
    hidden.current = false;
    onHiddenChange?.(false);
    return () => {
      onHiddenChange?.(false);
    };
  }, [wallId, onHiddenChange]);

  useFrame(() => {
    const isHidden =
      wallId !== null && (hiddenRef.current?.has(wallId) ?? false);
    if (wall.current) wall.current.visible = !isHidden;
    if (floor.current) floor.current.visible = isHidden;
    if (isHidden !== hidden.current) {
      hidden.current = isHidden;
      onHiddenChange?.(isHidden);
    }
  });

  if (!parts) return null;
  const { outer, inner } = WIDTHS[style];
  const outline = (points: Point[]) =>
    points.length === 0 ? null : (
      <>
        <Line
          points={points}
          segments
          color={OUTER}
          lineWidth={outer}
          depthTest={false}
          renderOrder={ABOVE}
        />
        <Line
          points={points}
          segments
          color={INNER}
          lineWidth={inner}
          depthTest={false}
          renderOrder={ABOVE + 1}
        />
      </>
    );

  return (
    <>
      <group ref={wall}>
        {style === "selected" && (
          <mesh geometry={parts.fill} renderOrder={ABOVE - 1}>
            <meshBasicMaterial
              color={INNER}
              transparent
              opacity={FILL_OPACITY}
              depthWrite={false}
              polygonOffset
              polygonOffsetFactor={-1}
            />
          </mesh>
        )}
        {outline(parts.edges)}
      </group>
      <group ref={floor} visible={false}>
        {outline(parts.footprint)}
      </group>
    </>
  );
}

/**
 * Tudo o que a cena faz com o ponteiro: ouve o clique e a passagem, e desenha o destaque da seleção e o do que está sob
 * o ponteiro. O que está sob o ponteiro fica neste componente, fora da store e do resto da tela (FR-122).
 */
export function ElementPointerLayer({
  scene,
  objects,
  selection,
  hiddenRef,
  onSelect,
  onHiddenChange,
  guide,
  canDrag,
}: {
  scene: HouseScene;
  /** Para achar o objeto selecionado ou sob o ponteiro, que tem o destaque dele. */
  objects: readonly FurnitureObject[];
  selection: Selection | null;
  hiddenRef: RefObject<ReadonlySet<string> | null>;
  /** Com identidade estável: trocá-la no meio de um gesto o perderia. */
  onSelect: (selection: Selection | null) => void;
  onHiddenChange: (isHidden: boolean) => void;
  guide: EditGuideTarget | null;
  /** O objeto selecionado pode ser arrastado (vistas superior e 3D): o cursor sobre ele é a mão aberta. */
  canDrag: boolean;
}) {
  const [hovered, setHovered] = useState<Selection | null>(null);
  const showsHover = hovered !== null && !sameSelection(hovered, selection);
  const highlight = (shown: Selection, style: "selected" | "hover") => {
    if (shown.kind !== "object")
      return style === "selected" ? (
        <ElementHighlight
          scene={scene}
          selection={shown}
          style={style}
          hiddenRef={hiddenRef}
          onHiddenChange={onHiddenChange}
        />
      ) : (
        <ElementHighlight
          scene={scene}
          selection={shown}
          style={style}
          hiddenRef={hiddenRef}
        />
      );
    const object = objects.find(({ id }) => id === shown.objectId);
    return object ? (
      <ObjectHighlight object={object} origin={scene.origin} style={style} />
    ) : null;
  };
  return (
    <>
      <ElementPicker
        onSelect={onSelect}
        onHover={setHovered}
        grabbable={canDrag ? selection : null}
      />
      {selection && highlight(selection, "selected")}
      <EditGuideLayer scene={scene} guide={guide} />
      {showsHover && highlight(hovered, "hover")}
    </>
  );
}
