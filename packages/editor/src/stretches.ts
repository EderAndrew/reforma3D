import type { Analysis } from "@repo/geometry/analysis";
import type { Project, WallSide } from "@repo/geometry/project";

/**
 * Os trechos que uma casa tem: cada lado de parede voltado para um ambiente ou para fora. A cor (SPEC-004) e a
 * aplicação de material (SPEC-007) citam o mesmo conjunto. Uso interno.
 */

export interface Stretch {
  readonly wallId: string;
  readonly side: WallSide;
  /** `null` é o lado de fora da casa. */
  readonly roomId: string | null;
}

/** Identificadores são texto livre: em JSON, nenhum separador se confunde com eles. */
export const keyOfStretch = ({ wallId, side, roomId }: Stretch): string =>
  JSON.stringify([wallId, side, roomId]);

export function stretchKeysOf(
  project: Pick<Project, "rooms">,
  { surfaces }: Pick<Analysis, "surfaces">,
): ReadonlySet<string> {
  return new Set([
    ...project.rooms.flatMap(({ id, walls: faces }) =>
      faces.map((face) => keyOfStretch({ ...face, roomId: id })),
    ),
    ...surfaces.flatMap(({ wallId, side, space }) =>
      side !== null && space.kind === "exterior"
        ? [keyOfStretch({ wallId, side, roomId: null })]
        : [],
    ),
  ]);
}
