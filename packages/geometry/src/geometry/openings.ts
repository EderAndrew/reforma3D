import { createIssue, type Issue } from "../issues.ts";
import {
  COINCIDENCE_TOLERANCE_MM,
  COMPUTATION_EPSILON_MM,
  MAX_OPENING_SIZE_MM,
  MAX_OPENINGS,
} from "../limits.ts";
import { dot, subtract } from "../math/planar.ts";
import type { Point, Segment } from "../math/shapes.ts";
import type {
  DraftOpening,
  DraftWall,
  Opening,
  WallPlan,
  WallSide,
} from "../project/types.ts";
import { wallsIn } from "./conflicts.ts";
import type { WallGeometry } from "./contours.ts";
import { findUnknown, hasKnownPlan, isKnownOpening } from "./known.ts";
import { isAboutElevation, referenceLengthMm } from "./walls.ts";

/**
 * Regras das aberturas (R-07). `offset` vai do início da parede à borda mais próxima, no eixo, e a
 * abertura atravessa as duas faces. Uso interno.
 */

/** Trecho ao longo do eixo, medido a partir do início da parede. */
export interface Interval {
  readonly from: number;
  readonly to: number;
}

/**
 * Confere as aberturas. `wallIssues` são os erros de cada parede (`checkWalls`), e `geometry` é o percurso
 * das faces antes do corte pelos limites virtuais: um limite que encosta no vão não o obstrui (EC-41).
 * Um erro não gera outros em cascata: uma abertura com medida inválida ou desconhecida, ou em parede com erro,
 * não passa pelas regras geométricas. Se a altura da parede é desconhecida, só falta a regra vertical.
 */
export function checkOpenings(
  openings: readonly DraftOpening[],
  walls: readonly DraftWall[],
  virtualBoundaryIds: ReadonlySet<string>,
  wallIssues: readonly Issue[],
  geometry: WallGeometry,
): Issue[] {
  // Antes de qualquer comparação entre pares (SEC-003).
  if (openings.length > MAX_OPENINGS)
    return [
      createIssue({
        code: "limit.exceeded",
        entity: "project",
        field: "openings",
        details: { count: openings.length, maximum: MAX_OPENINGS },
      }),
    ];

  const wallsById = new Map(walls.map((wall) => [wall.id, wall]));
  // Sem altura ou base conhecida, o restante ainda pode ser conferido, para não dar como só incompleto um
  // projeto com outro erro.
  const wallsWithIssues = new Set(
    wallIssues
      .filter(
        (issue) =>
          issue.code !== "measurement.unknown" || !isAboutElevation(issue),
      )
      .flatMap(wallsIn),
  );
  const conflicting = new Set(geometry.issues.flatMap(wallsIn));
  const issues: Issue[] = [];
  const placed: Opening[] = [];

  openings.forEach((opening, index) => {
    const wall = wallsById.get(opening.wallId);
    // As medidas não dependem da parede: os dois problemas são informados.
    const own = [
      ...checkMeasures(opening, index),
      ...(wall ? [] : [missingWall(opening, index, virtualBoundaryIds)]),
    ];
    issues.push(...own);
    if (!wall || own.length > 0 || !isKnownOpening(opening)) return;
    placed.push(opening);
    if (wallsWithIssues.has(wall.id) || !hasKnownPlan(wall)) return;
    const outside = checkBounds(opening, wall, wall.height.value);
    issues.push(...outside);
    if (
      outside.some(({ details }) => details.direction === "horizontal") ||
      !geometry.isComplete ||
      conflicting.has(wall.id)
    )
      return;
    issues.push(...checkJunctions(opening, wall, geometry));
  });

  return [...issues, ...findOverlaps(placed)];
}

/** Uma parede inexistente, ou um limite virtual no lugar dela (EC-40). */
function missingWall(
  { id, wallId }: DraftOpening,
  index: number,
  virtualBoundaryIds: ReadonlySet<string>,
): Issue {
  const field = `openings[${String(index)}].wallId`;
  return virtualBoundaryIds.has(wallId)
    ? createIssue({
        code: "opening.virtual_boundary_host",
        entity: "opening",
        entityId: id,
        field,
        details: { virtualBoundaryId: wallId },
      })
    : createIssue({
        code: "reference.not_found",
        entity: "opening",
        entityId: id,
        field,
        details: { wallId },
      });
}

/** Nível semântico: cada medida sozinha. */
function checkMeasures(opening: DraftOpening, index: number): Issue[] {
  const { id, type, offset, width, height, elevation } = opening;
  const path = `openings[${String(index)}]`;
  const at = (field: string) => `${path}.${field}.value`;
  const issues = findUnknown("opening", id, path, {
    offset,
    width,
    height,
    elevation,
  });
  for (const field of ["width", "height"] as const) {
    const valueMm = opening[field].value;
    if (valueMm === null || (valueMm > 0 && valueMm <= MAX_OPENING_SIZE_MM))
      continue;
    issues.push(
      createIssue({
        code: "opening.invalid_size",
        entity: "opening",
        entityId: id,
        field: at(field),
        details: { valueMm, maximumMm: MAX_OPENING_SIZE_MM },
      }),
    );
  }
  const offsetMm = offset.value;
  if (offsetMm !== null && offsetMm < 0)
    issues.push(
      createIssue({
        code: "opening.invalid_offset",
        entity: "opening",
        entityId: id,
        field: at("offset"),
        details: { valueMm: offsetMm },
      }),
    );
  const elevationMm = elevation.value;
  if (elevationMm === null) return issues;
  // Porta e passagem ficam no piso, sem correção (FR-077). A elevação negativa delas cai aqui também.
  if (type !== "window" && Math.abs(elevationMm) > COMPUTATION_EPSILON_MM)
    issues.push(
      createIssue({
        code: "opening.elevation_not_zero",
        entity: "opening",
        entityId: id,
        field: at("elevation"),
        details: { valueMm: elevationMm, type },
      }),
    );
  if (type === "window" && elevationMm < -COMPUTATION_EPSILON_MM)
    issues.push(
      createIssue({
        code: "opening.invalid_elevation",
        entity: "opening",
        entityId: id,
        field: at("elevation"),
        details: { valueMm: elevationMm },
      }),
    );
  return issues;
}

/** Comprimento do eixo e altura da parede, quando é conhecida. Tocar o limite é válido (EC-23, EC-53). */
function checkBounds(
  opening: Opening,
  wall: WallPlan,
  heightMm: number | null,
): Issue[] {
  const limits = [
    {
      direction: "horizontal",
      limitMm: referenceLengthMm(wall),
      reachedMm: opening.offset.value + opening.width.value,
    },
    {
      direction: "vertical",
      limitMm: heightMm ?? Infinity,
      reachedMm: opening.elevation.value + opening.height.value,
    },
  ];
  return limits
    .filter(
      ({ limitMm, reachedMm }) => reachedMm > limitMm + COMPUTATION_EPSILON_MM,
    )
    .map((details) =>
      createIssue({
        code: "opening.out_of_bounds",
        entity: "opening",
        entityId: opening.id,
        details,
      }),
    );
}

/**
 * O vão precisa caber em um trecho de cada face, entre junções. A junção ocupa o espaço entre os trechos,
 * mesmo dentro do comprimento da parede (EC-26). Tocar a junção é válido (EC-25).
 */
function checkJunctions(
  opening: Opening,
  wall: WallPlan,
  geometry: WallGeometry,
): Issue[] {
  const span = {
    from: opening.offset.value,
    to: opening.offset.value + opening.width.value,
  };
  const along = alongAxisOf(wall);
  const blocked = (["left", "right"] as const).flatMap((side) =>
    uncovered(span, facesAlong(wall.id, side, geometry, along)),
  );
  if (blocked.length === 0) return [];
  const junctions = geometry.junctions
    .filter(({ wallIds }) => wallIds.includes(wall.id))
    .map(({ point, wallIds }) => ({ at: along(point), wallIds }));
  const wallIds = new Set(
    blocked.flatMap((piece) => {
      const nearest = junctions.reduce<(typeof junctions)[number] | null>(
        (best, junction) =>
          !best || distanceTo(piece, junction.at) < distanceTo(piece, best.at)
            ? junction
            : best,
        null,
      );
      return nearest?.wallIds.filter((id) => id !== wall.id) ?? [];
    }),
  );
  return [
    createIssue({
      code: "opening.junction_conflict",
      entity: "opening",
      entityId: opening.id,
      details: { wallIds: [...wallIds].sort() },
    }),
  ];
}

/** Posição de um ponto projetado no eixo, a partir do início. */
export function alongAxisOf({
  start,
  end,
}: WallPlan): (point: Point) => number {
  const axis = subtract(end.value, start.value);
  const length = Math.hypot(axis.x, axis.y);
  return (point) => dot(subtract(point, start.value), axis) / length;
}

/** Trechos de uma face, projetados no eixo, em ordem. */
function facesAlong(
  wallId: string,
  side: WallSide,
  { contours }: WallGeometry,
  along: (point: Point) => number,
): Interval[] {
  return contours
    .flatMap(({ edges }) => edges)
    .filter((edge) => edge.wallId === wallId && edge.side === side)
    .map((edge) => spanAlong(edge, along))
    .sort((a, b) => a.from - b.from);
}

/** Um trecho projetado no eixo, em qualquer sentido. */
export function spanAlong(
  { start, end }: Segment,
  along: (point: Point) => number,
): Interval {
  const [from, to] = [along(start), along(end)];
  return { from: Math.min(from, to), to: Math.max(from, to) };
}

/**
 * Partes do vão fora de todos os trechos da face. Uma parte de até 1 mm é toque na junção, e não conta
 * (EC-25). Vazio quando o vão cabe na face.
 */
function uncovered(span: Interval, faces: readonly Interval[]): Interval[] {
  const pieces: Interval[] = [];
  let cursor = span.from;
  for (const { from, to } of faces) {
    if (from >= span.to) break;
    if (from > cursor) pieces.push({ from: cursor, to: from });
    cursor = Math.max(cursor, to);
  }
  if (cursor < span.to) pieces.push({ from: cursor, to: span.to });
  return pieces.filter(({ from, to }) => to - from > COINCIDENCE_TOLERANCE_MM);
}

const distanceTo = ({ from, to }: Interval, at: number): number =>
  at < from ? from - at : at > to ? at - to : 0;

/**
 * Duas aberturas na mesma parede se sobrepõem quando os vãos se cruzam na horizontal e na vertical ao
 * mesmo tempo (FR-074). Tocar-se é válido (EC-24).
 */
function findOverlaps(openings: readonly Opening[]): Issue[] {
  const sorted = [...openings].sort((a, b) => (a.id < b.id ? -1 : 1));
  const issues: Issue[] = [];
  sorted.forEach((one, index) => {
    for (const other of sorted.slice(index + 1)) {
      if (one.wallId !== other.wallId) continue;
      if (!crosses(horizontalOf(one), horizontalOf(other))) continue;
      if (!crosses(verticalOf(one), verticalOf(other))) continue;
      issues.push(
        createIssue({
          code: "opening.overlap",
          entity: "opening",
          entityId: one.id,
          details: { openingIds: [one.id, other.id] },
        }),
      );
    }
  });
  return issues;
}

export const horizontalOf = ({ offset, width }: Opening): Interval => ({
  from: offset.value,
  to: offset.value + width.value,
});

const verticalOf = ({ elevation, height }: Opening): Interval => ({
  from: elevation.value,
  to: elevation.value + height.value,
});

const crosses = (a: Interval, b: Interval): boolean =>
  Math.min(a.to, b.to) - Math.max(a.from, b.from) > COMPUTATION_EPSILON_MM;
