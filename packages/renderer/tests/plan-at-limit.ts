import { MAX_OPENINGS, MAX_ROOMS, MAX_WALLS } from "@repo/geometry/limits";
import type {
  Opening,
  OpeningType,
  Project,
  Room,
  VirtualBoundary,
  Wall,
  WallSide,
} from "@repo/geometry/project";

/**
 * Projetos válidos nos limites do Geometry Core, para testes e medições (SEC-002, FR-152). Plantas sintéticas, em
 * mm: não representam uma casa.
 */

const range = (length: number) => Array.from({ length }, (_, index) => index);

const confirmed = <Value>(value: Value) =>
  ({ value, source: "user", status: "confirmed" }) as const;

type XY = readonly [x: number, y: number];

const wall = (
  id: string,
  [x1, y1]: XY,
  [x2, y2]: XY,
  thicknessMm = 150,
): Wall => ({
  id,
  start: confirmed({ x: x1, y: y1 }),
  end: confirmed({ x: x2, y: y2 }),
  thickness: confirmed(thicknessMm),
  height: confirmed(2700),
  baseElevation: confirmed(0),
});

const room = (
  id: string,
  { left, right }: Record<WallSide, readonly string[]>,
): Room => ({
  id,
  name: "Parte",
  walls: [
    ...left.map((wallId) => ({ wallId, side: "left" as const })),
    ...right.map((wallId) => ({ wallId, side: "right" as const })),
  ],
});

const project = (
  id: string,
  parts: Partial<
    Pick<Project, "walls" | "rooms" | "openings" | "virtualBoundaries">
  >,
): Project => ({
  schemaVersion: 1,
  kind: "project",
  id,
  name: "Planta no limite",
  unit: "mm",
  walls: [],
  rooms: [],
  openings: [],
  virtualBoundaries: [],
  dimensions: [],
  ...parts,
});

const [ROWS, COLUMNS, SIZE_MM] = [9, 10, 3000];

const OPENING_TYPES: readonly OpeningType[] = ["window", "door", "passage"];

/**
 * A mesma planta da medição da SPEC-002: 9 × 10 espaços de 3,00 m, com uma parede por lado e uma divisória, somam
 * 200 paredes com uma abertura cada. Os 25 primeiros espaços, divididos por limites virtuais que caem sobre as
 * aberturas dos lados, formam 50 ambientes. `types` se repete ao longo das paredes.
 */
export function planAtLimit(
  types: readonly OpeningType[] = OPENING_TYPES,
): Project {
  const name = (kind: string, row: number, column: number) =>
    `${kind}-${String(row)}-${String(column)}`;
  const horizontal = range(ROWS + 1).flatMap((row) =>
    range(COLUMNS).map((column) =>
      wall(
        name("h", row, column),
        [column * SIZE_MM, row * SIZE_MM],
        [(column + 1) * SIZE_MM, row * SIZE_MM],
      ),
    ),
  );
  const vertical = range(ROWS).flatMap((row) =>
    range(COLUMNS + 1).map((column) =>
      wall(
        name("v", row, column),
        [column * SIZE_MM, row * SIZE_MM],
        [column * SIZE_MM, (row + 1) * SIZE_MM],
      ),
    ),
  );
  // Sai do meio da parede de cima do último espaço.
  const partitionX = (COLUMNS - 0.5) * SIZE_MM;
  const partition = wall(
    "partition",
    [partitionX, ROWS * SIZE_MM],
    [partitionX, (ROWS - 0.5) * SIZE_MM],
    100,
  );
  const walls = [...horizontal, ...vertical, partition];

  const split = range(MAX_ROOMS / 2).map((index) => {
    const [row, column] = [Math.floor(index / COLUMNS), index % COLUMNS];
    const [down, up] = [name("down", row, column), name("up", row, column)];
    const y = (row + 0.5) * SIZE_MM;
    const east = name("v", row, column + 1);
    const west = name("v", row, column);
    const boundary: VirtualBoundary = {
      id: name("split", row, column),
      start: confirmed({ x: column * SIZE_MM, y }),
      end: confirmed({ x: (column + 1) * SIZE_MM, y }),
      roomIds: [down, up],
    };
    return {
      boundary,
      rooms: [
        room(down, { left: [name("h", row, column), east], right: [west] }),
        room(up, { left: [east], right: [name("h", row + 1, column), west] }),
      ],
    };
  });

  const openings = walls.map(({ id }, index): Opening => {
    const type = types[index % types.length] ?? "window";
    const isWindow = type === "window";
    return {
      id: `o-${id}`,
      type,
      wallId: id,
      // A última parede de cima já encontra a divisória no meio.
      offset: confirmed(id === name("h", ROWS, COLUMNS - 1) ? 200 : 1000),
      width: confirmed(id === "partition" ? 400 : 900),
      height: confirmed(isWindow ? 1200 : 2100),
      elevation: confirmed(isWindow ? 900 : 0),
    };
  });

  return project("plan-at-limit", {
    walls,
    rooms: split.flatMap(({ rooms }) => rooms),
    openings,
    virtualBoundaries: split.map(({ boundary }) => boundary),
  });
}

/** Grade de 25 × 40 paredes, com 1.000 cruzamentos, o máximo aceito. Sem ambientes nem vãos. */
export const gridAtJunctionLimit = (): Project =>
  project("grid-at-limit", {
    walls: [
      ...range(25).map((row) =>
        wall(`h${String(row)}`, [-500, row * 1000], [39_500, row * 1000], 100),
      ),
      ...range(40).map((column) =>
        wall(
          `v${String(column)}`,
          [column * 1000, -500],
          [column * 1000, 24_500],
          100,
        ),
      ),
    ],
  });

/** Uma só sala de 1.000 vértices, o máximo aceito: um pente de 124 barras sobre um poste. */
export function combAtVertexLimit(): Project {
  const bars = range(124).map((index) => {
    const y = 500 + index * 25;
    return wall(`bar${String(index)}`, [1500, y], [2500, y], 10);
  });
  const inside = ["post", ...bars.map(({ id }) => id)];
  return project("comb-at-limit", {
    walls: [
      wall("south", [0, 0], [4000, 0], 100),
      wall("east", [4000, 0], [4000, 4000], 100),
      wall("north", [4000, 4000], [0, 4000], 100),
      wall("west", [0, 4000], [0, 0], 100),
      wall("post", [2000, 0], [2000, 3800], 10),
      ...bars,
    ],
    rooms: [
      room("comb", {
        left: ["south", "east", "north", "west", ...inside],
        right: inside,
      }),
    ],
  });
}

/** Paredes quase no mesmo lugar, feitas para a conferência ser lenta: recusadas (SPEC-002, etapa 002.9). */
export const hostileFan = (): Project =>
  project("hostile-fan", {
    walls: range(MAX_WALLS).map((index) => {
      const angle = (2 * Math.PI * index) / MAX_WALLS;
      return wall(
        `w${String(index)}`,
        [0, 0],
        [5000 * Math.cos(angle), 5000 * Math.sin(angle)],
        100,
      );
    }),
  });

/** Quantidades que a planta no limite precisa ter. */
export const LIMIT_COUNTS = {
  walls: MAX_WALLS,
  rooms: MAX_ROOMS,
  openings: MAX_OPENINGS,
};
