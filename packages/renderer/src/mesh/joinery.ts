import type { Wall } from "@repo/geometry/project";
import type { Point } from "@repo/geometry/shapes";
import { type SceneOrigin, toScene } from "../coordinates.ts";
import { FRAME_DEPTH_MM, FRAME_WIDTH_MM, MIN_FRAME_MM } from "../limits.ts";
import { originOf, type WallOpening } from "./opening.ts";
import type { PartSource, Triangle } from "./part-mesh.ts";
import { verticalQuad } from "./wall-face.ts";

/**
 * Molduras e vidros esquemáticos (FR-064, FR-066, FR-067, R-07). Ficam dentro do vão e da espessura da parede, não
 * mudam nenhuma medida e não sugerem folha, sentido de abertura nem produto. A passagem não tem nenhum.
 *
 * Cada moldura é um sólido fechado. As costas dela encostam nas superfícies do vão, viradas para o lado oposto: só
 * uma das duas fica de frente para a câmera, e as costas aparecem quando o vão vizinho encosta ou o topo é aberto.
 */

/** A moldura não passa desta fração do menor lado do vão (R-07). */
const MAX_FRAME_RATIO = 1 / 6;

export interface Joinery {
  readonly frame: PartSource | null;
  readonly glass: PartSource | null;
}

export function joineryParts(
  wall: Wall,
  opening: WallOpening,
  origin: SceneOrigin,
): Joinery {
  const none: Joinery = { frame: null, glass: null };
  if (opening.type === "passage") return none;

  const plan = planOf(wall);
  const { bottomMm, topMm } = opening;
  // Num vão cortado pela junção, as faces podem diferir em até 1 mm: vale o trecho livre nas duas.
  const fromMm = Math.max(
    plan.offsetOf(opening.from.left),
    plan.offsetOf(opening.from.right),
  );
  const toMm = Math.min(
    plan.offsetOf(opening.to.left),
    plan.offsetOf(opening.to.right),
  );
  const widthMm = Math.min(
    FRAME_WIDTH_MM,
    Math.min(toMm - fromMm, topMm - bottomMm) * MAX_FRAME_RATIO,
  );
  // O vidro só existe dentro de uma moldura (R-07, EC-45).
  if (widthMm < MIN_FRAME_MM) return none;

  const isWindow = opening.type === "window";
  const inner = {
    fromMm: fromMm + widthMm,
    toMm: toMm - widthMm,
    bottomMm: isWindow ? bottomMm + widthMm : bottomMm,
    topMm: topMm - widthMm,
  };
  const half = Math.min(FRAME_DEPTH_MM, wall.thickness.value) / 2;
  const identity = originOf(wall.id, opening);

  /** Plano paralelo à parede, visto de `sideMm` para fora. */
  const front = (
    [a, b]: readonly [number, number],
    [low, high]: readonly [number, number],
    sideMm: number,
  ) =>
    sideMm > 0
      ? verticalQuad(plan.at(b, sideMm), plan.at(a, sideMm), low, high, origin)
      : verticalQuad(plan.at(a, sideMm), plan.at(b, sideMm), low, high, origin);
  /** Plano transversal, visto do fim (`1`) ou do início (`-1`) da parede. */
  const across = (
    offsetMm: number,
    [low, high]: readonly [number, number],
    sense: 1 | -1,
  ) =>
    verticalQuad(
      plan.at(offsetMm, -half * sense),
      plan.at(offsetMm, half * sense),
      low,
      high,
      origin,
    );
  const flat = (
    [a, b]: readonly [number, number],
    elevationMm: number,
    facing: "up" | "down",
  ): Triangle[] => {
    const at = (offsetMm: number, sideMm: number) =>
      toScene({ ...plan.at(offsetMm, sideMm), z: elevationMm }, origin);
    const [p, q, r, s] = [at(a, -half), at(b, -half), at(b, half), at(a, half)];
    return facing === "up"
      ? [
          [p, q, r],
          [p, r, s],
        ]
      : [
          [p, r, q],
          [p, s, r],
        ];
  };

  const opened = [inner.fromMm, inner.toMm] as const;
  const full = [bottomMm, topMm] as const;
  const free = [inner.bottomMm, inner.topMm] as const;
  return {
    frame: {
      role: "frame",
      origin: identity,
      triangles: [
        ...[half, -half].flatMap((sideMm) => [
          ...front([fromMm, inner.fromMm], full, sideMm),
          ...front([inner.toMm, toMm], full, sideMm),
          ...front(opened, [inner.topMm, topMm], sideMm),
          ...(isWindow
            ? front(opened, [bottomMm, inner.bottomMm], sideMm)
            : []),
        ]),
        ...across(fromMm, full, -1),
        ...across(toMm, full, 1),
        ...across(inner.fromMm, free, 1),
        ...across(inner.toMm, free, -1),
        ...flat([fromMm, toMm], topMm, "up"),
        ...flat(opened, inner.topMm, "down"),
        ...(isWindow
          ? [
              ...flat(opened, inner.bottomMm, "up"),
              ...flat([fromMm, toMm], bottomMm, "down"),
            ]
          : [
              ...flat([fromMm, inner.fromMm], bottomMm, "down"),
              ...flat([inner.toMm, toMm], bottomMm, "down"),
            ]),
      ],
    },
    glass: isWindow
      ? { role: "glass", origin: identity, triangles: front(opened, free, 0) }
      : null,
  };
}

/** Posições ao longo do eixo da parede e para os lados dele: positivo à esquerda. */
function planOf({ start, end }: Wall) {
  const { x, y } = start.value;
  const [dx, dy] = [end.value.x - x, end.value.y - y];
  const lengthMm = Math.hypot(dx, dy);
  const unit = { x: dx / lengthMm, y: dy / lengthMm };
  return {
    at: (offsetMm: number, sideMm: number): Point => ({
      x: x + unit.x * offsetMm - unit.y * sideMm,
      y: y + unit.y * offsetMm + unit.x * sideMm,
    }),
    offsetOf: (point: Point): number =>
      (point.x - x) * unit.x + (point.y - y) * unit.y,
  };
}
