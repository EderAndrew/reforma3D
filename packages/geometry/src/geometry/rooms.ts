import { createIssue, type Issue } from "../issues.ts";
import {
  MAX_POLYGON_VERTICES,
  MAX_ROOMS,
  MIN_ROOM_AREA_MM2,
} from "../limits.ts";
import {
  areCoincident,
  distanceToSegment,
  signedArea,
} from "../math/planar.ts";
import type { Polygon } from "../math/shapes.ts";
import type { Room, Wall, WallFace } from "../project/types.ts";
import { wallsIn } from "./conflicts.ts";
import { type Contour, polygonOf, type WallGeometry } from "./contours.ts";

/**
 * Ambientes (ADR-0005, R-06). Cada um declara um conjunto de faces e é válido quando exatamente um
 * contorno interno tem essas faces. Polígono, área e perímetro vêm do contorno. Uso interno.
 */

export type RoomMeasures =
  | {
      readonly available: true;
      /** Limite interno, no sentido anti-horário. */
      readonly polygon: Polygon;
      readonly usableAreaMm2: number;
      readonly perimeterMm: number;
    }
  | { readonly available: false; readonly causes: readonly Issue[] };

export interface RoomGeometry {
  readonly roomId: string;
  /** Contorno que só este ambiente declara, ou `null`. Pode existir mesmo sem medidas. */
  readonly contour: Contour | null;
  readonly measures: RoomMeasures;
}

export interface RoomsGeometry {
  /** Na ordem de `rooms`. */
  readonly rooms: readonly RoomGeometry[];
  /** Erros dos ambientes e das paredes, sem os que `room.degenerate` substitui. */
  readonly issues: readonly Issue[];
}

/** Conclusão sobre um ambiente. */
interface Finding {
  readonly contour: Contour | null;
  /** Erros do próprio ambiente. */
  readonly found?: readonly Issue[];
  /** Erros das paredes que impedem as medidas. */
  readonly inherited?: readonly Issue[];
  /** Erros das paredes que `found` já explica. */
  readonly replaced?: readonly Issue[];
}

const keyOf = ({ wallId, side }: WallFace): string => `${side}:${wallId}`;

/** Contorno interno com as faces em forma de conjunto, para comparar. */
interface Candidate {
  readonly contour: Contour;
  readonly faces: ReadonlySet<string>;
}

/** Compara cada ambiente com cada contorno. `geometry` precisa vir das mesmas `walls`. */
export function measureRooms(
  rooms: readonly Room[],
  walls: readonly Wall[],
  geometry: WallGeometry,
): RoomsGeometry {
  // Antes das comparações (SEC-003).
  if (rooms.length > MAX_ROOMS) {
    const issue = createIssue({
      code: "limit.exceeded",
      entity: "project",
      field: "rooms",
      details: { count: rooms.length, maximum: MAX_ROOMS },
    });
    return {
      rooms: rooms.map(({ id }) => unavailable(id, null, [issue])),
      issues: [...geometry.issues, issue],
    };
  }

  const wallIds = new Set(walls.map(({ id }) => id));
  const candidates = geometry.contours
    .filter(({ isInner }) => isInner)
    .map((contour) => ({ contour, faces: facesOf(contour.faces) }));
  const matches = rooms.map((room) => {
    const declared = facesOf(room.walls);
    return candidates
      .filter(({ faces }) => areEqual(faces, declared))
      .map(({ contour }) => contour);
  });
  const overlaps = findOverlaps(rooms, matches);

  const findings = rooms.map((room, index): Finding => {
    const missing = checkReferences(room, index, wallIds);
    if (missing.length > 0) return { contour: null, found: missing };
    if (!geometry.isComplete)
      return { contour: null, inherited: geometry.issues };

    const [contour, ...others] = matches[index] ?? [];
    if (!contour) {
      const cited = new Set(room.walls.map(({ wallId }) => wallId));
      const inherited = issuesAbout(cited, geometry.issues);
      if (inherited.length > 0) return { contour: null, inherited };
      const claimed = facesOf(
        rooms.filter((other) => other !== room).flatMap((other) => other.walls),
      );
      const issue =
        explainMismatch(room, candidates, claimed) ??
        describeOpening(room, walls, geometry);
      return { contour: null, found: [issue] };
    }
    if (others.length > 0) {
      const issue = createIssue({
        code: "room.boundary_ambiguous",
        entity: "room",
        entityId: room.id,
        details: { count: others.length + 1 },
      });
      return { contour: null, found: [issue] };
    }
    const overlap = overlaps.get(contour);
    if (overlap) return { contour: null, found: [overlap] };
    return inspectContour(room.id, contour, geometry.issues);
  });
  return conclude(rooms, findings, geometry.issues);
}

const facesOf = (faces: readonly WallFace[]): ReadonlySet<string> =>
  new Set(faces.map(keyOf));

/** Contornos que mais de um ambiente declara, com um só erro cada, ligado ao menor identificador. */
function findOverlaps(
  rooms: readonly Room[],
  matches: readonly (readonly Contour[])[],
): ReadonlyMap<Contour, Issue> {
  const overlaps = new Map<Contour, Issue>();
  for (const contour of new Set(matches.flat())) {
    const roomIds = rooms
      .filter((_, index) => matches[index]?.includes(contour))
      .map(({ id }) => id)
      .sort();
    if (roomIds.length > 1)
      overlaps.set(
        contour,
        createIssue({
          code: "room.overlap",
          entity: "room",
          entityId: roomIds[0] ?? null,
          details: { roomIds },
        }),
      );
  }
  return overlaps;
}

/** Reúne as conclusões, na ordem de `rooms`. */
function conclude(
  rooms: readonly Room[],
  findings: readonly Finding[],
  wallIssues: readonly Issue[],
): RoomsGeometry {
  // Erro de parede → erro de ambiente que o explica. Vale também para os vizinhos que usam a parede.
  const replacements = new Map<Issue, Issue>();
  const explanations = findings
    .flatMap(({ found = [], replaced = [] }) =>
      found.flatMap((issue) => replaced.map((cause) => ({ issue, cause }))),
    )
    .sort((a, b) =>
      (a.issue.entityId ?? "") < (b.issue.entityId ?? "") ? -1 : 1,
    );
  for (const { issue, cause } of explanations)
    if (!replacements.has(cause)) replacements.set(cause, issue);

  return {
    rooms: rooms.map(({ id }, index) => {
      const {
        contour = null,
        found = [],
        inherited = [],
      } = findings[index] ?? {};
      const causes = new Set([
        ...found,
        ...inherited.map((issue) => replacements.get(issue) ?? issue),
      ]);
      return contour && causes.size === 0
        ? measured(id, contour)
        : unavailable(id, contour, [...causes]);
    }),
    issues: [
      ...wallIssues.filter((issue) => !replacements.has(issue)),
      ...new Set(findings.flatMap(({ found = [] }) => found)),
    ],
  };
}

const unavailable = (
  roomId: string,
  contour: Contour | null,
  causes: readonly Issue[],
): RoomGeometry => ({
  roomId,
  contour,
  measures: { available: false, causes },
});

function measured(roomId: string, contour: Contour): RoomGeometry {
  const polygon = polygonOf(contour);
  return {
    roomId,
    contour,
    measures: {
      available: true,
      polygon,
      usableAreaMm2: signedArea(polygon),
      perimeterMm: contour.edges.reduce(
        (sum, { lengthMm }) => sum + lengthMm,
        0,
      ),
    },
  };
}

const areEqual = (a: ReadonlySet<string>, b: ReadonlySet<string>): boolean =>
  a.size === b.size && without(a, b).length === 0;

/** Itens de `a` que não estão em `b`, em ordem. */
const without = (a: ReadonlySet<string>, b: ReadonlySet<string>): string[] =>
  [...a].filter((item) => !b.has(item)).sort();

const issuesAbout = (
  wallIds: ReadonlySet<string>,
  issues: readonly Issue[],
): Issue[] =>
  issues.filter((issue) => wallsIn(issue).some((id) => wallIds.has(id)));

const checkReferences = (
  { id, walls }: Room,
  roomIndex: number,
  wallIds: ReadonlySet<string>,
): Issue[] =>
  walls.flatMap(({ wallId }, index) =>
    wallIds.has(wallId)
      ? []
      : [
          createIssue({
            code: "reference.not_found",
            entity: "room",
            entityId: id,
            field: `rooms[${String(roomIndex)}].walls[${String(index)}].wallId`,
            details: { wallId },
          }),
        ],
  );

/** Confere se o contorno encontrado tem medidas que valem. */
function inspectContour(
  roomId: string,
  contour: Contour,
  wallIssues: readonly Issue[],
): Finding {
  const vertices = contour.edges.length;
  if (vertices > MAX_POLYGON_VERTICES)
    return {
      contour,
      found: [
        createIssue({
          code: "limit.exceeded",
          entity: "room",
          entityId: roomId,
          details: { count: vertices, maximum: MAX_POLYGON_VERTICES },
        }),
      ],
    };

  const inherited = issuesAbout(contour.wallIds, wallIssues);
  const areaMm2 = signedArea(polygonOf(contour));
  // As paredes do próprio contorno ficaram sem espaço entre elas: é a mesma causa (EC-22).
  const isExplained = inherited.every(
    (issue) =>
      issue.code === "wall.body_overlap" &&
      wallsIn(issue).every((id) => contour.wallIds.has(id)),
  );
  if (areaMm2 > MIN_ROOM_AREA_MM2 || !isExplained)
    return { contour, inherited };
  const wallIds = [...new Set(inherited.flatMap(wallsIn))].sort();
  return {
    contour,
    replaced: inherited,
    found: [
      createIssue({
        code: "room.degenerate",
        entity: "room",
        entityId: roomId,
        details: {
          areaMm2: Math.max(0, areaMm2),
          minimumMm2: MIN_ROOM_AREA_MM2,
          wallIds,
        },
      }),
    ],
  };
}

/**
 * Diferenças para o contorno mais parecido, ou `null` quando as faces não fecham um espaço. Fecham em
 * dois casos: todas as paredes de um contorno foram citadas, mesmo com lados trocados ou faces a mais, ou
 * todas as faces citadas já dão para um espaço fechado.
 */
function explainMismatch(
  { id, walls }: Room,
  candidates: readonly Candidate[],
  claimed: ReadonlySet<string>,
): Issue | null {
  const declared = facesOf(walls);
  const cited = new Set(walls.map(({ wallId }) => wallId));
  const isFullyCited = ({ contour }: Candidate) =>
    contour.faces.every(({ wallId }) => cited.has(wallId));
  const isOnContour = (face: string) =>
    candidates.some(({ faces }) => faces.has(face));
  if (!candidates.some(isFullyCited) && ![...declared].every(isOnContour))
    return null;

  const [best] = candidates
    .map((candidate) => {
      const missing = without(candidate.faces, declared);
      return {
        isFullyCited: isFullyCited(candidate),
        shared: candidate.faces.size - missing.length,
        missing,
        extra: without(declared, candidate.faces),
      };
    })
    .filter((item) => item.isFullyCited || item.shared > 0)
    .sort(
      (a, b) =>
        Number(b.isFullyCited) - Number(a.isFullyCited) ||
        b.shared - a.shared ||
        a.missing.length - b.missing.length ||
        (a.missing.join() < b.missing.join() ? -1 : 1),
    );
  if (!best) return null;
  // Só faltam faces, e outro ambiente já as declara: os dois estão abertos um para o outro (FR-069).
  if (best.extra.length === 0 && best.missing.some((face) => claimed.has(face)))
    return null;
  return createIssue({
    code: "room.boundary_mismatch",
    entity: "room",
    entityId: id,
    details: { missingFaces: best.missing, extraFaces: best.extra },
  });
}

/** Aponta a ponta solta mais próxima de outra parede, quando houver. A distância é até o eixo dela. */
function describeOpening(
  room: Room,
  walls: readonly Wall[],
  { junctions }: WallGeometry,
): Issue {
  const cited = new Set(room.walls.map(({ wallId }) => wallId));
  const [nearest] = walls
    .filter(({ id }) => cited.has(id))
    .flatMap(({ id, start, end }) =>
      [start.value, end.value]
        .filter(
          (point) =>
            !junctions.some((junction) => areCoincident(junction.point, point)),
        )
        .flatMap((point) =>
          walls
            .filter((other) => other.id !== id)
            .map((other) => ({
              wallId: id,
              nearestWallId: other.id,
              distanceMm: distanceToSegment(point, {
                start: other.start.value,
                end: other.end.value,
              }),
            })),
        ),
    )
    .sort(
      (a, b) =>
        a.distanceMm - b.distanceMm ||
        (a.wallId + a.nearestWallId < b.wallId + b.nearestWallId ? -1 : 1),
    );
  return createIssue({
    code: "room.boundary_open",
    entity: "room",
    entityId: room.id,
    details: { ...nearest },
  });
}
