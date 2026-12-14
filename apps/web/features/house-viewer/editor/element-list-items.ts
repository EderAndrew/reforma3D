/**
 * O que a lista "Elementos da casa" mostra (SPEC-004, FR-020, FR-021): por ambiente, o ambiente, os lados de parede e as
 * aberturas, e depois as paredes inteiras e os lados de fora. A ordem vem do texto, e por isso não depende da ordem do
 * projeto (FR-088).
 */
import type { Analysis } from "@repo/geometry/analysis";
import type { Project } from "@repo/geometry/project";

import type { ElementNames } from "./element-names";
import type { Selection } from "./editor-store";
import { sameSelection } from "./selection";

export interface ListItem {
  readonly text: string;
  readonly selection: Selection;
}

export interface ListSection {
  readonly id: string;
  readonly title: string;
  readonly items: readonly ListItem[];
}

const byText = (a: ListItem, b: ListItem): number =>
  a.text < b.text ? -1 : a.text > b.text ? 1 : 0;

export function elementListOf(
  project: Project,
  analysis: Analysis,
  names: ElementNames,
): readonly ListSection[] {
  const openingsOf = (roomId: string): string[] =>
    analysis.openings.flatMap((opening) =>
      opening.available &&
      opening.deductions.some(
        ({ surface }) =>
          surface.space.kind === "room" && surface.space.roomId === roomId,
      )
        ? [opening.id]
        : [],
    );

  const rooms = project.rooms
    .map((room): ListSection => {
      const items: ListItem[] = [
        ...room.walls.map(({ wallId, side }): ListItem => ({
          text: names.face(wallId, side, room.id),
          selection: { kind: "face", wallId, side, roomId: room.id },
        })),
        ...openingsOf(room.id).map((openingId): ListItem => ({
          text: names.opening(openingId),
          selection: { kind: "opening", openingId },
        })),
      ].sort(byText);
      return {
        id: `room-${room.id}`,
        title: names.room(room.id),
        items: [
          {
            text: names.room(room.id),
            selection: { kind: "room", roomId: room.id },
          },
          ...items,
        ],
      };
    })
    .sort((a, b) => (a.title < b.title ? -1 : a.title > b.title ? 1 : 0));

  const walls: ListItem[] = project.walls
    .map(({ id }): ListItem => ({
      text: names.wall(id),
      selection: { kind: "wall", wallId: id },
    }))
    .sort(byText);

  // Lados que nenhum ambiente cita: o lado de fora, ou um espaço sem ambiente.
  const cited = new Set(
    project.rooms.flatMap(({ walls: faces }) =>
      faces.map(({ wallId, side }) => `${wallId}:${side}`),
    ),
  );
  const outside: ListItem[] = project.walls
    .flatMap(({ id }) =>
      (["left", "right"] as const).flatMap((side): ListItem[] =>
        analysis.surfaces.some(
          (surface) =>
            surface.wallId === id &&
            surface.side === side &&
            surface.space.kind !== "room",
        ) || !cited.has(`${id}:${side}`)
          ? [
              {
                text: names.face(id, side, null),
                selection: { kind: "face", wallId: id, side, roomId: null },
              },
            ]
          : [],
      ),
    )
    .sort(byText);

  return [
    ...rooms,
    { id: "walls", title: "Paredes inteiras", items: walls },
    ...(outside.length > 0
      ? [{ id: "outside", title: "Lados de fora", items: outside }]
      : []),
  ];
}

/** Se o elemento está no ambiente: o piso, um lado, a parede de um lado ou uma abertura dele. */
export function isInRoom(
  sections: readonly ListSection[],
  roomId: string,
  selection: Selection,
): boolean {
  const items = sections.find(({ id }) => id === `room-${roomId}`)?.items ?? [];
  return items.some(({ selection: item }) =>
    selection.kind === "wall"
      ? item.kind === "face" && item.wallId === selection.wallId
      : sameSelection(item, selection),
  );
}
