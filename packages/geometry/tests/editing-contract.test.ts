import { describe, expect, it } from "vitest";
import { analyzeProject } from "@repo/geometry/analysis";
import { type Clearance, clearancesOf } from "@repo/geometry/clearances";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { ISSUE_CODES } from "@repo/geometry/issues";
import {
  type FixedReason,
  type MoveRefusal,
  type MoveSide,
  moveWall,
  type MoveWallResult,
  type WallMove,
  wallMoveOf,
  type WallMoveRequest,
} from "@repo/geometry/move-wall";
import { changedOpeningLinks } from "@repo/geometry/opening-links";
import {
  offsetForGap,
  type OpeningGap,
  openingGapOf,
} from "@repo/geometry/opening-position";
import {
  type PendingPosition,
  pendingPositionsOf,
} from "@repo/geometry/pending-positions";
import type { EntityRef, MeasurementRef } from "@repo/geometry/project";
import { validateProject } from "@repo/geometry/validation";

/**
 * O que a edição usa, só pelo nome do pacote, como um consumidor (SPEC-004). Contrato:
 * specs/004-interactive-residential-editor/contracts/geometry-extension.md.
 */

const frozen = <Value>(value: Value): Value => {
  if (typeof value === "object" && value !== null) {
    Object.values(value).forEach(frozen);
    Object.freeze(value);
  }
  return value;
};

const project = frozen(structuredClone(referenceHouse.project));
const analysis = frozen(analyzeProject(project));
const move = { wallId: "middle", side: "right", distanceMm: 100 } as const;

describe("extensões G1 a G5", () => {
  it("os tipos do contrato existem", () => {
    type Contract = [
      ...[WallMove, MoveSide, FixedReason, WallMoveRequest, MoveWallResult],
      ...[MoveRefusal, Clearance, PendingPosition, OpeningGap],
      ...[EntityRef, MeasurementRef],
    ];
    expect<Contract["length"]>(11).toBe(11);
  });

  it("não alteram a entrada, repetem o resultado e devolvem só dados", () => {
    for (const run of [
      () => wallMoveOf(project, "middle"),
      () => moveWall(project, move),
      () => moveWall(project, { ...move, distanceMm: 5000 }),
      () => clearancesOf(project, analysis, "south"),
      () => pendingPositionsOf(project, "middle"),
      () => openingGapOf(analysis, "bath-door"),
      () => offsetForGap(project, analysis, "bath-door", 400),
      () => changedOpeningLinks(analysis, analysis),
    ]) {
      const result = run();
      expect(run()).toEqual(result);
      expect(structuredClone(result)).toEqual(result);
    }
  });

  it("o candidato passa pela validação completa, e as ligações continuam", () => {
    const result = moveWall(project, move);
    const validated = validateProject(result.ok ? result.project : null);
    expect(validated.ok).toBe(true);
    if (validated.ok)
      expect(
        changedOpeningLinks(analysis, analyzeProject(validated.value)),
      ).toEqual([]);
  });

  it("uma recusa não é um erro de projeto: a lista de códigos não mudou", () => {
    const result = moveWall(project, { ...move, distanceMm: 5000 });
    expect(result.ok).toBe(false);
    expect(ISSUE_CODES.map(String)).not.toContain(
      result.ok ? "" : result.reason,
    );
  });
});
