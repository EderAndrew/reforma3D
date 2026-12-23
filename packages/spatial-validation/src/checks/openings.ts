import { SPATIAL_TOLERANCE_MM as TOLERANCE_MM } from "../limits.ts";
import { clipped, intersectionPoint } from "../planar/overlap.ts";
import { type Extent, type Piece, pieceOf } from "../planar/piece.ts";
import {
  byText,
  type ElementRef,
  type Finding,
  findingOf,
  type Measure,
  type Place,
} from "../report.ts";
import type { HouseSolid, OpeningSolid } from "../solids/house-solid.ts";
import type { PlacedSolid } from "./pair-findings.ts";
import { piecesCrossed } from "./walls.ts";

interface OpeningFindings {
  readonly findings: readonly Finding[];
  readonly unanalyzed: readonly ElementRef[];
}

/** Um móvel dentro de um vão, com o que as partes dele ocupam lá. */
interface Occupant {
  readonly placed: PlacedSolid;
  readonly piece: Piece;
  readonly inside: readonly Piece[];
}

type Span = readonly [number, number];

/**
 * K-05, K-06, K-12 e K-02 com abertura (SPEC-006, FR-060 a FR-064, R-08). Um resultado por vão com todos os móveis que o
 * ocupam. Um tapete no chão numa porta ou passagem é só informação, e não diminui a largura livre.
 */
export function openingFindings(
  placed: readonly PlacedSolid[],
  house: HouseSolid,
): OpeningFindings {
  const ordered = placed.toSorted((a, b) =>
    byText(a.solid.object.id, b.solid.object.id),
  );
  const findings: Finding[] = [];
  const unanalyzed: ElementRef[] = [];
  for (const opening of house.openings) {
    const ref: ElementRef = { entity: "opening", id: opening.id };
    const isWindow = opening.type === "window";
    const occupants: Occupant[] = [];
    for (const one of ordered) {
      const { object, volume, parts } = one.solid;
      const [piece] = piecesCrossed(volume, opening);
      if (!piece) continue;
      const self: ElementRef = { entity: "object", id: object.id };
      const place = () => placeOf([{ placed: one, piece }]);
      if (parts === null) {
        findings.push(findingOf("K-02", [self, ref], [], place()));
        unanalyzed.push(self);
        continue;
      }
      const inside = parts.flatMap((part) =>
        piecesCrossed(part, opening).map((hole) => clip(part, hole)),
      );
      if (inside.length === 0) continue;
      if (!isWindow && object.type === "rug" && volume.baseMm <= TOLERANCE_MM)
        findings.push(findingOf("K-12", [self, ref], [], place()));
      else occupants.push({ placed: one, piece, inside });
    }
    if (occupants.length === 0) continue;
    const elements = [
      ref,
      ...occupants.map(({ placed: { solid } }): ElementRef => ({
        entity: "object",
        id: solid.object.id,
      })),
    ];
    const inside = occupants.flatMap((occupant) => occupant.inside);
    const widths = merged(inside.map((part) => alongWidth(part, opening)));
    const place = placeOf(occupants);
    if (isWindow) {
      const measures: Measure[] = [
        { name: "occupiedWidth", valueMm: total(widths) },
        { name: "occupiedHeight", valueMm: total(merged(inside.map(heights))) },
      ];
      findings.push(findingOf("K-06", elements, measures, place, [ref]));
      continue;
    }
    const freeMm = largestGap(widths, opening.widthMm);
    findings.push({
      ...findingOf(
        "K-05",
        elements,
        [{ name: "freeWidth", valueMm: freeMm }],
        place,
        [ref],
      ),
      extent: freeMm <= TOLERANCE_MM ? "whole" : "partial",
    });
  }
  return { findings, unanalyzed };
}

function placeOf(
  occupants: readonly Pick<Occupant, "placed" | "piece">[],
): Place {
  const [first] = occupants;
  if (!first) throw new Error("Resultado sem móvel.");
  return {
    point: intersectionPoint(first.placed.solid.volume, first.piece),
    roomIds: [
      ...new Set(occupants.flatMap(({ placed }) => placed.roomIds)),
    ].sort(byText),
  };
}

/** A parte recortada no vão. */
function clip(part: Piece, hole: Piece): Piece {
  const polygon = hole.sides.reduce(
    (rest, { nx, ny, max }) => clipped(rest, nx, ny, max),
    part.polygon,
  );
  return pieceOf(polygon, {
    baseMm: Math.max(part.baseMm, hole.baseMm),
    topMm: Math.min(part.topMm, hole.topMm),
  });
}

/** O trecho da largura do vão, de 0 à largura dele, que o recorte cobre. */
function alongWidth({ polygon }: Piece, { axis, fromMm }: OpeningSolid): Span {
  const positions = polygon.map(
    ({ x, y }) =>
      (x - axis.origin.x) * axis.dx + (y - axis.origin.y) * axis.dy - fromMm,
  );
  return [Math.min(...positions), Math.max(...positions)];
}

const heights = ({ baseMm, topMm }: Extent): Span => [baseMm, topMm];

/** Os trechos, unidos e em ordem. */
function merged(spans: readonly Span[]): readonly Span[] {
  const joined: [number, number][] = [];
  for (const [from, to] of spans.toSorted((a, b) => a[0] - b[0])) {
    const open = joined.at(-1);
    if (open && from <= open[1]) open[1] = Math.max(open[1], to);
    else joined.push([from, to]);
  }
  return joined;
}

const total = (spans: readonly Span[]) =>
  spans.reduce((sum, [from, to]) => sum + (to - from), 0);

/** O maior trecho contínuo de `0` a `widthMm` sem nada. */
function largestGap(spans: readonly Span[], widthMm: number): number {
  let [largest, end] = [0, 0];
  for (const [from, to] of spans) {
    largest = Math.max(largest, from - end);
    end = Math.max(end, to);
  }
  return Math.max(largest, widthMm - end);
}
