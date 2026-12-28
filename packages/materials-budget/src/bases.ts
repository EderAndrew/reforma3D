import type { Analysis } from "@repo/geometry/analysis";
import { COMPUTATION_EPSILON_MM } from "@repo/geometry/limits";
import type { Project, WallFace, WallSide } from "@repo/geometry/project";
import type { StretchRef, WallApplication } from "./budget.ts";

/**
 * A base de cada trecho de parede de um material, só com as medidas que o Geometry Core já deu (FR-001, R-06, R-07,
 * R-11). Aberturas não são descontadas de novo. Uso interno do pacote.
 */

export interface SurfaceMeasure {
  /** A área que entra na conta: a líquida. */
  readonly areaMm2: number;
  readonly grossAreaMm2: number;
  readonly openingAreaMm2: number;
  /** Falso quando depende de medida não revisada (FR-111). */
  readonly isReviewed: boolean;
}

/** Uma cota que diverge do desenho. A conta usa o desenho (FR-112). */
export interface DivergentDimension {
  readonly dimensionId: string;
  readonly declaredMm: number;
  readonly calculatedMm: number;
}

/** Um trecho, com os pedaços somados, ou um pedaço de ponta livre no ambiente dele. */
export interface WallBase {
  readonly kind: "stretch" | "free-end";
  readonly wallId: string;
  /** `null` numa ponta livre. */
  readonly side: WallSide | null;
  /** `null` é o lado de fora. */
  readonly roomId: string | null;
  /** `null` quando a superfície não tem medida. */
  readonly measure: SurfaceMeasure | null;
  readonly divergences: readonly DivergentDimension[];
}

/** Ponta livre de uma parede que tem o material, mas não entra na conta (FR-027). */
export interface LeftOutFreeEnd {
  readonly wallId: string;
  readonly roomId: string | null;
  readonly areaMm2: number | null;
}

export interface MaterialBases {
  readonly bases: readonly WallBase[];
  readonly leftOut: readonly LeftOutFreeEnd[];
}

type Surface = Analysis["surfaces"][number];

/** `undefined` num espaço que nenhum ambiente declara: nada se aplica ali. */
function roomOf({ space }: Surface): string | null | undefined {
  if (space.kind === "room") return space.roomId;
  return space.kind === "exterior" ? null : undefined;
}

const keyOf = ({ wallId, side, roomId }: StretchRef): string =>
  JSON.stringify([wallId, side, roomId]);

function measureOf(pieces: readonly Surface[]): SurfaceMeasure | null {
  if (pieces.length === 0) return null;
  let areaMm2 = 0;
  let grossAreaMm2 = 0;
  let openingAreaMm2 = 0;
  let isReviewed = true;
  for (const piece of pieces) {
    if (!piece.available) return null;
    areaMm2 += piece.netAreaMm2;
    grossAreaMm2 += piece.grossAreaMm2;
    openingAreaMm2 += piece.openingAreaMm2;
    isReviewed &&= piece.confirmed.net;
  }
  return { areaMm2, grossAreaMm2, openingAreaMm2, isReviewed };
}

const touches = (a: Surface, b: Surface): boolean =>
  [a.start, a.end].some((p) =>
    [b.start, b.end].some(
      (q) => Math.hypot(p.x - q.x, p.y - q.y) <= COMPUTATION_EPSILON_MM,
    ),
  );

/** As pontas ligadas entre si: um limite virtual que nasce numa ponta a divide em duas (R-07). */
function freeEndGroups(ends: readonly Surface[]): Surface[][] {
  let groups: Surface[][] = [];
  for (const end of ends) {
    const linked = groups.filter((group) =>
      group.some((other) => touches(end, other)),
    );
    groups = [
      ...groups.filter((group) => !linked.includes(group)),
      [...linked.flat(), end],
    ];
  }
  return groups;
}

/** As cotas divergentes que medem a face do trecho ou o ambiente dele (R-11). */
function divergencesOf(
  project: Project,
  analysis: Analysis,
  roomId: string | null,
  face: WallFace | null,
): DivergentDimension[] {
  const faceKey = ({ wallId, side }: WallFace) =>
    JSON.stringify([wallId, side]);
  const measured = new Set(
    [
      ...(project.rooms.find(({ id }) => id === roomId)?.walls ?? []),
      ...(face ? [face] : []),
    ].map(faceKey),
  );
  return analysis.dimensions
    .flatMap((dimension) =>
      dimension.available &&
      dimension.classification === "divergent" &&
      [dimension.from, dimension.to].some((item) => measured.has(faceKey(item)))
        ? [
            {
              dimensionId: dimension.id,
              declaredMm: dimension.declaredMm,
              calculatedMm: dimension.calculatedMm,
            },
          ]
        : [],
    )
    .toSorted((a, b) => compare(a.dimensionId, b.dimensionId));
}

/** Pelo código de cada caractere, sem regra de idioma (NFR-002). */
const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

const byStretch = (a: WallBase, b: WallBase): number =>
  compare(a.wallId, b.wallId) ||
  compare(a.kind === "stretch" ? "0" : "1", b.kind === "stretch" ? "0" : "1") ||
  compare(a.side ?? "", b.side ?? "") ||
  compare(a.roomId ?? "", b.roomId ?? "");

/** `applications` são as de um só material, uma por trecho. */
export function wallBases(
  project: Project,
  analysis: Analysis,
  applications: readonly WallApplication[],
): MaterialBases {
  const faces = Map.groupBy(
    analysis.surfaces.flatMap((surface) => {
      const roomId = roomOf(surface);
      return surface.side === null || roomId === undefined
        ? []
        : [
            {
              key: keyOf({
                wallId: surface.wallId,
                side: surface.side,
                roomId,
              }),
              surface,
            },
          ];
    }),
    ({ key }) => key,
  );
  const applied = new Set(applications.map(keyOf));

  const bases: WallBase[] = applications.map(({ wallId, side, roomId }) => ({
    kind: "stretch",
    wallId,
    side,
    roomId,
    measure: measureOf(
      (faces.get(keyOf({ wallId, side, roomId })) ?? []).map(
        ({ surface }) => surface,
      ),
    ),
    divergences: divergencesOf(project, analysis, roomId, { wallId, side }),
  }));

  const leftOut: LeftOutFreeEnd[] = [];
  const wallIds = new Set(applications.map(({ wallId }) => wallId));
  for (const wallId of [...wallIds].toSorted(compare)) {
    const own = analysis.surfaces.filter((item) => item.wallId === wallId);
    for (const group of freeEndGroups(
      own.filter(({ side }) => side === null),
    )) {
      const around = own.filter(
        (face) => face.side !== null && group.some((end) => touches(face, end)),
      );
      const has = (face: Surface): boolean => {
        const roomId = roomOf(face);
        return (
          face.side !== null &&
          roomId !== undefined &&
          applied.has(keyOf({ wallId, side: face.side, roomId }))
        );
      };
      if (!around.some(has)) continue;
      // Entra quando os dois lados têm este material, em tudo o que toca a ponta.
      const included =
        around.every(has) && new Set(around.map(({ side }) => side)).size === 2;
      for (const end of group) {
        const roomId = roomOf(end);
        const measure = measureOf([end]);
        if (included && roomId !== undefined)
          bases.push({
            kind: "free-end",
            wallId,
            side: null,
            roomId,
            measure,
            divergences: divergencesOf(project, analysis, roomId, null),
          });
        else
          leftOut.push({
            wallId,
            roomId: roomId ?? null,
            areaMm2: measure?.areaMm2 ?? null,
          });
      }
    }
  }

  return {
    bases: bases.toSorted(byStretch),
    leftOut: leftOut.toSorted(
      (a, b) =>
        compare(a.wallId, b.wallId) || compare(a.roomId ?? "", b.roomId ?? ""),
    ),
  };
}
