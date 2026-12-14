import {
  areCoincident,
  distanceBetween,
  dot,
  subtract,
} from "../math/planar.ts";
import type { Point } from "../math/shapes.ts";
import type { Project, WallSide } from "../project/types.ts";
import type { Analysis } from "./analyze.ts";
import type { OpeningDeduction, SurfaceAnalysis } from "./surfaces.ts";

/**
 * Posição de uma abertura pela distância até um canto, medida na face (SPEC-004, contrato G5). No projeto, a posição é
 * contada no eixo, do início da parede, que não existe para quem está dentro da casa (FR-064).
 */

export interface OpeningGap {
  readonly side: WallSide;
  /** Para onde a face dá. `null` fora dos ambientes. */
  readonly roomId: string | null;
  /** Do canto à borda de **início** da abertura, a que fica parada na mudança de largura (FR-063). */
  readonly gapMm: number;
  /** A parede que faz o canto. `null` quando o trecho começa em limite virtual ou na ponta da própria parede. */
  readonly cornerWallId: string | null;
}

/** `null` quando a abertura não existe ou não tem medida. */
export function openingGapOf(
  { openings, surfaces }: Pick<Analysis, "openings" | "surfaces">,
  openingId: string,
): OpeningGap | null {
  const opening = openings.find(({ id }) => id === openingId);
  if (!opening?.available) return null;
  const gaps = (["left", "right"] as const).flatMap((side) => {
    const first = firstDeduction(opening.deductions, side);
    return first ? [gapOf(first, side, surfaces)] : [];
  });
  // De dentro de um ambiente e com canto de parede, se houver. No empate, a esquerda.
  const rankOf = ({ roomId, cornerWallId }: OpeningGap) =>
    (roomId === null ? 2 : 0) + (cornerWallId === null ? 1 : 0);
  return gaps.sort((a, b) => rankOf(a) - rankOf(b))[0] ?? null;
}

/**
 * Uma superfície tem o espaço livre à esquerda de quem a percorre: a face esquerda segue o sentido da parede, e a
 * direita, o contrário. Num vão diante de um limite virtual, vale o trecho em que a abertura começa.
 */
function firstDeduction(
  deductions: readonly OpeningDeduction[],
  side: WallSide,
): OpeningDeduction | undefined {
  const onSide = deductions.filter(({ surface }) => surface.side === side);
  const [reference] = onSide;
  if (!reference) return undefined;
  const { start, end } = reference.surface;
  const along = subtract(end, start);
  const order = (deduction: OpeningDeduction) =>
    side === "left"
      ? dot(subtract(deduction.start, start), along)
      : -dot(subtract(deduction.end, start), along);
  return onSide.reduce((first, deduction) =>
    order(deduction) < order(first) ? deduction : first,
  );
}

function gapOf(
  { surface, start, end }: OpeningDeduction,
  side: WallSide,
  surfaces: readonly SurfaceAnalysis[],
): OpeningGap {
  const isLeft = side === "left";
  const corner = isLeft ? surface.start : surface.end;
  const edge = isLeft ? start : end;
  const neighborEnd = (item: SurfaceAnalysis): Point =>
    isLeft ? item.end : item.start;
  const neighbor = surfaces.find(
    (item) =>
      item.wallId !== surface.wallId &&
      areCoincident(neighborEnd(item), corner),
  );
  return {
    side,
    roomId: surface.space.kind === "room" ? surface.space.roomId : null,
    gapMm: distanceBetween(corner, edge),
    cornerWallId: neighbor?.wallId ?? null,
  };
}

/** A posição no eixo que deixa a abertura a `gapMm` do canto, ou `null`. A faixa é conferida pela validação. */
export function offsetForGap(
  { openings }: Pick<Project, "openings">,
  analysis: Pick<Analysis, "openings" | "surfaces">,
  openingId: string,
  gapMm: number,
): number | null {
  const opening = openings.find(({ id }) => id === openingId);
  const current = openingGapOf(analysis, openingId);
  if (!opening || !current || !Number.isFinite(gapMm)) return null;
  return opening.offset.value + gapMm - current.gapMm;
}
