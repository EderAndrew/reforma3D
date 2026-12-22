import { SPATIAL_TOLERANCE_MM as TOLERANCE_MM } from "../limits.ts";
import {
  boxesOverlapBeyond,
  horizontalOverlap,
  overlapsBeyond,
  verticalOverlap,
} from "../planar/overlap.ts";
import type { Piece } from "../planar/piece.ts";
import type { ObjectSolid } from "../solids/object-solid.ts";

/** Relação entre dois objetos, em duas etapas: volumes e, se eles se sobrepõem, partes (SPEC-006, FR-016, R-04). */
export type Relation =
  | { readonly kind: "separate" | "contact" | "parts-clear" }
  | {
      readonly kind: "possible-collision" | "collision";
      /** O menor deslocamento horizontal que separa os dois volumes. */
      readonly separationMm: number;
      readonly sharedHeightMm: number;
    };

export function relationOf(a: ObjectSolid, b: ObjectSolid): Relation {
  const volumes = closeness(a.volume, b.volume);
  if (volumes !== "overlap") return { kind: volumes };
  if (a.parts === null || b.parts === null)
    return { kind: "possible-collision", ...measured(a, b) };
  switch (closest(a.parts, b.parts)) {
    case "overlap":
      return { kind: "collision", ...measured(a, b) };
    case "contact":
      return { kind: "contact" };
    case "separate":
      return { kind: "parts-clear" };
  }
}

function measured({ volume: a }: ObjectSolid, { volume: b }: ObjectSolid) {
  return {
    separationMm: horizontalOverlap(a, b),
    sharedHeightMm: verticalOverlap(a, b),
  };
}

type Closeness = "separate" | "contact" | "overlap";

/** A leitura do FR-020. O valor exato da tolerância é contato. */
function closeness(a: Piece, b: Piece): Closeness {
  const vertical = verticalOverlap(a, b);
  if (vertical < -TOLERANCE_MM) return "separate";
  if (vertical > TOLERANCE_MM && overlapsBeyond(a, b, TOLERANCE_MM))
    return "overlap";
  return mayTouch(a, b) && horizontalOverlap(a, b) >= -TOLERANCE_MM
    ? "contact"
    : "separate";
}

/** Descarta pela caixa, com folga: quem decide é a medida. */
function mayTouch(a: Piece, b: Piece): boolean {
  return boxesOverlapBeyond(a, b, -2 * TOLERANCE_MM);
}

/** A relação mais próxima entre as partes, parando na primeira que se sobrepõe. */
function closest(a: readonly Piece[], b: readonly Piece[]): Closeness {
  let found: Closeness = "separate";
  for (const one of a)
    for (const two of b) {
      const relation = closeness(one, two);
      if (relation === "overlap") return relation;
      if (relation === "contact") found = relation;
    }
  return found;
}

/**
 * A "Regra do tapete" (P-24): o tapete está no chão, o outro não é tapete e passa do topo dele. A sobreposição das
 * partes já foi conferida por quem chama.
 */
export function restsOnRug(rug: ObjectSolid, other: ObjectSolid): boolean {
  return (
    rug.object.type === "rug" &&
    other.object.type !== "rug" &&
    rug.volume.baseMm <= TOLERANCE_MM &&
    other.volume.topMm > rug.volume.topMm + TOLERANCE_MM
  );
}
