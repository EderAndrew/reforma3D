import type {
  Opening,
  Project,
  Room,
  VirtualBoundary,
  Wall,
} from "@repo/geometry/project";

/** As três casas pesadas do benchmark (SPEC-006, contracts/fixtures.md § K: K3, K4 e K5). */

const confirmed = <Value>(value: Value) =>
  ({ value, source: "user", status: "confirmed" }) as const;

const range = (length: number) => Array.from({ length }, (_, i) => i);

const wall = (
  id: string,
  [x1, y1]: readonly [number, number],
  [x2, y2]: readonly [number, number],
  thicknessMm: number,
): Wall => ({
  id,
  start: confirmed({ x: x1, y: y1 }),
  end: confirmed({ x: x2, y: y2 }),
  thickness: confirmed(thicknessMm),
  height: confirmed(2700),
  baseElevation: confirmed(0),
});

const passage = (
  wallId: string,
  offsetMm: number,
  widthMm: number,
): Opening => ({
  id: `o-${wallId}`,
  type: "passage",
  wallId,
  offset: confirmed(offsetMm),
  width: confirmed(widthMm),
  height: confirmed(2100),
  elevation: confirmed(0),
});

const house = (
  id: string,
  walls: readonly Wall[],
  openings: readonly Opening[] = [],
  rooms: readonly Room[] = [],
  virtualBoundaries: readonly VirtualBoundary[] = [],
): Project => ({
  schemaVersion: 1,
  kind: "project",
  id,
  name: id,
  unit: "mm",
  walls,
  rooms,
  openings,
  virtualBoundaries,
  dimensions: [],
});

/**
 * K3: 9 × 10 espaços de 3 m, com uma parede por lado e uma divisória (200 paredes), uma passagem em cada uma e 50
 * ambientes. É a planta no limite do benchmark do Geometry Core, sem as cotas.
 */
export function mesh(): Project {
  const [rows, columns, size] = [9, 10, 3000];
  const name = (kind: string, row: number, column: number) =>
    `${kind}-${String(row)}-${String(column)}`;
  const horizontal = range(rows + 1).flatMap((row) =>
    range(columns).map((column) =>
      wall(
        name("h", row, column),
        [column * size, row * size],
        [(column + 1) * size, row * size],
        150,
      ),
    ),
  );
  const vertical = range(rows).flatMap((row) =>
    range(columns + 1).map((column) =>
      wall(
        name("v", row, column),
        [column * size, row * size],
        [column * size, (row + 1) * size],
        150,
      ),
    ),
  );
  const partitionX = (columns - 0.5) * size;
  const partition = wall(
    "partition",
    [partitionX, rows * size],
    [partitionX, (rows - 0.5) * size],
    100,
  );
  const split = range(25).map((index) => {
    const [row, column] = [Math.floor(index / columns), index % columns];
    const [down, up] = [name("down", row, column), name("up", row, column)];
    const y = (row + 0.5) * size;
    const east = name("v", row, column + 1);
    const west = name("v", row, column);
    const face = (side: "left" | "right", wallId: string) => ({ wallId, side });
    return {
      rooms: [
        {
          id: down,
          name: "Parte",
          walls: [
            face("left", name("h", row, column)),
            face("left", east),
            face("right", west),
          ],
        },
        {
          id: up,
          name: "Parte",
          walls: [
            face("left", east),
            face("right", name("h", row + 1, column)),
            face("right", west),
          ],
        },
      ],
      boundary: {
        id: name("split", row, column),
        start: confirmed({ x: column * size, y }),
        end: confirmed({ x: (column + 1) * size, y }),
        roomIds: [down, up] as [string, string],
      },
    };
  });
  const walls = [...horizontal, ...vertical, partition];
  return house(
    "mesh",
    walls,
    walls.map(({ id }) =>
      passage(
        id,
        id === name("h", rows, columns - 1) ? 200 : 1000,
        id === "partition" ? 400 : 900,
      ),
    ),
    split.flatMap(({ rooms }) => rooms),
    split.map(({ boundary }) => boundary),
  );
}

/** K4: um muro de 180 m com 200 passagens de 500 mm, uma a cada 900 mm. */
export function longWall(): Project {
  const walls = [wall("muro", [-90_000, 0], [90_000, 0], 150)];
  const openings = range(200).map((i) => ({
    ...passage("muro", 200 + i * 900, 500),
    id: `o-${String(i)}`,
  }));
  return house("muro", walls, openings);
}

/** K5: 31 × 32 paredes, com 992 junções e nenhum ambiente declarado. */
export function grid(): Project {
  const spacing = 1000;
  return house("grade", [
    ...range(31).map((row) =>
      wall(
        `h${String(row)}`,
        [0, row * spacing],
        [31 * spacing, row * spacing],
        100,
      ),
    ),
    ...range(32).map((column) =>
      wall(
        `v${String(column)}`,
        [column * spacing, 0],
        [column * spacing, 30 * spacing],
        100,
      ),
    ),
  ]);
}
