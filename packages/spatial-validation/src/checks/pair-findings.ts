import { intersectionPoint } from "../planar/overlap.ts";
import {
  byText,
  type ElementRef,
  type Finding,
  findingOf,
  type Place,
} from "../report.ts";
import type { ObjectSolid } from "../solids/object-solid.ts";
import { relationOf, restsOnRug } from "./pairs.ts";

/** Um objeto e os ambientes que ele ocupa. */
export interface PlacedSolid {
  readonly solid: ObjectSolid;
  readonly roomIds: readonly string[];
}

interface PairFindings {
  readonly findings: readonly Finding[];
  readonly unanalyzed: readonly ElementRef[];
}

/** K-01, K-02 e K-03: cada par de objetos uma vez, na ordem da identidade (SPEC-006, FR-030 a FR-037). */
export function pairFindings(placed: readonly PlacedSolid[]): PairFindings {
  const ordered = placed.toSorted((a, b) =>
    byText(a.solid.object.id, b.solid.object.id),
  );
  const findings: Finding[] = [];
  const unanalyzed: ElementRef[] = [];
  for (const [i, a] of ordered.entries())
    for (const b of ordered.slice(i + 1)) {
      const finding = findingBetween(a, b);
      if (finding === null) continue;
      findings.push(finding);
      if (finding.category === "K-02")
        for (const { solid } of [a, b])
          if (solid.parts === null) unanalyzed.push(refOf(solid));
    }
  return { findings, unanalyzed };
}

function findingBetween(a: PlacedSolid, b: PlacedSolid): Finding | null {
  const relation = relationOf(a.solid, b.solid);
  switch (relation.kind) {
    case "separate":
    case "contact":
    case "parts-clear":
      return null;
    case "possible-collision":
      return findingOf("K-02", refsOf(a, b), [], placeOf(a, b));
    case "collision":
      if (restsOnRug(a.solid, b.solid))
        return findingOf("K-03", refsOf(a, b), [], placeOf(a, b));
      if (restsOnRug(b.solid, a.solid))
        return findingOf("K-03", refsOf(b, a), [], placeOf(a, b));
      return findingOf(
        "K-01",
        refsOf(a, b),
        [
          { name: "separation", valueMm: relation.separationMm },
          { name: "sharedHeight", valueMm: relation.sharedHeightMm },
        ],
        placeOf(a, b),
      );
  }
}

const refOf = ({ object }: ObjectSolid): ElementRef => ({
  entity: "object",
  id: object.id,
});

const refsOf = (a: PlacedSolid, b: PlacedSolid) => [
  refOf(a.solid),
  refOf(b.solid),
];

function placeOf(a: PlacedSolid, b: PlacedSolid): Place {
  return {
    point: intersectionPoint(a.solid.volume, b.solid.volume),
    roomIds: [...new Set([...a.roomIds, ...b.roomIds])].sort(byText),
  };
}
