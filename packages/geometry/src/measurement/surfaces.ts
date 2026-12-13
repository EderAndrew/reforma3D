import type { Contour, WallEdge, WallGeometry } from "../geometry/contours.ts";
import {
  alongAxisOf,
  horizontalOf,
  type Interval,
  spanAlong,
} from "../geometry/openings.ts";
import { hasKnownPlan, isKnownOpening } from "../geometry/known.ts";
import { explainedIssues, type RoomsGeometry } from "../geometry/rooms.ts";
import type { Space } from "../geometry/walls.ts";
import type { Issue } from "../issues.ts";
import { COMPUTATION_EPSILON_MM } from "../limits.ts";
import type { Point } from "../math/shapes.ts";
import type {
  DraftOpening,
  DraftWall,
  OpeningType,
  WallSide,
} from "../project/types.ts";
import type { Confirmation, SurfaceConfirmation } from "./confirmation.ts";

/**
 * Áreas verticais dos trechos de face e das extremidades livres (FR-080). Não são a área horizontal ocupada
 * pelas paredes, que esta spec só define (FR-085).
 */

interface SurfaceMeasures {
  readonly available: true;
  /** Comprimento efetivo, em planta. */
  readonly lengthMm: number;
  /** Comprimento efetivo × altura da parede. */
  readonly grossAreaMm2: number;
  /** Só a parte das aberturas dentro deste trecho (FR-072). */
  readonly openingAreaMm2: number;
  /** Bruta menos aberturas. Nunca é negativa. */
  readonly netAreaMm2: number;
  /** Se cada medida depende só de entradas confirmadas. */
  readonly confirmed: SurfaceConfirmation;
}

interface Unavailable {
  readonly available: false;
  readonly causes: readonly Issue[];
}

/** Um trecho é identificado por parede, lado, espaço e posição: não há identificador gravado. */
export type SurfaceAnalysis = {
  readonly wallId: string;
  readonly kind: WallEdge["kind"];
  /** `null` em uma extremidade livre. */
  readonly side: WallSide | null;
  readonly space: Space;
  readonly start: Point;
  readonly end: Point;
} & (SurfaceMeasures | Unavailable);

/** Parte de uma abertura em um trecho. `surface` é um item de `surfaces`. */
export interface OpeningDeduction {
  readonly surface: SurfaceAnalysis;
  readonly areaMm2: number;
  /** Onde o vão começa e termina neste trecho, sobre a face e no sentido dela (SPEC-003, contrato E2). */
  readonly start: Point;
  readonly end: Point;
}

export type OpeningAnalysis = {
  readonly id: string;
  readonly type: OpeningType;
  readonly wallId: string;
} & (
  | {
      readonly available: true;
      /** Do início da parede à borda mais próxima, no eixo. */
      readonly offsetMm: number;
      readonly widthMm: number;
      readonly heightMm: number;
      readonly elevationMm: number;
      /** Do vão, contada uma vez. Cada lado da parede desconta esta área. */
      readonly areaMm2: number;
      readonly deductions: readonly OpeningDeduction[];
    }
  | Unavailable
);

interface SurfacesInput {
  readonly walls: readonly DraftWall[];
  readonly openings: readonly DraftOpening[];
  /** Já cortada pelos limites virtuais. */
  readonly geometry: WallGeometry;
  readonly spaces: ReadonlyMap<Contour, Space>;
  readonly rooms: RoomsGeometry;
  /** Altura ou base de uma parede, errada ou desconhecida. */
  readonly elevationIssues: readonly Issue[];
  readonly openingIssues: readonly Issue[];
  readonly confirmation: Confirmation;
}

/** Trecho com o contorno de onde veio e a posição no eixo da parede. */
interface Piece {
  readonly edge: WallEdge;
  readonly contour: Contour;
  readonly span: Interval;
  /** Posição de um ponto no eixo da parede. */
  readonly along: (point: Point) => number;
}

/** Custo: O(trechos × aberturas da mesma parede). */
export function measureSurfaces({
  walls,
  openings,
  geometry,
  spaces,
  rooms,
  elevationIssues,
  openingIssues,
  confirmation,
}: SurfacesInput): {
  surfaces: SurfaceAnalysis[];
  openings: OpeningAnalysis[];
} {
  const causesByContour = causesOfContours(geometry, spaces, rooms);
  const piecesByWall = piecesOf(walls, geometry);
  const openingsByWall = Map.groupBy(openings, ({ wallId }) => wallId);
  const issuesByOpening = groupByOpening(openings, openingIssues);
  const deductions = new Map<DraftOpening, OpeningDeduction[]>();
  // Nas paredes com erro, as aberturas não foram conferidas (`checkOpenings`).
  const causesByWall = new Map(
    walls.map(({ id }) => [
      id,
      [
        ...elevationIssues.filter(({ entityId }) => entityId === id),
        ...explainedIssues(new Set([id]), geometry, rooms),
      ],
    ]),
  );

  const surfaces = walls.flatMap((wall) => {
    const onWall = openingsByWall.get(wall.id) ?? [];
    // Não dá para saber quanto uma abertura errada descontaria, nem de qual trecho.
    const openingCauses = onWall.flatMap(
      (opening) => issuesByOpening.get(opening) ?? [],
    );
    // Aberturas demais têm todas o mesmo erro, e nenhuma chega às comparações (SEC-003).
    const checked = onWall
      .filter((opening) => !issuesByOpening.get(opening)?.length)
      .filter(isKnownOpening);
    const heightMm = wall.height.value;

    return (piecesByWall.get(wall.id) ?? []).map(
      ({ edge, contour, span, along }): SurfaceAnalysis => {
        const { kind, wallId, side, start, end, lengthMm } = edge;
        // Uma extremidade livre não tem extensão no eixo, e nenhuma abertura a alcança.
        const parts = checked.flatMap((opening) => {
          const overlap = overlapOf(horizontalOf(opening), span);
          if (!overlap) return [];
          return [
            {
              opening,
              areaMm2: (overlap.to - overlap.from) * opening.height.value,
              ...stretchOn(edge, along, overlap),
            },
          ];
        });
        const causes = new Set([
          ...(causesByContour.get(contour) ?? []),
          ...(causesByWall.get(wall.id) ?? []),
          ...(kind === "face" ? openingCauses : []),
        ]);
        const surface: SurfaceAnalysis = {
          wallId,
          kind,
          side,
          space: spaces.get(contour) ?? { kind: "unassigned" },
          start,
          end,
          // Uma altura desconhecida já está entre as causas.
          ...(causes.size > 0 || heightMm === null
            ? { available: false, causes: [...causes] }
            : {
                available: true,
                lengthMm,
                ...areasOf(
                  lengthMm * heightMm,
                  parts.map(({ areaMm2 }) => areaMm2),
                ),
                confirmed: confirmation.ofSurface(edge, contour),
              }),
        };
        for (const { opening, ...deduction } of parts) {
          const items = deductions.get(opening) ?? [];
          deductions.set(opening, items);
          items.push({ surface, ...deduction });
        }
        return surface;
      },
    );
  });

  return {
    surfaces,
    openings: openings.map((opening): OpeningAnalysis => {
      const { id, type, wallId } = opening;
      const own = issuesByOpening.get(opening) ?? [];
      const items = deductions.get(opening) ?? [];
      const causes = new Set(
        own.length > 0
          ? own
          : geometry.isComplete
            ? [
                ...(causesByWall.get(wallId) ?? []),
                ...items.flatMap(({ surface }) =>
                  surface.available ? [] : surface.causes,
                ),
              ]
            : geometry.issues,
      );
      const summary = { id, type, wallId };
      if (causes.size > 0 || !isKnownOpening(opening))
        return { ...summary, available: false, causes: [...causes] };
      const { offset, width, height, elevation } = opening;
      return {
        ...summary,
        available: true,
        offsetMm: offset.value,
        widthMm: width.value,
        heightMm: height.value,
        elevationMm: elevation.value,
        areaMm2: width.value * height.value,
        deductions: items,
      };
    }),
  };
}

/** A folga aceita na altura e entre aberturas que se tocam não pode passar da bruta. */
function areasOf(
  grossAreaMm2: number,
  openingAreas: readonly number[],
): Pick<SurfaceMeasures, "grossAreaMm2" | "openingAreaMm2" | "netAreaMm2"> {
  const openingAreaMm2 = Math.min(
    grossAreaMm2,
    openingAreas.reduce((sum, areaMm2) => sum + areaMm2, 0),
  );
  return {
    grossAreaMm2,
    openingAreaMm2,
    netAreaMm2: grossAreaMm2 - openingAreaMm2,
  };
}

/** Motivos para as medidas de um contorno não valerem. Sem motivo, a lista é vazia. */
function causesOfContours(
  geometry: WallGeometry,
  spaces: ReadonlyMap<Contour, Space>,
  rooms: RoomsGeometry,
): ReadonlyMap<Contour, readonly Issue[]> {
  const measuresById = new Map(
    rooms.rooms.map(({ roomId, measures }) => [roomId, measures]),
  );
  return new Map(
    [...spaces].map(([contour, space]) => {
      if (space.kind === "room") {
        const measures = measuresById.get(space.roomId);
        return [contour, measures?.available === false ? measures.causes : []];
      }
      return [
        contour,
        contour.isReliable
          ? []
          : explainedIssues(contour.wallIds, geometry, rooms),
      ];
    }),
  );
}

/**
 * Trechos de cada parede em ordem fixa: face esquerda, direita e extremidades livres, e em cada grupo pela
 * posição no eixo. Assim, a ordem não depende da ordem dos limites virtuais (FR-120).
 */
function piecesOf(
  walls: readonly DraftWall[],
  { contours }: WallGeometry,
): ReadonlyMap<string, readonly Piece[]> {
  const axes = new Map(
    walls.filter(hasKnownPlan).map((wall) => [wall.id, alongAxisOf(wall)]),
  );
  const pieces = new Map<string, Piece[]>(walls.map(({ id }) => [id, []]));
  for (const contour of contours)
    for (const edge of contour.edges) {
      if (edge.kind === "virtual") continue;
      const along = axes.get(edge.wallId);
      if (along)
        pieces
          .get(edge.wallId)
          ?.push({ edge, contour, span: spanAlong(edge, along), along });
    }
  for (const items of pieces.values())
    items.sort(
      (a, b) =>
        rankOf(a.edge) - rankOf(b.edge) ||
        a.span.from - b.span.from ||
        a.edge.start.x - b.edge.start.x ||
        a.edge.start.y - b.edge.start.y,
    );
  return pieces;
}

const rankOf = ({ side }: WallEdge): number =>
  side === "left" ? 0 : side === "right" ? 1 : 2;

/**
 * Erros de cada abertura. Um erro sem abertura própria, como o de quantidade, vale para todas. O de
 * sobreposição fica só na primeira: a outra herda a causa das faces que as duas dividem.
 */
function groupByOpening(
  openings: readonly DraftOpening[],
  issues: readonly Issue[],
): ReadonlyMap<DraftOpening, readonly Issue[]> {
  const general = issues.filter(({ entity }) => entity !== "opening");
  const byId = Map.groupBy(issues, ({ entityId }) => entityId);
  return new Map(
    openings.map((opening) => [
      opening,
      [...general, ...(byId.get(opening.id) ?? [])],
    ]),
  );
}

/**
 * Parte de uma abertura dentro de um trecho, no eixo (EC-41). `null` quando ela não o alcança. Uma sobra do erro
 * binário é só toque, e não parte do trecho.
 */
function overlapOf(a: Interval, b: Interval): Interval | null {
  const from = Math.max(a.from, b.from);
  const to = Math.min(a.to, b.to);
  return to - from > COMPUTATION_EPSILON_MM ? { from, to } : null;
}

/** Pontos da face nas posições `from` e `to` do eixo, na ordem do sentido da face. */
function stretchOn(
  { start, end }: WallEdge,
  along: (point: Point) => number,
  { from, to }: Interval,
): { start: Point; end: Point } {
  const [a, b] = [along(start), along(end)];
  const sense = a < b ? 1 : -1;
  const lengthMm = Math.hypot(end.x - start.x, end.y - start.y);
  // Pela direção unitária, uma face alinhada a um eixo dá posições exatas.
  const unit = {
    x: (end.x - start.x) / lengthMm,
    y: (end.y - start.y) / lengthMm,
  };
  const pointAt = (offsetMm: number): Point => {
    const distanceMm = (offsetMm - a) * sense;
    return {
      x: start.x + unit.x * distanceMm,
      y: start.y + unit.y * distanceMm,
    };
  };
  return a < b
    ? { start: pointAt(from), end: pointAt(to) }
    : { start: pointAt(to), end: pointAt(from) };
}
