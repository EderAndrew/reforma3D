import type { Project } from "@repo/geometry/project";

import { SPATIAL_TOLERANCE_MM as TOLERANCE_MM } from "../limits.ts";
import { facesOf, isResting, type Surfaces } from "../planar/contact.ts";
import { boxesOverlapBeyond, intersectionPoint } from "../planar/overlap.ts";
import type { Piece } from "../planar/piece.ts";
import {
  type ElementRef,
  type Finding,
  findingOf,
  type Place,
} from "../report.ts";
import type { HouseSolid } from "../solids/house-solid.ts";
import type { ObjectSolid } from "../solids/object-solid.ts";
import type { PlacedSolid } from "./pair-findings.ts";
import { relationOf } from "./pairs.ts";
import { piecesCrossed } from "./walls.ts";

interface HeightFindings {
  readonly findings: readonly Finding[];
  readonly unanalyzed: readonly ElementRef[];
}

/** Enquanto o objeto for a mesma referência, as faces não são calculadas de novo (R-10). */
const cache = new WeakMap<ObjectSolid, Surfaces>();

/** O desenho, e, sem ele, o volume, que é maior: na dúvida, o objeto não é dito solto. */
function surfacesOf(solid: ObjectSolid): Surfaces {
  const known = cache.get(solid);
  if (known) return known;
  const pieces = solid.parts ?? [solid.volume];
  const surfaces = { pieces, faces: pieces.flatMap(facesOf) };
  cache.set(solid, surfaces);
  return surfaces;
}

/**
 * K-10 e K-11 (SPEC-006, FR-042, FR-043). `hasMissing` diz que algum elemento não pôde ser representado: aí "sem nada
 * encostado" não pode ser afirmado.
 */
export function heightFindings(
  placed: readonly PlacedSolid[],
  project: Project,
  house: HouseSolid,
  hasMissing: boolean,
): HeightFindings {
  const findings: Finding[] = [];
  const unanalyzed: ElementRef[] = [];
  const roomTops = roomTopsOf(project);
  for (const { solid, roomIds } of placed) {
    const { object, volume } = solid;
    const self: ElementRef = { entity: "object", id: object.id };
    const place = (): Place => ({
      point: intersectionPoint(volume, volume),
      roomIds,
    });
    const wallTop = Math.max(
      ...roomIds.map((id) => roomTops.get(id) ?? -Infinity),
    );
    if (Number.isFinite(wallTop) && volume.topMm > wallTop + TOLERANCE_MM)
      findings.push(
        findingOf(
          "K-10",
          [self],
          [
            { name: "objectTop", valueMm: volume.topMm },
            { name: "wallTop", valueMm: wallTop },
          ],
          place(),
        ),
      );

    if (volume.baseMm <= TOLERANCE_MM) continue;
    if (isHeldByWall(solid, house) || isHeldByObject(solid, placed)) continue;
    if (hasMissing) unanalyzed.push(self);
    else
      findings.push(
        findingOf(
          "K-11",
          [self],
          [{ name: "floorDistance", valueMm: volume.baseMm }],
          place(),
        ),
      );
  }
  return { findings, unanalyzed };
}

/** O topo mais alto, em elevação global, entre as paredes que contornam cada ambiente. */
function roomTopsOf({ walls, rooms }: Project): ReadonlyMap<string, number> {
  const tops = new Map(
    walls.map(({ id, baseElevation, height }) => [
      id,
      baseElevation.value + height.value,
    ]),
  );
  return new Map(
    rooms.map((room) => [
      room.id,
      Math.max(
        ...room.walls.map(({ wallId }) => tops.get(wallId) ?? -Infinity),
      ),
    ]),
  );
}

/** Encostado em uma parede ou cruzando uma: nos dois casos não há o que dizer sobre estar solto. */
function isHeldByWall(solid: ObjectSolid, house: HouseSolid): boolean {
  const surfaces = surfacesOf(solid);
  return house.walls.some(
    (wall) =>
      isResting(surfaces, { pieces: wall.pieces, faces: wall.sides }) ||
      surfaces.pieces.some((piece) => piecesCrossed(piece, wall).length > 0),
  );
}

function isHeldByObject(
  solid: ObjectSolid,
  placed: readonly PlacedSolid[],
): boolean {
  return placed.some(({ solid: other }) => {
    if (other === solid || !isNear(solid.volume, other.volume)) return false;
    const { kind } = relationOf(solid, other);
    return (
      kind === "collision" ||
      kind === "possible-collision" ||
      isResting(surfacesOf(solid), surfacesOf(other))
    );
  });
}

/** Descarta pelas caixas, com folga, antes de olhar as faces. */
function isNear(a: Piece, b: Piece): boolean {
  return (
    Math.min(a.topMm, b.topMm) - Math.max(a.baseMm, b.baseMm) >=
      -TOLERANCE_MM && boxesOverlapBeyond(a, b, -2 * TOLERANCE_MM)
  );
}
