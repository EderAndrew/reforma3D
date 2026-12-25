"use client";

import { Line } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import type { FurnitureObject } from "@repo/furniture/object";
import type { HouseScene } from "@repo/renderer/house-scene";
import { useMemo, useState, type RefObject } from "react";

import {
  useHighlighted,
  type Highlighted,
} from "../editor/spatial/highlighted";

import { findingHighlightOf, hostWallsOf } from "./finding-highlight-geometry";

/**
 * O traço **tracejado** duplo do resultado aberto (SPEC-006, FR-150 a FR-153, NFR-016): duas linhas, qualquer que seja a
 * quantidade de elementos. Mais largo que o contorno da seleção e desenhado antes dele, para um elemento que é os dois
 * mostrar os dois. Sem animação, e a cor escolhida pela pessoa não muda.
 */
const OUTER = "#262626";
const INNER = "#ffffff";
const WIDTHS = { outer: 7, inner: 4 };
const DASH_M = 0.45;
const GAP_M = 0.3;
/** Antes do preenchimento (19) e do contorno (20) da seleção. */
const BELOW = 16;

export function FindingHighlight({
  scene,
  objects,
  hiddenRef,
}: {
  scene: HouseScene;
  objects: readonly FurnitureObject[];
  hiddenRef: RefObject<ReadonlySet<string> | null>;
}) {
  const highlighted = useHighlighted();
  return highlighted ? (
    <Dashes
      scene={scene}
      objects={objects}
      hiddenRef={hiddenRef}
      {...highlighted}
    />
  ) : null;
}

function Dashes({
  scene,
  objects,
  hiddenRef,
  elements,
  movingId,
}: Highlighted & {
  scene: HouseScene;
  objects: readonly FurnitureObject[];
  hiddenRef: RefObject<ReadonlySet<string> | null>;
}) {
  const hosts = useMemo(() => hostWallsOf(scene, elements), [scene, elements]);
  /** As paredes ocultas entre as que importam. Em texto, para só redesenhar quando muda. */
  const [hiddenKey, setHiddenKey] = useState("[]");
  useFrame(() => {
    const next = JSON.stringify(
      [...hosts].filter((id) => hiddenRef.current?.has(id) ?? false),
    );
    if (next !== hiddenKey) setHiddenKey(next);
  });
  const points = useMemo(() => {
    const found = findingHighlightOf({
      scene,
      objects,
      elements,
      hidden: new Set(JSON.parse(hiddenKey) as string[]),
      movingId,
    });
    return Array.from(
      { length: found.length / 3 },
      (_, index): [number, number, number] => [
        found[index * 3] ?? 0,
        found[index * 3 + 1] ?? 0,
        found[index * 3 + 2] ?? 0,
      ],
    );
  }, [scene, objects, elements, hiddenKey, movingId]);

  if (points.length === 0) return null;
  const line = (color: string, width: number, order: number) => (
    <Line
      points={points}
      segments
      dashed
      dashSize={DASH_M}
      gapSize={GAP_M}
      color={color}
      lineWidth={width}
      depthTest={false}
      renderOrder={order}
    />
  );
  return (
    <>
      {line(OUTER, WIDTHS.outer, BELOW)}
      {line(INNER, WIDTHS.inner, BELOW + 1)}
    </>
  );
}
