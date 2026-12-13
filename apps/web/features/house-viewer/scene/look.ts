import type { ScenePoint } from "@repo/renderer/coordinates";

/**
 * Direção do olhar na visão interna (FR-114, FR-118, R-06). Só o olhar muda: a posição é sempre a do ponto de
 * observação. Ângulos em radianos.
 */
export interface Look {
  /** Giro em torno da vertical, sem limite. Zero olha para −Z, e cresce para a esquerda. */
  readonly yaw: number;
  /** Positivo olha para cima. */
  readonly pitch: number;
}

export const MAX_PITCH = Math.PI / 3;
const HORIZONTAL_FOV = (70 * Math.PI) / 180;

/** Olhar inicial, na horizontal. */
export const lookToward = ([x, , z]: ScenePoint): Look => ({
  yaw: Math.atan2(-x, -z),
  pitch: 0,
});

export const turnLook = (
  { yaw, pitch }: Look,
  left: number,
  up: number,
): Look => ({
  yaw: yaw + left,
  pitch: Math.min(Math.max(pitch + up, -MAX_PITCH), MAX_PITCH),
});

/** Abertura vertical que mantém 70° na horizontal. Uma área ainda sem tamanho é tratada como quadrada (EC-33). */
export const verticalFovOf = (width: number, height: number): number =>
  2 *
  Math.atan(
    Math.tan(HORIZONTAL_FOV / 2) *
      (width > 0 && height > 0 ? height / width : 1),
  );
