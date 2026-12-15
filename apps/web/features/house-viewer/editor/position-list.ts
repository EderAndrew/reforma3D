/**
 * A lista de "Revisar posição" (SPEC-004, FR-078, FR-079, FR-086, FR-087, EC-67, EC-68, contracts/ui-editor.md §
 * Revisar). Vem só do projeto: as posições pendentes são as do Geometry Core (G4), as distâncias, as de G3 e G5, e
 * nada aqui calcula geometria (D-14). A lista não diz que operação causou cada pendência.
 */
import type { ConfirmItem } from "@repo/editor/edits";
import type { House } from "@repo/editor/house";
import { clearancesOf } from "@repo/geometry/clearances";
import { openingGapOf } from "@repo/geometry/opening-position";
import {
  type PendingPosition,
  pendingPositionsOf,
} from "@repo/geometry/pending-positions";
import type { MeasurementRef, Project } from "@repo/geometry/project";

/** Uma distância livre mostrada, de uma parede, em um ambiente. */
export interface Reading {
  readonly wallId: string;
  readonly roomId: string;
  /** `null` quando não há face paralela à vista. */
  readonly distanceMm: number | null;
  /** A parede da frente, para o texto citar. */
  readonly towardWallId: string | null;
}

export interface PositionItem {
  /** Estável entre listas, para marcar e desmarcar. */
  readonly key: string;
  readonly ref: MeasurementRef;
  /** O valor que a pessoa viu: se mudar, a confirmação é recusada inteira (D-13). */
  readonly shown: ConfirmItem["shown"];
  readonly kind: "wall-end" | "boundary-end" | "opening";
  readonly source: PendingPosition["source"];
  /** Outras paredes do encontro. Vazio quando a ponta não é compartilhada. */
  readonly meets: readonly string[];
  /** Toda ponta compartilhada começa desmarcada (FR-086). */
  readonly startsMarked: boolean;
  readonly readings: readonly Reading[];
  /** Outras paredes do encontro, e a parede da ponta, que também têm outra ponta por revisar (FR-086). */
  readonly otherPendingWallIds: readonly string[];
  /** A distância depende de uma espessura que ninguém revisou (EC-68). */
  readonly hasUnreviewedThickness: boolean;
  /** Só nas aberturas: a distância até o canto. */
  readonly gap: {
    readonly gapMm: number;
    readonly cornerWallId: string | null;
  } | null;
}

export const keyOfRef = ({ entity, id, field }: MeasurementRef): string =>
  `${entity}:${id}.${field}`;

/** As posições pendentes ligadas à parede, na ordem do Geometry Core. Vazia se a parede não existe. */
export function positionListOf(
  { project, analysis }: House,
  wallId: string,
): readonly PositionItem[] {
  const clearances = new Map<string, ReturnType<typeof clearancesOf>>();
  const clearanceOf = (id: string) => {
    const known = clearances.get(id);
    if (known) return known;
    const made = clearancesOf(project, analysis, id);
    clearances.set(id, made);
    return made;
  };
  const readingsIn = (id: string, roomIds: readonly string[]): Reading[] =>
    roomIds.flatMap((roomId) => {
      const found = clearanceOf(id).find((item) => item.roomId === roomId);
      return found
        ? [
            {
              wallId: id,
              roomId,
              distanceMm: found.opposite?.distanceMm ?? null,
              towardWallId: found.opposite?.wallId ?? null,
            },
          ]
        : [];
    });
  const roomsWith = (...walls: readonly string[]): string[] =>
    project.rooms
      .filter((room) =>
        walls.every((id) => room.walls.some((face) => face.wallId === id)),
      )
      .map(({ id }) => id);
  const isThicknessUnreviewed = (...walls: readonly (string | null)[]) =>
    walls.some(
      (id) =>
        id !== null &&
        project.walls.find((wall) => wall.id === id)?.thickness.status !==
          "confirmed",
    );

  return pendingPositionsOf(project, wallId).map((pending): PositionItem => {
    const { ref, value, source, sharedWith, othersPending } = pending;
    const base = {
      key: keyOfRef(ref),
      ref,
      shown: value,
      source,
      meets: sharedWith,
      startsMarked: sharedWith.length === 0,
      readings: [] as Reading[],
      otherPendingWallIds: [] as string[],
      hasUnreviewedThickness: false,
      gap: null,
    };
    if (ref.entity === "wall") {
      const walls = [ref.id, ...sharedWith];
      const rooms = sharedWith.length > 0 ? roomsWith(...walls) : [];
      return {
        ...base,
        kind: "wall-end",
        readings: walls.flatMap((id) => readingsIn(id, rooms)),
        otherPendingWallIds: othersPending
          ? walls.filter(
              (id) => id !== wallId && hasOtherPendingEnd(project, id, pending),
            )
          : [],
        hasUnreviewedThickness: isThicknessUnreviewed(...walls),
      };
    }
    if (ref.entity === "virtualBoundary") {
      const boundary = project.virtualBoundaries.find(
        ({ id }) => id === ref.id,
      );
      return {
        ...base,
        kind: "boundary-end",
        readings: readingsIn(wallId, boundary?.roomIds ?? []),
        hasUnreviewedThickness: isThicknessUnreviewed(wallId),
      };
    }
    const opening = project.openings.find(({ id }) => id === ref.id);
    const gap = openingGapOf(analysis, ref.id);
    return {
      ...base,
      kind: "opening",
      gap: gap && { gapMm: gap.gapMm, cornerWallId: gap.cornerWallId },
      hasUnreviewedThickness: isThicknessUnreviewed(
        opening?.wallId ?? null,
        gap?.cornerWallId ?? null,
      ),
    };
  });
}

/** A parede tem outra ponta por revisar, em outro lugar que não o encontro do item. */
function hasOtherPendingEnd(
  { walls }: Project,
  id: string,
  { value }: { readonly value: PositionItem["shown"] },
): boolean {
  const wall = walls.find((item) => item.id === id);
  if (!wall || typeof value === "number") return false;
  return [wall.start, wall.end].some(
    (end) =>
      end.status !== "confirmed" &&
      (Math.abs(end.value.x - value.x) > 1 ||
        Math.abs(end.value.y - value.y) > 1),
  );
}

/** O que a confirmação leva: só os itens marcados, cada um com o valor que foi mostrado (FR-079, D-13). */
export const confirmItemsOf = (
  items: readonly PositionItem[],
  marked: ReadonlySet<string>,
): readonly ConfirmItem[] =>
  items
    .filter(({ key }) => marked.has(key))
    .map(({ ref, shown }) => ({ ref, shown }));

/** Os itens que começam marcados (FR-086). */
export const initiallyMarked = (
  items: readonly PositionItem[],
): ReadonlySet<string> =>
  new Set(items.filter((item) => item.startsMarked).map(({ key }) => key));
