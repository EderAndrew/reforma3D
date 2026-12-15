"use client";

import { Line } from "@react-three/drei";
import type { HouseScene } from "@repo/renderer/house-scene";
import { useMemo } from "react";

import type { EditGuideTarget } from "../editor/editor-store";

import { editGuideOf, wallMoveGuideOf } from "./edit-guide-geometry";
import { useShownHouse } from "./house-context";

/**
 * Contorno duplo, como o do destaque: uma das duas cores aparece sobre qualquer tinta (R-08). A de dentro é outra, para
 * o guia não se confundir com o contorno branco da abertura. A forma, linha e seta, diz o mesmo sem a cor.
 */
const OUTER = "#262626";
const INNER = "#ffc233";
const ABOVE = 24;

type Point = readonly [number, number, number];

const pointsOf = (segments: Float32Array): Point[] =>
  Array.from({ length: segments.length / 3 }, (_, index): Point => [
    segments[index * 3] ?? 0,
    segments[index * 3 + 1] ?? 0,
    segments[index * 3 + 2] ?? 0,
  ]);

/**
 * Mostra, antes de aplicar, qual ponta da abertura fica parada (uma linha) e para onde ela cresce (uma seta) (SPEC-004,
 * FR-063). Só enquanto o campo está em uso. Uma linha à parte: nada do modelo muda, e a cena parada não desenha.
 */
export function EditGuideLayer({
  scene,
  guide,
}: {
  scene: HouseScene;
  guide: EditGuideTarget | null;
}) {
  const { house } = useShownHouse();
  const parts = useMemo(() => {
    const found =
      guide &&
      ("wallId" in guide
        ? wallMoveGuideOf(house.project, guide.wallId, guide.side, scene.origin)
        : editGuideOf(
            house.project,
            guide.openingId,
            guide.field,
            scene.origin,
          ));
    return found && [pointsOf(found.fixed), pointsOf(found.arrow)];
  }, [house.project, scene.origin, guide]);
  if (!parts) return null;
  return parts.map((points, index) => (
    <group key={index === 0 ? "fixed" : "arrow"}>
      <Line
        points={points}
        segments
        color={OUTER}
        lineWidth={index === 0 ? 11 : 8}
        depthTest={false}
        renderOrder={ABOVE}
      />
      <Line
        points={points}
        segments
        color={INNER}
        lineWidth={index === 0 ? 6 : 4}
        depthTest={false}
        renderOrder={ABOVE + 1}
      />
    </group>
  ));
}
