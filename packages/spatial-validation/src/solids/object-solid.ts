import { frameOf, type ObjectFrame } from "@repo/furniture/frame";
import type { FurnitureObject } from "@repo/furniture/object";
import { type Primitive, type Shape, shapeOf } from "@repo/furniture/shapes";
import type { Point, Polygon } from "@repo/geometry/shapes";
import { facesOf, type Surfaces } from "../planar/contact.ts";
import { type Piece, pieceOf } from "../planar/piece.ts";

/** Um objeto na posição da casa: o volume e as partes que geram o desenho (SPEC-006, FR-010 a FR-015). */
export interface ObjectSolid {
  readonly object: FurnitureObject;
  readonly volume: Piece;
  /** `null` quando a forma não pôde ser lida: só o volume é conhecido (FR-035). */
  readonly parts: readonly Piece[] | null;
}

/** Enquanto o objeto for a mesma referência, nada é calculado de novo (R-10). */
const cache = new WeakMap<FurnitureObject, ObjectSolid | null>();

/** `null` quando nem o volume pôde ser calculado (FR-181). */
export function objectSolid(object: FurnitureObject): ObjectSolid | null {
  const known = cache.get(object);
  if (known !== undefined) return known;
  const solid = build(object);
  cache.set(object, solid);
  return solid;
}

function build(object: FurnitureObject): ObjectSolid | null {
  const frame = frameOf(object);
  const volume = pieceOf(
    frame.corners.map(([x, y]) => ({ x, y })),
    frame,
  );
  return isSound(volume)
    ? { object, volume, parts: partsOf(object, frame) }
    : null;
}

function partsOf(
  object: FurnitureObject,
  frame: ObjectFrame,
): readonly Piece[] | null {
  const shape = shapeOrNull(object);
  if (shape === null || shape.length === 0) return null;
  const { xMm, yMm } = object.position;
  const { right, front } = frame;
  // Na forma, `y` cresce para trás (contracts/furniture-api.md § Formas).
  const placed = (x: number, y: number): Point => ({
    x: xMm + right[0] * x - front[0] * y,
    y: yMm + right[1] * x - front[1] * y,
  });
  const parts = shape.map((primitive) =>
    pieceOf(
      outlineOf(primitive).map(({ x, y }) => placed(x, y)),
      {
        baseMm: frame.baseMm + primitive.min[2],
        topMm: frame.baseMm + primitive.max[2],
      },
    ),
  );
  return parts.every(isSound) ? parts : null;
}

/** Uma forma que falha não pode derrubar a análise dos outros objetos (FR-181). */
function shapeOrNull(object: FurnitureObject): Shape | null {
  try {
    return shapeOf(object);
  } catch {
    return null;
  }
}

/** Os mesmos 16 lados do desenho, que tocam a caixa nos quatro eixos. */
const RING_SIDES = 16;
const RING: Polygon = Array.from({ length: RING_SIDES }, (_, k) => {
  const angle = (2 * Math.PI * k) / RING_SIDES;
  // Exatos nos quatro pontos em que o prisma toca a caixa.
  return k % (RING_SIDES / 4) === 0
    ? { x: Math.round(Math.cos(angle)), y: Math.round(Math.sin(angle)) }
    : { x: Math.cos(angle), y: Math.sin(angle) };
});

function outlineOf({ kind, min, max }: Primitive): Polygon {
  if (kind === "box")
    return [
      { x: min[0], y: min[1] },
      { x: max[0], y: min[1] },
      { x: max[0], y: max[1] },
      { x: min[0], y: max[1] },
    ];
  const [cx, cy] = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2];
  const [rx, ry] = [(max[0] - min[0]) / 2, (max[1] - min[1]) / 2];
  return RING.map(({ x, y }) => ({ x: cx + rx * x, y: cy + ry * y }));
}

/** Só números finitos, com largura, profundidade e altura. */
function isSound({ box, baseMm, topMm }: Piece): boolean {
  return (
    Object.values(box).every(Number.isFinite) &&
    Number.isFinite(baseMm) &&
    Number.isFinite(topMm) &&
    topMm > baseMm &&
    box.maxX > box.minX &&
    box.maxY > box.minY
  );
}

/** Enquanto o objeto for a mesma referência, as faces não são calculadas de novo (R-10). */
const surfaces = new WeakMap<ObjectSolid, Surfaces>();

/** O desenho, e, sem ele, o volume, que é maior: na dúvida, o objeto não é dito solto. */
export function surfacesOf(solid: ObjectSolid): Surfaces {
  const known = surfaces.get(solid);
  if (known) return known;
  const pieces = solid.parts ?? [solid.volume];
  const made = { pieces, faces: pieces.flatMap(facesOf) };
  surfaces.set(solid, made);
  return made;
}
