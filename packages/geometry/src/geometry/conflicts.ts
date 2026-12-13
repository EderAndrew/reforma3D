import { createIssue, type Issue, type IssueCode } from "../issues.ts";

/** Paredes citadas em um erro registrado por `WallConflicts`. */
export function wallsIn({ entityId, details }: Issue): string[] {
  const { wallIds = [], otherWallId } = details;
  return [entityId, otherWallId, wallIds]
    .flat()
    .filter((id) => typeof id === "string");
}

/**
 * Problemas entre paredes. Duas paredes têm só um erro entre si, o primeiro registrado: os seguintes
 * seriam consequência dele. Uso interno.
 */
export class WallConflicts {
  readonly #issues: Issue[] = [];
  /** Parede → paredes com que ela já tem erro. */
  readonly #conflicting = new Map<string, Set<string>>();

  get issues(): readonly Issue[] {
    return this.#issues;
  }

  /** Um problema entre duas ou mais paredes. O erro aponta para o menor identificador. */
  add(
    code: IssueCode,
    walls: Iterable<string>,
    details: Readonly<Record<string, number>> = {},
  ): void {
    const wallIds = [...new Set(walls)].sort();
    if (!this.#claim(wallIds)) return;
    this.#issues.push(
      createIssue({
        code,
        entity: "wall",
        entityId: wallIds[0] ?? null,
        details: { wallIds, ...details },
      }),
    );
  }

  /** A ponta de `wallId` quase encontra `otherWallId`. */
  addMisaligned(wallId: string, otherWallId: string, distanceMm: number): void {
    if (!this.#claim([wallId, otherWallId])) return;
    this.#issues.push(
      createIssue({
        code: "junction.misaligned",
        entity: "wall",
        entityId: wallId,
        details: { otherWallId, distanceMm },
      }),
    );
  }

  involves(wallId: string): boolean {
    return this.#conflicting.has(wallId);
  }

  hasBetween(wallId: string, otherWallId: string): boolean {
    return this.#conflicting.get(wallId)?.has(otherWallId) ?? false;
  }

  /** Falso quando todos os pares já têm erro, ou quando não há duas paredes. */
  #claim(wallIds: readonly string[]): boolean {
    const isKnown = wallIds.every((a) =>
      wallIds.every((b) => a === b || this.hasBetween(a, b)),
    );
    if (isKnown) return false;
    for (const wallId of wallIds) {
      const others = this.#conflicting.get(wallId) ?? new Set();
      for (const other of wallIds) if (other !== wallId) others.add(other);
      this.#conflicting.set(wallId, others);
    }
    return true;
  }
}
