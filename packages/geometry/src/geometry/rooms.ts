import { createIssue, type Issue } from "../issues.ts";
import {
  MAX_POLYGON_VERTICES,
  MAX_ROOMS,
  MIN_ROOM_AREA_MM2,
} from "../limits.ts";
import {
  areCoincident,
  distanceToSegment,
  locatePoint,
  signedArea,
} from "../math/planar.ts";
import type { Polygon } from "../math/shapes.ts";
import type { DraftWall, Room, WallFace } from "../project/types.ts";
import { wallsIn } from "./conflicts.ts";
import { type Contour, polygonOf, type WallGeometry } from "./contours.ts";
import { hasKnownPlan } from "./known.ts";
import type { BoundaryStatus } from "./virtual-boundaries.ts";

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
      /** Total: `wallPerimeterMm` + `virtualPerimeterMm`. */
      readonly perimeterMm: number;
      readonly wallPerimeterMm: number;
      readonly virtualPerimeterMm: number;
    }
  | { readonly available: false; readonly causes: readonly Issue[] };

export interface RoomGeometry {
  readonly roomId: string;
  /** Contorno que só este ambiente declara, ou `null`. Pode existir mesmo sem medidas. */
  readonly contour: Contour | null;
  readonly measures: RoomMeasures;
}

export type BoundaryMeasures = { readonly id: string } & (
  | { readonly available: true; readonly lengthMm: number }
  | { readonly available: false; readonly causes: readonly Issue[] }
);

export interface RoomsGeometry {
  /** Na ordem de `rooms`. */
  readonly rooms: readonly RoomGeometry[];
  /** Na ordem dos limites recebidos. */
  readonly boundaries: readonly BoundaryMeasures[];
  /** Contorno de um grupo isolado → o contorno interno que o contém. */
  readonly containers: ReadonlyMap<Contour, Contour>;
  /** Erros dos ambientes e das paredes, sem os que `room.degenerate` substitui. */
  readonly issues: readonly Issue[];
  /** Erro de parede retirado de `issues` → o `room.degenerate` que o explica. */
  readonly replacements: ReadonlyMap<Issue, Issue>;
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
const virtualKeyOf = (id: string): string => `virtual:${id}`;

/** Faces e limites virtuais do contorno. */
const keysOf = ({ faces, virtualBoundaryIds }: Contour): ReadonlySet<string> =>
  new Set([...faces.map(keyOf), ...[...virtualBoundaryIds].map(virtualKeyOf)]);

/** Contorno interno com as referências em forma de conjunto, para comparar. */
interface Candidate {
  readonly contour: Contour;
  /** Faces e limites virtuais. */
  readonly faces: ReadonlySet<string>;
  /** Com as referências dos grupos isolados dentro dele, que o ambiente também pode citar. */
  readonly withHoles: ReadonlySet<string>;
  readonly wallFaces: ReadonlySet<string>;
  readonly wallFacesWithHoles: ReadonlySet<string>;
}

/** Contorno de cada ambiente. `isExact` é falso quando só as faces de parede coincidem. */
interface Assignment {
  readonly exact: readonly Contour[];
  readonly contour: Contour | null;
  readonly isExact: boolean;
}

/**
 * Compara cada ambiente com cada contorno. `geometry` precisa vir das mesmas `walls`, já cortada pelos
 * limites virtuais de `boundaries`.
 */
export function measureRooms(
  rooms: readonly Room[],
  walls: readonly DraftWall[],
  geometry: WallGeometry,
  boundaries: readonly BoundaryStatus[] = [],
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
      boundaries: boundaries.map(({ id, causes }) => ({
        id,
        available: false,
        causes: causes.length > 0 ? causes : [issue],
      })),
      containers: new Map(),
      issues: [...geometry.issues, issue],
      replacements: new Map(),
    };
  }

  const wallIds = new Set(walls.map(({ id }) => id));
  const containers = findContainers(geometry.contours);
  const holesOf = new Map<Contour, Contour[]>();
  for (const [hole, container] of containers)
    holesOf.set(container, [...(holesOf.get(container) ?? []), hole]);
  const candidates = geometry.contours
    .filter(({ isInner }) => isInner)
    .map((contour): Candidate => {
      const holes = holesOf.get(contour) ?? [];
      const wallFaces = facesOf(contour.faces);
      return {
        contour,
        faces: keysOf(contour),
        withHoles: new Set([contour, ...holes].flatMap((c) => [...keysOf(c)])),
        wallFaces,
        wallFacesWithHoles: new Set(
          [contour, ...holes].flatMap(({ faces }) => faces.map(keyOf)),
        ),
      };
    });

  // Os limites virtuais de um ambiente são os que o citam (data-model.md).
  const citing = new Map<string, string[]>();
  for (const { id, roomIds } of boundaries)
    for (const roomId of new Set(roomIds))
      citing.set(roomId, [...(citing.get(roomId) ?? []), virtualKeyOf(id)]);
  const declaredOf = (room: Room): ReadonlySet<string> =>
    new Set([...room.walls.map(keyOf), ...(citing.get(room.id) ?? [])]);

  const assignments = rooms.map((room): Assignment => {
    const declared = declaredOf(room);
    const exact = candidates
      .filter(
        ({ faces, withHoles }) =>
          areEqual(faces, declared) || areEqual(withHoles, declared),
      )
      .map(({ contour }) => contour);
    if (exact.length > 0)
      return {
        exact,
        contour: exact.length === 1 ? (exact[0] ?? null) : null,
        isExact: true,
      };
    // Só as paredes coincidem: serve para achar o limite virtual errado, e nunca para medir.
    const wallFaces = facesOf(room.walls);
    const similar = candidates.filter(
      (candidate) =>
        areEqual(candidate.wallFaces, wallFaces) ||
        areEqual(candidate.wallFacesWithHoles, wallFaces),
    );
    return {
      exact,
      contour: similar.length === 1 ? (similar[0]?.contour ?? null) : null,
      isExact: false,
    };
  });
  const overlaps = findOverlaps(
    rooms,
    assignments.map(({ contour }) => (contour ? [contour] : [])),
  );

  const {
    measures: boundaryMeasures,
    blamed,
    mismatches,
  } = matchBoundaries(boundaries, rooms, assignments, containers, geometry);

  const findings = rooms.map((room, index): Finding => {
    const missing = checkReferences(room, index, wallIds);
    if (missing.length > 0) return { contour: null, found: missing };
    if (!geometry.isComplete)
      return { contour: null, inherited: geometry.issues };
    // O erro do limite virtual já explica o ambiente.
    const blame = blamed.get(room.id);
    if (blame) return { contour: null, inherited: [...new Set(blame)] };

    const {
      exact: [, ...others],
      contour,
      isExact,
    } = assignments[index] ?? { exact: [], contour: null, isExact: false };
    if (others.length > 0) {
      const issue = createIssue({
        code: "room.boundary_ambiguous",
        entity: "room",
        entityId: room.id,
        details: { count: others.length + 1 },
      });
      return { contour: null, found: [issue] };
    }
    const overlap = contour && overlaps.get(contour);
    if (overlap) return { contour: null, found: [overlap] };
    if (!contour || !isExact) {
      const cited = new Set(room.walls.map(({ wallId }) => wallId));
      const inherited = issuesAbout(cited, geometry.issues);
      if (inherited.length > 0) return { contour: null, inherited };
      const claimed = facesOf(
        rooms.filter((other) => other !== room).flatMap((other) => other.walls),
      );
      // Um contorno que outro ambiente já ocupa por inteiro não é deste.
      const free = candidates.filter(
        (candidate) =>
          !assignments.some(
            (other, otherIndex) =>
              otherIndex !== index &&
              other.isExact &&
              other.contour === candidate.contour,
          ),
      );
      const issue =
        explainMismatch(room, declaredOf(room), free, claimed) ??
        describeOpening(room, walls, geometry);
      return { contour: null, found: [issue] };
    }
    const holes = holesOf.get(contour) ?? [];
    if (holes.length > 0) {
      // Um grupo com parede errada já tem o erro dela, que basta como causa.
      const broken = holes.flatMap(({ isReliable, wallIds }) =>
        isReliable ? [] : [...wallIds],
      );
      return {
        contour,
        found: holes
          .filter(({ isReliable }) => isReliable)
          .map((hole) => holeIssue(room.id, hole)),
        inherited: issuesAbout(new Set(broken), geometry.issues),
      };
    }
    return inspectContour(room.id, contour, geometry.issues);
  });
  const concluded = conclude(rooms, findings, geometry.issues);
  return {
    ...concluded,
    boundaries: boundaryMeasures,
    containers,
    issues: [...concluded.issues, ...mismatches],
  };
}

/** Grupo de paredes ou de limites isolado dentro de um ambiente (FR-058, EC-20). */
const holeIssue = (roomId: string, hole: Contour): Issue =>
  createIssue({
    code: "room.hole_unsupported",
    entity: "room",
    entityId: roomId,
    details: {
      wallIds: [...hole.wallIds].sort(),
      virtualBoundaryIds: [...hole.virtualBoundaryIds].sort(),
    },
  });

/**
 * Contorno externo de um grupo isolado → o menor contorno interno que o contém. O(contornos² ×
 * vértices), mas quase todos os contornos são internos.
 */
function findContainers(
  contours: readonly Contour[],
): ReadonlyMap<Contour, Contour> {
  const inner = contours
    .filter(({ isInner }) => isInner)
    .map((contour) => {
      const polygon = polygonOf(contour);
      return { contour, polygon, areaMm2: signedArea(polygon) };
    });
  const containers = new Map<Contour, Contour>();
  for (const hole of contours) {
    if (hole.isInner) continue;
    const points = polygonOf(hole);
    const [container] = inner
      .filter(({ polygon }) => {
        // Um grupo encostado na face tem pontos no limite, mas nenhum fora.
        const locations = points.map((point) => locatePoint(point, polygon));
        return locations.includes("inside") && !locations.includes("outside");
      })
      .sort((a, b) => a.areaMm2 - b.areaMm2);
    if (container) containers.set(hole, container.contour);
  }
  return containers;
}

/**
 * Confere se cada limite separa os dois ambientes que cita (FR-068). Um lado é o ambiente do contorno,
 * o exterior ou desconhecido, quando nenhum ou mais de um ambiente corresponde a ele: nesse caso, o erro
 * já está no ambiente, e o limite não é culpado.
 */
function matchBoundaries(
  boundaries: readonly BoundaryStatus[],
  rooms: readonly Room[],
  assignments: readonly Assignment[],
  containers: ReadonlyMap<Contour, Contour>,
  { contours, issues }: WallGeometry,
): {
  measures: BoundaryMeasures[];
  blamed: ReadonlyMap<string, Issue[]>;
  mismatches: Issue[];
} {
  const roomsOn = new Map<Contour, string[]>();
  assignments.forEach(({ contour }, index) => {
    const id = rooms[index]?.id;
    if (contour && id !== undefined)
      roomsOn.set(contour, [...(roomsOn.get(contour) ?? []), id]);
  });
  /** `null` é o exterior, e `undefined`, desconhecido. */
  const sideOf = (contour: Contour): string | null | undefined => {
    const space = containers.get(contour) ?? contour;
    if (!space.isInner) return null;
    const ids = roomsOn.get(space) ?? [];
    return ids.length === 1 ? ids[0] : undefined;
  };

  const blamed = new Map<string, Issue[]>();
  const mismatches: Issue[] = [];
  const measures = boundaries.map(
    ({ id, roomIds, causes, isCut, lengthMm }): BoundaryMeasures => {
      const sides = contours.filter(({ virtualBoundaryIds }) =>
        virtualBoundaryIds.has(id),
      );
      const known = sides.map(sideOf);
      const adjacentRoomIds = [
        ...new Set(known.filter((side) => typeof side === "string")),
      ].sort();
      let found = causes;
      if (isCut && found.length === 0) {
        const expected = [...new Set(roomIds)].sort();
        const isKnown = !known.includes(undefined);
        if (
          sides.length < 2 ||
          (isKnown && expected.join("\n") !== adjacentRoomIds.join("\n"))
        ) {
          const issue = createIssue({
            code: "virtual_boundary.room_mismatch",
            entity: "virtualBoundary",
            entityId: id,
            details: { roomIds: expected, adjacentRoomIds },
          });
          mismatches.push(issue);
          found = [issue];
        } else {
          const crossed = new Set(
            sides
              .filter(({ isReliable }) => !isReliable)
              .flatMap(({ wallIds }) => [...wallIds]),
          );
          found = issuesAbout(crossed, issues);
        }
      }
      if (found.length === 0) return { id, available: true, lengthMm };
      for (const roomId of new Set([...roomIds, ...adjacentRoomIds]))
        blamed.set(roomId, [...(blamed.get(roomId) ?? []), ...found]);
      return { id, available: false, causes: found };
    },
  );
  return { measures, blamed, mismatches };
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
): Pick<RoomsGeometry, "rooms" | "issues" | "replacements"> {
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
    replacements,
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
  const sumOf = (isVirtual: boolean) =>
    contour.edges
      .filter(({ kind }) => (kind === "virtual") === isVirtual)
      .reduce((sum, { lengthMm }) => sum + lengthMm, 0);
  const wallPerimeterMm = sumOf(false);
  const virtualPerimeterMm = sumOf(true);
  return {
    roomId,
    contour,
    measures: {
      available: true,
      polygon,
      usableAreaMm2: signedArea(polygon),
      perimeterMm: wallPerimeterMm + virtualPerimeterMm,
      wallPerimeterMm,
      virtualPerimeterMm,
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

/** Erros das paredes, como aparecem na lista final: o do ambiente sem espaço substitui os delas. */
export const explainedIssues = (
  wallIds: ReadonlySet<string>,
  { issues }: WallGeometry,
  { replacements }: RoomsGeometry,
): Issue[] =>
  issuesAbout(wallIds, issues).map((issue) => replacements.get(issue) ?? issue);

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
  declared: ReadonlySet<string>,
  candidates: readonly Candidate[],
  claimed: ReadonlySet<string>,
): Issue | null {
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
  walls: readonly DraftWall[],
  { junctions }: WallGeometry,
): Issue {
  const cited = new Set(room.walls.map(({ wallId }) => wallId));
  const placed = walls.filter(hasKnownPlan);
  const [nearest] = placed
    .filter(({ id }) => cited.has(id))
    .flatMap(({ id, start, end }) =>
      [start.value, end.value]
        .filter(
          (point) =>
            !junctions.some((junction) => areCoincident(junction.point, point)),
        )
        .flatMap((point) =>
          placed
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
