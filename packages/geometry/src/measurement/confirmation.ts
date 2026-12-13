import type { Contour, WallEdge } from "../geometry/contours.ts";
import type {
  Draft,
  DraftOpening,
  DraftVirtualBoundary,
  DraftWall,
} from "../project/types.ts";

/**
 * Confirmação das medidas derivadas (FR-092, data-model.md). Uma medida só é confirmada quando todas as
 * entradas que a formam estão. Nada aqui confirma uma entrada. Uso interno.
 */

export interface SurfaceConfirmation {
  /** Comprimento efetivo. */
  readonly length: boolean;
  readonly gross: boolean;
  /** Inclui a área de aberturas. */
  readonly net: boolean;
}

interface Stateful {
  readonly status: string;
}

const areConfirmed = (...items: readonly Stateful[]): boolean =>
  items.every(({ status }) => status === "confirmed");

export const isReferenceLengthConfirmed = ({
  start,
  end,
}: DraftWall): boolean => areConfirmed(start, end);

/** Posição das faces em planta. Altura e base não a mudam. */
const isPlanConfirmed = ({ start, end, thickness }: DraftWall): boolean =>
  areConfirmed(start, end, thickness);

const isBoundaryConfirmed = ({ start, end }: DraftVirtualBoundary): boolean =>
  areConfirmed(start, end);

const isOpeningConfirmed = ({
  offset,
  width,
  height,
  elevation,
}: DraftOpening): boolean => areConfirmed(offset, width, height, elevation);

export class Confirmation {
  /** Paredes com pontos e espessura confirmados. */
  readonly #plans: ReadonlySet<string>;
  readonly #heights: ReadonlySet<string>;
  readonly #boundaries: ReadonlySet<string>;
  /** Paredes com alguma abertura não confirmada. */
  readonly #doubtfulOpenings: ReadonlySet<string>;

  constructor({
    walls,
    openings,
    virtualBoundaries,
  }: Pick<Draft, "walls" | "openings" | "virtualBoundaries">) {
    this.#plans = idsOf(walls.filter(isPlanConfirmed));
    this.#heights = idsOf(walls.filter(({ height }) => areConfirmed(height)));
    this.#boundaries = idsOf(virtualBoundaries.filter(isBoundaryConfirmed));
    this.#doubtfulOpenings = new Set(
      openings
        .filter((opening) => !isOpeningConfirmed(opening))
        .map(({ wallId }) => wallId),
    );
  }

  /** Posição das faces das paredes. */
  ofWalls(wallIds: Iterable<string>): boolean {
    return [...wallIds].every((id) => this.#plans.has(id));
  }

  /** Área, perímetro e comprimento de cada trecho do contorno. */
  ofContour({ wallIds, virtualBoundaryIds }: Contour): boolean {
    return (
      this.ofWalls(wallIds) &&
      [...virtualBoundaryIds].every((id) => this.#boundaries.has(id))
    );
  }

  /**
   * Uma abertura em dúvida alcança todas as faces da parede: a posição dela poderia mudar de trecho. As
   * extremidades livres nunca têm abertura.
   */
  ofSurface({ kind, wallId }: WallEdge, contour: Contour): SurfaceConfirmation {
    const length = this.ofContour(contour);
    const gross = length && this.#heights.has(wallId);
    const hasDoubt = kind === "face" && this.#doubtfulOpenings.has(wallId);
    return { length, gross, net: gross && !hasDoubt };
  }
}

const idsOf = (
  items: readonly { readonly id: string }[],
): ReadonlySet<string> => new Set(items.map(({ id }) => id));

/** Todas as medidas de entrada e cotas. Não diz se o projeto tem erro ou divergência. */
export const areInputsConfirmed = ({
  walls,
  openings,
  virtualBoundaries,
  dimensions,
}: Omit<Draft, "kind">): boolean =>
  walls.every(
    (wall) =>
      isPlanConfirmed(wall) && areConfirmed(wall.height, wall.baseElevation),
  ) &&
  openings.every(isOpeningConfirmed) &&
  virtualBoundaries.every(isBoundaryConfirmed) &&
  areConfirmed(...dimensions);
