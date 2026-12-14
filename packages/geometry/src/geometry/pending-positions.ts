import { areCoincident, isPointOnSegment } from "../math/planar.ts";
import type { Point } from "../math/shapes.ts";
import type {
  MeasurementRef,
  Project,
  VirtualBoundary,
  Wall,
} from "../project/types.ts";
import {
  attachmentsOf,
  axisSegmentOf,
  byId,
  type End,
  ENDS,
} from "./attachments.ts";

/**
 * Posições ainda não confirmadas ligadas a uma parede, para alguém rever (SPEC-004, contrato G4). Vem só do projeto:
 * gravar e ler não muda a lista, e ela não sabe que edição causou cada pendência (FR-087).
 */

export interface PendingPosition {
  readonly ref: MeasurementRef;
  /** Ponto no eixo, ou a posição de uma abertura. */
  readonly value: Point | number;
  readonly source: Wall["start"]["source"];
  /** As outras paredes do encontro, quando é a ponta de uma parede. */
  readonly sharedWith: readonly string[];
  /** Se outra parede do encontro, além da consultada, tem outra ponta pendente. */
  readonly othersPending: boolean;
}

/** Ordem: a parede, as demais, limites virtuais e aberturas, por identificador. Vazia se a parede não existe. */
export function pendingPositionsOf(
  project: Project,
  wallId: string,
): readonly PendingPosition[] {
  const attachments = attachmentsOf(project, wallId);
  if (!attachments) return [];
  const { wall, links, boundaries } = attachments;

  const wallEnd = (item: Wall, end: End): PendingPosition[] => {
    const { value, source, status } = item[end];
    if (status === "confirmed") return [];
    const meeting = project.walls
      .filter((other) => isPointOnSegment(value, axisSegmentOf(other)))
      .sort(byId);
    return [
      {
        ref: { entity: "wall", id: item.id, field: end },
        value,
        source,
        sharedWith: meeting
          .filter((other) => other !== item)
          .map(({ id }) => id),
        othersPending: meeting.some(
          (other) => other !== wall && hasOtherPendingEnd(other, value),
        ),
      },
    ];
  };
  const boundaryEnd = (item: VirtualBoundary, end: End): PendingPosition[] => {
    const { value, source, status } = item[end];
    return status === "confirmed"
      ? []
      : [
          {
            ref: { entity: "virtualBoundary", id: item.id, field: end },
            value,
            source,
            sharedWith: [],
            othersPending: false,
          },
        ];
  };

  // Contadas a partir de uma ponta ligada à parede, mesmo que a ponta já esteja confirmada.
  const hosts = new Set([
    wall.id,
    ...links
      .filter(({ ends }) => ends.includes("start"))
      .map((link) => link.wall.id),
  ]);
  return [
    ...ENDS.flatMap((end) => wallEnd(wall, end)),
    ...links.flatMap((link) =>
      link.ends.flatMap((end) => wallEnd(link.wall, end)),
    ),
    ...boundaries.flatMap(({ boundary, end }) => boundaryEnd(boundary, end)),
    ...project.openings
      .filter(
        ({ wallId: host, offset }) =>
          hosts.has(host) && offset.status !== "confirmed",
      )
      .sort(byId)
      .map(({ id, offset }): PendingPosition => ({
        ref: { entity: "opening", id, field: "offset" },
        value: offset.value,
        source: offset.source,
        sharedWith: [],
        othersPending: false,
      })),
  ];
}

const hasOtherPendingEnd = (wall: Wall, point: Point): boolean =>
  ENDS.some(
    (end) =>
      wall[end].status !== "confirmed" &&
      !areCoincident(wall[end].value, point),
  );
