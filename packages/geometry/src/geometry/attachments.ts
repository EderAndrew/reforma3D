import { isPointOnSegment, relateSegments } from "../math/planar.ts";
import type { Segment } from "../math/shapes.ts";
import type { Project, VirtualBoundary, Wall } from "../project/types.ts";

/**
 * O que está ligado a uma parede, pelas posições (SPEC-004, contrato G1 e G4). Espera um projeto válido. Uso interno.
 */

export const ENDS = ["start", "end"] as const;
export type End = (typeof ENDS)[number];

export interface WallLink {
  readonly wall: Wall;
  /** Pontas dela apoiadas na parede consultada. Vazio quando ela só passa ou só sustenta a outra. */
  readonly ends: readonly End[];
}

export interface BoundaryLink {
  readonly boundary: VirtualBoundary;
  readonly end: End;
}

export interface Attachments {
  readonly wall: Wall;
  /** Por identificador, como em `boundaries`. */
  readonly links: readonly WallLink[];
  readonly boundaries: readonly BoundaryLink[];
  /** Se cada ponta da parede se apoia em outra parede. */
  readonly isSupported: Readonly<Record<End, boolean>>;
}

export const axisSegmentOf = ({
  start,
  end,
}: Pick<Wall | VirtualBoundary, "start" | "end">): Segment => ({
  start: start.value,
  end: end.value,
});

/** Sem `localeCompare`, que muda com o idioma do ambiente. */
export const byId = (
  a: { readonly id: string },
  b: { readonly id: string },
): number => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

const TOUCHING: ReadonlySet<string> = new Set([
  "shared-endpoint",
  "endpoint-on-segment",
  "crossing",
]);

/** `null` quando a parede não existe. Custo: O(paredes + limites). */
export function attachmentsOf(
  { walls, virtualBoundaries }: Pick<Project, "walls" | "virtualBoundaries">,
  wallId: string,
): Attachments | null {
  const wall = walls.find(({ id }) => id === wallId);
  if (!wall) return null;
  const axis = axisSegmentOf(wall);
  const endsOn = (item: Wall | VirtualBoundary): End[] =>
    ENDS.filter((end) => isPointOnSegment(item[end].value, axis));

  const links = walls
    .filter(
      (other) =>
        other !== wall &&
        TOUCHING.has(relateSegments(axis, axisSegmentOf(other)).kind),
    )
    .sort(byId)
    .map((other) => ({ wall: other, ends: endsOn(other) }));
  const isSupported = (end: End): boolean =>
    links.some((link) =>
      isPointOnSegment(wall[end].value, axisSegmentOf(link.wall)),
    );

  return {
    wall,
    links,
    boundaries: virtualBoundaries
      .toSorted(byId)
      .flatMap((boundary) =>
        endsOn(boundary).map((end) => ({ boundary, end })),
      ),
    isSupported: { start: isSupported("start"), end: isSupported("end") },
  };
}
