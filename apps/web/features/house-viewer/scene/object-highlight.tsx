"use client";

import { Line } from "@react-three/drei";
import type { FurnitureObject } from "@repo/furniture/object";
import type { SceneOrigin } from "@repo/renderer/coordinates";
import { useMemo } from "react";

import { objectHighlightOf } from "./object-highlight-geometry";

/**
 * O destaque de um objeto: as 12 arestas do volume e a seta da frente no chão, no mesmo contorno duplo do destaque da
 * casa (SPEC-004, R-08; SPEC-005, FR-064, FR-181). Sem preenchimento: o objeto continua visível por dentro. São duas
 * linhas por contorno, só enquanto há objeto selecionado.
 */
const OUTER = "#262626";
const INNER = "#ffffff";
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

export function ObjectHighlight({
  object,
  origin,
  style,
}: {
  object: FurnitureObject;
  origin: SceneOrigin;
  style: Style;
}) {
  const { edges, arrow } = useMemo(() => {
    const found = objectHighlightOf(object, origin);
    return { edges: pointsOf(found.edges), arrow: pointsOf(found.arrow) };
  }, [object, origin]);
  const { outer, inner } = WIDTHS[style];
  const outline = (points: Point[]) => (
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
      {outline(edges)}
      {style === "selected" && outline(arrow)}
    </>
  );
}
