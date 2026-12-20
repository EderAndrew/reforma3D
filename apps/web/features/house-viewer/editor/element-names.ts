/**
 * Descrições dos elementos da casa (SPEC-004, R-09, FR-027, EC-09 a EC-12). Funções puras, a partir do projeto e da
 * análise. Os nomes de ambiente são texto livre, e por isso o texto evita artigos que dependam de gênero.
 *
 * Os ambientes aparecem na ordem em que estão na planta: percorrendo a parede da esquerda para a direita, ou de baixo
 * para cima, primeiro os de um lado e depois os do outro. A ordem das listas do projeto não muda nenhum texto.
 */
import type { FurnitureObject } from "@repo/furniture/object";
import type { Analysis } from "@repo/geometry/analysis";
import type { Opening, Project, WallSide } from "@repo/geometry/project";
import type { Point } from "@repo/geometry/shapes";

import type { Selection } from "./editor-store";

export interface ElementNames {
  readonly room: (roomId: string) => string;
  readonly wall: (wallId: string) => string;
  /** Só o lado, sem a parede. `roomId` `null` é o lado de fora, ou um espaço sem ambiente. */
  readonly side: (
    wallId: string,
    side: WallSide,
    roomId: string | null,
  ) => string;
  /** A parede e o lado. */
  readonly face: (
    wallId: string,
    side: WallSide,
    roomId: string | null,
  ) => string;
  readonly opening: (openingId: string) => string;
  readonly of: (selection: Selection) => string;
}

const OPENING_WORDS: Readonly<Record<Opening["type"], string>> = {
  door: "Porta",
  window: "Janela",
  passage: "Passagem",
};

const NO_ROOM = "espaço sem ambiente";

const byText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

const opposite = (side: WallSide): WallSide =>
  side === "left" ? "right" : "left";

type Surface = Analysis["surfaces"][number];

/** O que há de um lado de uma parede. */
interface Side {
  /** Na ordem em que aparecem ao longo da parede. */
  readonly roomIds: readonly string[];
  readonly hasExterior: boolean;
  readonly hasUnassigned: boolean;
}

export function elementNamesOf(
  project: Project,
  analysis: Analysis,
  objects: readonly Pick<FurnitureObject, "id" | "name">[] = [],
): ElementNames {
  const rooms = roomNamesOf(project);
  const room = (roomId: string): string => rooms.get(roomId) ?? "Ambiente";
  const wallsById = new Map(project.walls.map((wall) => [wall.id, wall]));
  const surfacesByWall = Map.groupBy(analysis.surfaces, ({ wallId }) => wallId);
  const openingsById = new Map(
    analysis.openings.map((opening) => [opening.id, opening]),
  );

  /** O sentido de leitura da parede, que não depende do ponto em que ela começa. */
  const directionOf = (wallId: string): Point & { isReversed: boolean } => {
    const wall = wallsById.get(wallId);
    if (!wall) return { x: 1, y: 0, isReversed: false };
    const x = wall.end.value.x - wall.start.value.x;
    const y = wall.end.value.y - wall.start.value.y;
    const isReversed = x < 0 || (x === 0 && y < 0);
    return isReversed ? { x: -x, y: -y, isReversed } : { x, y, isReversed };
  };

  const sideOf = (
    wallId: string,
    side: WallSide,
    surfaces: readonly Surface[],
  ): Side => {
    const { x, y } = directionOf(wallId);
    const along = ({ start, end }: Surface) =>
      (start.x + end.x) * x + (start.y + end.y) * y;
    const spaces = surfaces
      .filter((surface) => surface.side === side)
      .sort((a, b) => along(a) - along(b))
      .map(({ space }) => space);
    return {
      roomIds: [
        ...new Set(
          spaces.flatMap((space) =>
            space.kind === "room" ? [space.roomId] : [],
          ),
        ),
      ],
      hasExterior: spaces.some(({ kind }) => kind === "exterior"),
      hasUnassigned: spaces.some(({ kind }) => kind === "unassigned"),
    };
  };

  /** Os dois lados, primeiro o da esquerda de quem percorre a parede no sentido de leitura. */
  const sidesOf = (
    wallId: string,
    surfaces: readonly Surface[],
  ): readonly [Side, Side] => {
    const first = directionOf(wallId).isReversed ? "right" : "left";
    return [
      sideOf(wallId, first, surfaces),
      sideOf(wallId, opposite(first), surfaces),
    ];
  };

  const wallSide = (wallId: string, side: WallSide): Side =>
    sideOf(wallId, side, surfacesByWall.get(wallId) ?? []);

  const textOf = ({ roomIds }: Side): string =>
    roomIds.length === 0 ? NO_ROOM : roomIds.map(room).join(" / ");

  const haveSameRooms = (a: Side, b: Side): boolean =>
    a.roomIds.length > 0 &&
    a.roomIds.length === b.roomIds.length &&
    a.roomIds.every((id) => b.roomIds.includes(id));

  const baseOfWall = (wallId: string): string => {
    const [first, second] = sidesOf(wallId, surfacesByWall.get(wallId) ?? []);
    if (first.hasExterior || second.hasExterior) {
      const inside = [...new Set([...first.roomIds, ...second.roomIds])];
      return inside.length === 0
        ? "Parede externa"
        : `Parede externa (${inside.map(room).join(", ")})`;
    }
    if (haveSameRooms(first, second)) return `Divisória em ${textOf(first)}`;
    if (first.roomIds.length + second.roomIds.length === 0) return "Parede";
    return `Parede entre ${textOf(first)} e ${textOf(second)}`;
  };

  const middleOfWall = (wallId: string): Point => {
    const wall = wallsById.get(wallId);
    return wall
      ? {
          x: (wall.start.value.x + wall.end.value.x) / 2,
          y: (wall.start.value.y + wall.end.value.y) / 2,
        }
      : { x: 0, y: 0 };
  };

  const deductionsOf = (openingId: string) => {
    const found = openingsById.get(openingId);
    return found?.available ? found.deductions : [];
  };

  const baseOfOpening = ({ id, type, wallId }: Opening): string => {
    const word = OPENING_WORDS[type];
    const [first, second] = sidesOf(
      wallId,
      deductionsOf(id).map(({ surface }) => surface),
    );
    if (first.roomIds.length + second.roomIds.length === 0) return word;
    if (first.roomIds.length === 0) return `${word} em ${textOf(second)}`;
    if (second.roomIds.length === 0 || haveSameRooms(first, second))
      return `${word} em ${textOf(first)}`;
    return `${word} entre ${textOf(first)} e ${textOf(second)}`;
  };

  const middleOfOpening = ({ id, wallId }: Opening): Point => {
    const [first] = deductionsOf(id);
    return first
      ? {
          x: (first.start.x + first.end.x) / 2,
          y: (first.start.y + first.end.y) / 2,
        }
      : middleOfWall(wallId);
  };

  const walls = withoutTies(
    project.walls.map(({ id }) => ({
      id,
      base: baseOfWall(id),
      at: middleOfWall(id),
    })),
  );
  const openings = withoutTies(
    project.openings.map((opening) => ({
      id: opening.id,
      base: baseOfOpening(opening),
      at: middleOfOpening(opening),
    })),
  );

  /** Para que lado da planta o lado da parede olha. */
  const facing = (wallId: string, side: WallSide): string => {
    const { x, y, isReversed } = directionOf(wallId);
    const isLeft = (side === "left") !== isReversed;
    return positionOf(isLeft ? { x: -y, y: x } : { x: y, y: -x }, {
      x: 0,
      y: 0,
    });
  };

  const outsideText = ({ hasExterior }: Side): string =>
    hasExterior ? "lado de fora" : `lado: ${NO_ROOM}`;

  const side = (
    wallId: string,
    at: WallSide,
    roomId: string | null,
  ): string => {
    const [own, other] = [wallSide(wallId, at), wallSide(wallId, opposite(at))];
    const text = roomId === null ? outsideText(own) : `lado: ${room(roomId)}`;
    // Os dois lados com o mesmo texto, como numa divisória, ganham para onde olham na vista superior (EC-09).
    const isTied =
      roomId === null
        ? (other.hasExterior || other.hasUnassigned) &&
          outsideText(other) === text
        : other.roomIds.includes(roomId);
    return isTied ? `${text} (${facing(wallId, at)})` : text;
  };

  const wall = (wallId: string): string => walls.get(wallId) ?? "Parede";
  const face = (wallId: string, at: WallSide, roomId: string | null): string =>
    `${wall(wallId)}, ${side(wallId, at, roomId)}`;
  const opening = (openingId: string): string =>
    openings.get(openingId) ?? "Abertura";

  return {
    room,
    wall,
    side,
    face,
    opening,
    of: (selection) => {
      switch (selection.kind) {
        case "wall":
          return wall(selection.wallId);
        case "face":
          return face(selection.wallId, selection.side, selection.roomId);
        case "room":
          return room(selection.roomId);
        case "opening":
          return opening(selection.openingId);
        // O nome do objeto é dado dele, e não do projeto: vem da casa, por isso o chamador a passa (SPEC-005, T056).
        case "object":
          return (
            objects.find(({ id }) => id === selection.objectId)?.name ??
            "Objeto"
          );
      }
    },
  };
}

/** Ambientes com o mesmo nome recebem número, na ordem dos identificadores, sem repetir um nome já usado (EC-12). */
function roomNamesOf(project: Project): Map<string, string> {
  const taken = new Set(project.rooms.map(({ name }) => name));
  const names = new Map<string, string>();
  for (const [name, group] of Map.groupBy(project.rooms, (r) => r.name)) {
    const ids = group.map(({ id }) => id).sort(byText);
    const [only] = ids;
    if (only !== undefined && ids.length === 1) {
      names.set(only, name);
      continue;
    }
    let number = 1;
    for (const id of ids) {
      while (taken.has(`${name} ${String(number)}`)) number += 1;
      const numbered = `${name} ${String(number)}`;
      taken.add(numbered);
      names.set(id, numbered);
    }
  }
  return names;
}

interface Candidate {
  readonly id: string;
  readonly base: string;
  readonly at: Point;
}

/**
 * Empates recebem primeiro a posição na vista superior, em relação ao centro do grupo, e, se ainda houver, um número
 * na ordem dos identificadores.
 */
function withoutTies(candidates: readonly Candidate[]): Map<string, string> {
  const names = new Map<string, string>();
  for (const group of Map.groupBy(candidates, ({ base }) => base).values()) {
    const [only] = group;
    if (only && group.length === 1) {
      names.set(only.id, only.base);
      continue;
    }
    const centre = {
      x: group.reduce((sum, { at }) => sum + at.x, 0) / group.length,
      y: group.reduce((sum, { at }) => sum + at.y, 0) / group.length,
    };
    const placed = group.map((item) => ({
      ...item,
      text: `${item.base} (${positionOf(item.at, centre)})`,
    }));
    for (const same of Map.groupBy(placed, ({ text }) => text).values()) {
      const sorted = [...same].sort((a, b) => byText(a.id, b.id));
      sorted.forEach(({ id, text }, index) => {
        names.set(
          id,
          sorted.length === 1
            ? text
            : `${text.slice(0, -1)}, ${String(index + 1)})`,
        );
      });
    }
  }
  return names;
}

/** O Y da planta cresce para cima. */
function positionOf(point: Point, centre: Point): string {
  const [dx, dy] = [point.x - centre.x, point.y - centre.y];
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? "à direita" : "à esquerda";
  return dy > 0 ? "em cima" : "embaixo";
}
