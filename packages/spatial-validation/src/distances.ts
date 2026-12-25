import { frameOf } from "@repo/furniture/frame";
import type { WallSide } from "@repo/geometry/project";
import type { Point, Polygon } from "@repo/geometry/shapes";

import { houseArea, isWhollyOutside } from "./checks/bounds.ts";
import { SPATIAL_TOLERANCE_MM as TOLERANCE_MM } from "./limits.ts";
import { clipped, verticalOverlap } from "./planar/overlap.ts";
import { piecesCrossed } from "./checks/walls.ts";
import { type Extent, type Piece, pieceOf } from "./planar/piece.ts";
import {
  byText,
  type ElementRef,
  type Finding,
  findingOf,
  reportOf,
  type SpatialReport,
} from "./report.ts";
import type { SpatialInput } from "./same-input.ts";
import {
  houseSolid,
  type OpeningSolid,
  type WallSolid,
} from "./solids/house-solid.ts";
import {
  type ObjectSolid,
  objectSolid,
  surfacesOf,
} from "./solids/object-solid.ts";
import { roomSolids, roomsUnder } from "./solids/room-solid.ts";

/**
 * Quanto sobra em volta de um móvel, pelos lados dele, e em frente a portas e passagens, pelos dois lados da parede
 * (SPEC-006, FR-065 a FR-067, FR-080 a FR-085, R-09).
 */

export type Distance =
  | {
      readonly kind: "free";
      /** Da face do volume até a primeira parte do obstáculo. Zero quando ele está a até τ. */
      readonly valueMm: number;
      readonly obstacle: ElementRef;
    }
  /** O obstáculo cruza o plano da face: já ocupa aquele lado. */
  | { readonly kind: "inside"; readonly obstacle: ElementRef }
  /** Nada até o limite da casa. */
  | { readonly kind: "none" };

export interface DistancesAround {
  readonly front: Distance;
  readonly back: Distance;
  readonly left: Distance;
  readonly right: Distance;
}

/** Um lado de uma porta ou passagem. */
export interface SideSpace {
  readonly distance: Distance;
  /** Os ambientes encostados na face. Vazio do lado de fora. */
  readonly roomIds: readonly string[];
}

/** `left` e `right` são os lados da parede, olhando do início para o fim dela (ADR-0005). */
export type DistancesInFront = Readonly<Record<WallSide, SideSpace>>;

const SIDES: readonly WallSide[] = ["left", "right"];

interface Obstacle {
  readonly element: ElementRef;
  readonly pieces: readonly Piece[];
}

/** O trecho de uma peça que está à frente de uma face, dentro da faixa. */
interface Reach {
  /** A distância até a face: onde a peça começa e onde acaba. */
  readonly from: number;
  readonly to: number;
  /** O que ela cobre da largura da faixa. */
  readonly low: number;
  readonly high: number;
}

interface Hit extends Reach {
  readonly element: ElementRef;
  readonly piece: Piece;
}

/** A faixa de uma face: o que está à frente dela, na largura dela. */
interface Band {
  /** O sentido pedido e a perpendicular a ele, na planta. */
  readonly ahead: Point;
  readonly across: Point;
  readonly origin: Point;
  /** Do ponto de origem até a face, e meia largura da faixa. */
  readonly faceMm: number;
  readonly halfMm: number;
}

/**
 * `null` para o que não é um objeto da casa, não pode ser representado ou está todo fora dela. Limites virtuais não são
 * paredes, e os vãos já saíram delas: a medida segue por eles (FR-084).
 */
export function distancesAround(
  { project, analysis, objects }: SpatialInput,
  objectId: string,
): DistancesAround | null {
  const object = objects.find(({ id }) => id === objectId);
  const solid = object && objectSolid(object);
  if (!object || !solid) return null;
  // Sem ambientes, ou com um buraco na área, não há "fora" nem limite da casa.
  const area = project.rooms.length > 0 ? houseArea(project, analysis) : null;
  if (area && isWhollyOutside(solid, area)) return null;

  const obstacles = obstaclesOf(
    houseSolid(project, analysis).walls,
    objects.filter(({ id }) => id !== objectId),
  );

  const { front, right } = frameOf(object);
  const origin = { x: object.position.xMm, y: object.position.yMm };
  const toward = ([x, y]: readonly [number, number], sign: 1 | -1) => ({
    x: x * sign,
    y: y * sign,
  });
  const [halfWidth, halfDepth] = [object.widthMm / 2, object.depthMm / 2];
  const measure = (ahead: Point, faceMm: number, halfMm: number): Distance => {
    const band: Band = {
      ahead,
      across: { x: -ahead.y, y: ahead.x },
      origin,
      faceMm,
      halfMm,
    };
    // Além do ponto mais distante da casa dentro da faixa, nada conta.
    const endMm = area
      ? Math.max(
          0,
          ...area.pieces.map(
            ({ polygon }) => reach(band, polygon)?.to ?? -Infinity,
          ),
        )
      : Infinity;
    return nearest(hitsIn(band, solid.volume, obstacles, endMm));
  };

  return {
    front: measure(toward(front, 1), halfDepth, halfWidth),
    back: measure(toward(front, -1), halfDepth, halfWidth),
    left: measure(toward(right, -1), halfWidth, halfDepth),
    right: measure(toward(right, 1), halfWidth, halfDepth),
  };
}

/** `null` para janela, para o que não é um vão da casa ou não pode ser representado. */
export function distancesInFrontOf(
  { project, analysis, objects }: SpatialInput,
  openingId: string,
): DistancesInFront | null {
  const house = houseSolid(project, analysis);
  const opening = house.openings.find(({ id }) => id === openingId);
  if (!opening || opening.type === "window") return null;
  const obstacles = obstaclesOf(house.walls, objects);
  const rooms = roomSolids(analysis);
  const side = (wallSide: WallSide): SideSpace => {
    const band = doorBand(opening, wallSide);
    return {
      // Sem corte no fim da casa: do lado de fora, conta o que houver (EC-79, A-05).
      distance: nearest(hitsIn(band, opening, obstacles, Infinity)),
      roomIds: roomsUnder(probe(band, opening), rooms),
    };
  };
  return { left: side("left"), right: side("right") };
}

/**
 * Os K-07: um por lado de cada porta ou passagem em que um móvel está a menos que o pedido, em mais que τ. Uma parede
 * não gera, um móvel escondido atrás dela também não, e o que já ocupa o vão conta só no K-05 (FR-066, EC-80).
 */
export function doorFindings(
  { project, analysis, objects }: SpatialInput,
  requestedMm: number,
): readonly Finding[] {
  const house = houseSolid(project, analysis);
  const rooms = roomSolids(analysis);
  const findings: Finding[] = [];
  for (const opening of house.openings) {
    if (opening.type === "window") continue;
    const ref: ElementRef = { entity: "opening", id: opening.id };
    const obstacles = obstaclesOf(
      house.walls,
      objects.filter((object) => {
        const solid = objectSolid(object);
        return !solid || !occupies(solid, opening);
      }),
    );
    for (const side of SIDES) {
      const band = doorBand(opening, side);
      const hits = hitsIn(band, opening, obstacles, Infinity);
      const space = nearest(hits);
      if (space.kind !== "free") continue;
      const walls = hits.filter(({ element }) => element.entity === "wall");
      let blocking: Hit | undefined;
      for (const hit of hits)
        if (
          hit.element.entity === "object" &&
          hit.from < (blocking?.from ?? requestedMm - TOLERANCE_MM) &&
          !isHidden(hit, walls, opening)
        )
          blocking = hit;
      if (!blocking) continue;
      const depth = band.faceMm + space.valueMm / 2;
      const finding = findingOf(
        "K-07",
        [ref, blocking.element],
        [
          { name: "frontDistance", valueMm: space.valueMm },
          { name: "requested", valueMm: requestedMm },
        ],
        {
          point: {
            x: band.origin.x + band.ahead.x * depth,
            y: band.origin.y + band.ahead.y * depth,
          },
          roomIds: roomsUnder(probe(band, opening), rooms),
        },
      );
      // A identidade é o vão e o lado: o móvel mais próximo pode mudar.
      findings.push({
        ...finding,
        key: JSON.stringify(["K-07", ref.entity, ref.id, side]),
        side,
      });
    }
  }
  return findings.sort((a, b) => byText(a.key, b.key));
}

/** O relatório com os K-07 juntos, na mesma ordem e com as contagens refeitas (FR-069). */
export function withDoorFindings(
  report: SpatialReport,
  findings: readonly Finding[],
): SpatialReport {
  return findings.length === 0
    ? report
    : reportOf(
        [...report.findings, ...findings],
        report.unanalyzed,
        report.limits,
      );
}

const isRugOnFloor = ({ object, volume }: ObjectSolid) =>
  object.type === "rug" && volume.baseMm <= TOLERANCE_MM;

/** As paredes e os móveis que contam numa medida, sempre na mesma ordem. */
function obstaclesOf(
  walls: readonly WallSolid[],
  objects: SpatialInput["objects"],
): readonly Obstacle[] {
  const obstacles: Obstacle[] = walls
    .toSorted((a, b) => byText(a.wallId, b.wallId))
    .map(({ wallId, pieces }) => ({
      element: { entity: "wall", id: wallId },
      pieces,
    }));
  for (const object of objects.toSorted((a, b) => byText(a.id, b.id))) {
    const solid = objectSolid(object);
    if (solid && !isRugOnFloor(solid))
      obstacles.push({
        element: { entity: "object", id: object.id },
        pieces: surfacesOf(solid).pieces,
      });
  }
  return obstacles;
}

/** O que está à frente da face, na largura da faixa e nas alturas pedidas, até `endMm`. */
function hitsIn(
  band: Band,
  heights: Extent,
  obstacles: readonly Obstacle[],
  endMm: number,
): readonly Hit[] {
  const hits: Hit[] = [];
  for (const { element, pieces } of obstacles)
    for (const piece of pieces) {
      if (!(verticalOverlap(heights, piece) > TOLERANCE_MM)) continue;
      const span = reach(band, piece.polygon);
      // Todo atrás do plano da face, ou além do fim.
      if (!span || span.to <= TOLERANCE_MM || span.from > endMm) continue;
      hits.push({ ...span, element, piece });
    }
  return hits;
}

function nearest(hits: readonly Hit[]): Distance {
  let found: Distance = { kind: "none" };
  let best = Infinity;
  for (const { element, from } of hits) {
    if (from < -TOLERANCE_MM) return { kind: "inside", obstacle: element };
    const valueMm = from <= TOLERANCE_MM ? 0 : from;
    // Num empate, fica o primeiro na ordem: a diferença só de erro binário não decide.
    if (valueMm < best - 1e-6) {
      best = valueMm;
      found = { kind: "free", valueMm, obstacle: element };
    }
  }
  return found;
}

/** As paredes mais próximas cobrem, juntas, toda a largura em que o móvel aparece. */
function isHidden(
  hit: Hit,
  walls: readonly Hit[],
  opening: OpeningSolid,
): boolean {
  const baseMm = Math.max(hit.piece.baseMm, opening.baseMm) + TOLERANCE_MM;
  const topMm = Math.min(hit.piece.topMm, opening.topMm) - TOLERANCE_MM;
  let covered = hit.low;
  const before = walls
    .filter(
      (wall) =>
        wall.from <= hit.from &&
        wall.piece.baseMm <= baseMm &&
        wall.piece.topMm >= topMm,
    )
    .sort((a, b) => a.low - b.low);
  for (const { low, high } of before)
    if (low <= covered + TOLERANCE_MM) covered = Math.max(covered, high);
  return covered >= hit.high - TOLERANCE_MM;
}

/** Algum pedaço do móvel está dentro do vão. */
const occupies = (solid: ObjectSolid, opening: OpeningSolid) =>
  surfacesOf(solid).pieces.some(
    (piece) => piecesCrossed(piece, opening).length > 0,
  );

/** A faixa começa na face da parede, tem a largura do vão e segue perpendicular a ela (FR-065). */
function doorBand(
  { axis, fromMm, widthMm, pieces }: OpeningSolid,
  side: WallSide,
): Band {
  const sense = side === "left" ? 1 : -1;
  const ahead = { x: -axis.dy * sense, y: axis.dx * sense };
  const along = fromMm + widthMm / 2;
  const origin = {
    x: axis.origin.x + axis.dx * along,
    y: axis.origin.y + axis.dy * along,
  };
  const faceMm = Math.max(
    ...pieces.flatMap(({ polygon }) =>
      polygon.map(
        ({ x, y }) => (x - origin.x) * ahead.x + (y - origin.y) * ahead.y,
      ),
    ),
  );
  return {
    ahead,
    across: { x: -ahead.y, y: ahead.x },
    origin,
    faceMm,
    halfMm: widthMm / 2,
  };
}

/** Uma fatia fina logo à frente da face, para saber que ambiente está daquele lado. */
function probe(
  { ahead, across, origin, faceMm, halfMm }: Band,
  { baseMm, topMm }: Extent,
): Piece {
  const corner = (side: number, depth: number): Point => ({
    x: origin.x + across.x * side + ahead.x * (faceMm + depth),
    y: origin.y + across.y * side + ahead.y * (faceMm + depth),
  });
  const half = halfMm - TOLERANCE_MM;
  return pieceOf(
    [corner(-half, 0), corner(-half, 10), corner(half, 10), corner(half, 0)],
    { baseMm, topMm },
  );
}

/**
 * De onde até onde o contorno vai à frente da face, dentro da faixa. `null` quando ele não entra nela em mais que τ.
 */
function reach(
  { ahead, across, origin, faceMm, halfMm }: Band,
  polygon: Polygon,
): Reach | null {
  const centre = origin.x * across.x + origin.y * across.y;
  const within = clipped(
    clipped(polygon, across.x, across.y, centre + halfMm),
    -across.x,
    -across.y,
    halfMm - centre,
  );
  const sides = within.map(({ x, y }) => x * across.x + y * across.y);
  const [low, high] = [Math.min(...sides), Math.max(...sides)];
  if (!(high - low > TOLERANCE_MM)) return null;
  const face = origin.x * ahead.x + origin.y * ahead.y + faceMm;
  const depths = within.map(({ x, y }) => x * ahead.x + y * ahead.y - face);
  return {
    from: Math.min(...depths),
    to: Math.max(...depths),
    low,
    high,
  };
}
