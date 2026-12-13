import { createIssue, type Issue, type IssueCode } from "../issues.ts";
import {
  COINCIDENCE_TOLERANCE_MM,
  COMPUTATION_EPSILON_MM,
  MAX_VIRTUAL_BOUNDARIES,
  MIN_VIRTUAL_BOUNDARY_LENGTH_MM,
} from "../limits.ts";
import {
  areCoincident,
  distanceBetween,
  distanceToSegment,
  farthestPair,
  isPointOnSegment,
  relateSegments,
} from "../math/planar.ts";
import type { Point, Segment, SegmentRelation } from "../math/shapes.ts";
import type { DraftVirtualBoundary, DraftWall } from "../project/types.ts";
import type { WallGeometry } from "./contours.ts";
import {
  type Cut,
  findFreeStretch,
  type FreeStretch,
  lengthOfCut,
} from "./cuts.ts";
import { findUnknown, hasKnownPlan } from "./known.ts";

/**
 * Regras dos limites virtuais (FR-066 a FR-068) e preparação do corte. A correspondência com os ambientes
 * depende dos contornos já cortados e fica em `rooms.ts`. Uso interno.
 */

export interface BoundaryStatus {
  readonly id: string;
  readonly roomIds: readonly string[];
  /** Erros do próprio limite, ou herdados. Vazio quando ele entrou no corte sem erro. */
  readonly causes: readonly Issue[];
  /** Entrou no corte. Um erro de ambiente não o impede, para os vizinhos ainda serem conhecidos. */
  readonly isCut: boolean;
  /** Só a parte fora das paredes. Zero quando não entrou no corte. */
  readonly lengthMm: number;
}

export interface BoundaryCheck {
  readonly cuts: readonly Cut[];
  /** Na ordem da entrada. */
  readonly boundaries: readonly BoundaryStatus[];
  /** Erros novos. Os herdados já estão em outra lista. */
  readonly issues: readonly Issue[];
}

/** Relação entre dois limites → erro. As demais são aceitas. */
const PAIR_CODES: Partial<Record<SegmentRelation["kind"], IssueCode>> = {
  coincident: "virtual_boundary.duplicate",
  overlap: "virtual_boundary.overlaps_virtual",
  crossing: "virtual_boundary.crossing",
  // A ponta no meio de outro limite faria dele a divisa de três ambientes (EC-37).
  "endpoint-on-segment": "virtual_boundary.crossing",
};

const ENDS = ["start", "end"] as const;
type End = (typeof ENDS)[number];

/** Ponta que não toca parede: só outro limite virtual pode encontrá-la. */
interface LooseEnd {
  readonly index: number;
  readonly end: End;
  readonly point: Point;
}

/** `geometry` precisa vir das mesmas `walls`, ainda sem corte. */
export function checkVirtualBoundaries(
  boundaries: readonly DraftVirtualBoundary[],
  roomIds: ReadonlySet<string>,
  walls: readonly DraftWall[],
  geometry: WallGeometry,
): BoundaryCheck {
  const withCauses = (
    causesOf: (index: number) => readonly Issue[],
  ): BoundaryStatus[] =>
    boundaries.map(({ id, roomIds: cited }, index) => ({
      id,
      roomIds: cited,
      causes: causesOf(index),
      isCut: false,
      lengthMm: 0,
    }));
  // Antes das comparações (SEC-003).
  if (boundaries.length > MAX_VIRTUAL_BOUNDARIES) {
    const issue = createIssue({
      code: "limit.exceeded",
      entity: "project",
      field: "virtualBoundaries",
      details: { count: boundaries.length, maximum: MAX_VIRTUAL_BOUNDARIES },
    });
    return { cuts: [], boundaries: withCauses(() => [issue]), issues: [issue] };
  }

  /** `undefined` quando falta um dos pontos. */
  const lines = boundaries.map(({ start, end }): Segment | undefined =>
    start.value && end.value
      ? { start: start.value, end: end.value }
      : undefined,
  );
  const causes: Issue[][] = boundaries.map(() => []);
  const blocked = new Set<number>();
  const issues: Issue[] = [];
  const report = (indexes: readonly number[], issue: Issue, block = true) => {
    issues.push(issue);
    for (const index of indexes) {
      causes[index]?.push(issue);
      if (block) blocked.add(index);
    }
  };
  const target = (index: number) => ({
    entity: "virtualBoundary" as const,
    entityId: boundaries[index]?.id ?? null,
  });

  const unknowns: Issue[] = [];
  boundaries.forEach(({ id, start, end, roomIds: cited }, index) => {
    const path = `virtualBoundaries[${String(index)}]`;
    for (const issue of findUnknown("virtualBoundary", id, path, {
      start,
      end,
    })) {
      unknowns.push(issue);
      report([index], issue);
    }
    const line = lines[index];
    const lengthMm = line && distanceBetween(line.start, line.end);
    if (lengthMm !== undefined && lengthMm < MIN_VIRTUAL_BOUNDARY_LENGTH_MM)
      report(
        [index],
        createIssue({
          code: "virtual_boundary.zero_length",
          ...target(index),
          details: { lengthMm, minimumMm: MIN_VIRTUAL_BOUNDARY_LENGTH_MM },
        }),
      );
    const field = `${path}.roomIds`;
    if (cited[0] === cited[1])
      report(
        [index],
        createIssue({
          code: "virtual_boundary.same_room",
          ...target(index),
          field,
          details: { roomId: cited[0] },
        }),
        false,
      );
    cited.forEach((roomId, position) => {
      if (!roomIds.has(roomId))
        report(
          [index],
          createIssue({
            code: "reference.not_found",
            ...target(index),
            field: `${field}[${String(position)}]`,
            details: { roomId },
          }),
          false,
        );
    });
  });

  // Limites com comprimento, comparados entre si.
  const sized = lines.flatMap((_, index) =>
    blocked.has(index) ? [] : [index],
  );
  for (const [position, a] of sized.entries())
    for (const b of sized.slice(position + 1)) {
      const lineA = lines[a];
      const lineB = lines[b];
      if (!lineA || !lineB) continue;
      const code = PAIR_CODES[relateSegments(lineA, lineB).kind];
      if (!code) continue;
      const virtualBoundaryIds = idsOf(boundaries, [a, b]);
      report(
        [a, b],
        createIssue({
          code,
          entity: "virtualBoundary",
          entityId: virtualBoundaryIds[0] ?? null,
          details: { virtualBoundaryIds },
        }),
      );
    }

  // Daqui em diante, tudo depende das paredes. Os erros próprios de cada limite já foram informados.
  if (!geometry.isComplete)
    return {
      cuts: [],
      boundaries: withCauses((index) => [
        ...new Set([...(causes[index] ?? []), ...geometry.issues]),
      ]),
      issues,
    };

  // Cada limite com as paredes.
  const axes = walls.filter(hasKnownPlan).map(({ id, start, end }) => ({
    id,
    start: start.value,
    end: end.value,
  }));
  const stretches = new Map<number, FreeStretch>();
  for (const index of sized) {
    const line = lines[index];
    if (!line || blocked.has(index)) continue;
    const others = sized.flatMap((other) =>
      other === index ? [] : [lines[other] ?? line],
    );
    for (const end of ENDS) {
      const point = line[end];
      const isHeld = [...axes, ...others].some((segment) =>
        isPointOnSegment(point, segment),
      );
      if (isHeld) continue;
      // A ponta pode encontrar um limite cuja posição ainda falta: não dá para dizer que está solta.
      if (unknowns.length > 0) {
        causes[index]?.push(...unknowns);
        blocked.add(index);
        continue;
      }
      const [nearest] = axes
        .map(({ id, ...axis }) => ({
          nearestWallId: id,
          distanceMm: distanceToSegment(point, axis),
        }))
        .sort(
          (m, n) =>
            m.distanceMm - n.distanceMm ||
            (m.nearestWallId < n.nearestWallId ? -1 : 1),
        );
      report(
        [index],
        createIssue({
          code: "virtual_boundary.dangling",
          ...target(index),
          field: `virtualBoundaries[${String(index)}].${end}`,
          details: { ...nearest },
        }),
      );
    }
    const result = findFreeStretch(line, geometry.contours);
    if (result.kind === "free") stretches.set(index, result.stretch);
    else
      report(
        [index],
        createIssue({
          code:
            result.kind === "buried"
              ? "virtual_boundary.overlaps_wall"
              : "virtual_boundary.crossing",
          ...target(index),
          details: { wallIds: [result.nearest.edge.wallId ?? ""] },
        }),
      );
  }

  // Pontas soltas que se encontram. Todas precisam coincidir entre si (R-03).
  const loose = [...stretches].flatMap(([index, stretch]) =>
    blocked.has(index)
      ? []
      : ENDS.flatMap((end): LooseEnd[] => {
          const point = lines[index]?.[end];
          return stretch[end] === null && point ? [{ index, end, point }] : [];
        }),
  );
  const groups = groupLooseEnds(loose);
  for (const group of groups) {
    const { lengthMm } = farthestPair(group.map(({ point }) => point));
    if (lengthMm <= COINCIDENCE_TOLERANCE_MM + COMPUTATION_EPSILON_MM) continue;
    const indexes = [...new Set(group.map(({ index }) => index))];
    const virtualBoundaryIds = idsOf(boundaries, indexes);
    report(
      indexes,
      createIssue({
        code: "junction.ambiguous",
        entity: "virtualBoundary",
        entityId: virtualBoundaryIds[0] ?? null,
        details: { virtualBoundaryIds },
      }),
    );
  }

  // Uma ponta que só encontrava limites recusados fica solta: herda o erro deles, sem erro novo.
  for (let changed = true; changed;) {
    changed = false;
    for (const group of groups) {
      const alive = group.filter(({ index }) => !blocked.has(index));
      if (alive.length !== 1) continue;
      const [{ index, point } = { index: -1, point: { x: 0, y: 0 } }] = alive;
      const inherited = sized.flatMap((other) => {
        const line = lines[other];
        return other !== index && line && isPointOnSegment(point, line)
          ? (causes[other] ?? [])
          : [];
      });
      if (inherited.length === 0) continue;
      for (const issue of new Set(inherited)) causes[index]?.push(issue);
      blocked.add(index);
      changed = true;
    }
  }

  const representatives = new Map<string, Point>();
  for (const group of groups) {
    const [first] = group.toSorted(
      (a, b) => a.point.x - b.point.x || a.point.y - b.point.y,
    );
    if (first)
      for (const { index, end } of group)
        representatives.set(`${String(index)}:${end}`, first.point);
  }
  const cuts = new Map<number, Cut>();
  for (const [index, stretch] of stretches) {
    if (blocked.has(index)) continue;
    const endOf = (end: End) =>
      stretch[end] ??
      representatives.get(`${String(index)}:${end}`) ??
      lines[index]?.[end] ?? { x: 0, y: 0 };
    cuts.set(index, {
      virtualBoundaryId: boundaries[index]?.id ?? "",
      start: endOf("start"),
      end: endOf("end"),
    });
  }

  return {
    cuts: [...cuts.values()],
    boundaries: boundaries.map(({ id, roomIds: cited }, index) => {
      const cut = cuts.get(index);
      return {
        id,
        roomIds: cited,
        causes: [...new Set(causes[index])],
        isCut: cut !== undefined,
        lengthMm: cut ? lengthOfCut(cut) : 0,
      };
    }),
    issues,
  };
}

const idsOf = (
  boundaries: readonly DraftVirtualBoundary[],
  indexes: readonly number[],
): string[] => indexes.map((index) => boundaries[index]?.id ?? "").sort();

/** Une as pontas a até 1 mm, em cadeia. */
function groupLooseEnds(ends: readonly LooseEnd[]): LooseEnd[][] {
  let groups: LooseEnd[][] = [];
  for (const end of ends) {
    const near = groups.filter((group) =>
      group.some(({ point }) => areCoincident(point, end.point)),
    );
    groups = [
      ...groups.filter((group) => !near.includes(group)),
      [...near.flat(), end],
    ];
  }
  return groups;
}
