import { describe, expect, it } from "vitest";
import {
  buildProject,
  buildRoom,
  buildVirtualBoundary,
  buildWall,
} from "../fixtures/build.ts";
import { partitionedRoom } from "../fixtures/integrated.ts";
import { analyzeProject } from "../measurement/analyze.ts";
import type { Room, VirtualBoundary, Wall } from "../project/types.ts";

const { project, expected } = partitionedRoom;
const outer = project.walls.filter(({ id }) => id !== "partition");
const OUTER = ["south", "east", "north", "west"];

const analyze = (
  walls: readonly Wall[],
  rooms: readonly Room[],
  boundaries: readonly VirtualBoundary[] = [],
) => analyzeProject(buildProject("p", "Teste", walls, rooms, boundaries));

/** Área, perímetro e parcela virtual de cada ambiente, arredondados só para comparar. */
function measuresOf({ issues, rooms }: ReturnType<typeof analyze>) {
  expect(issues).toEqual([]);
  return Object.fromEntries(
    rooms.map((room) => {
      if (!room.available) throw new Error(`${room.id} sem medidas`);
      expect(room.wallPerimeterMm + room.virtualPerimeterMm).toBeCloseTo(
        room.perimeterMm,
        6,
      );
      return [
        room.id,
        [room.usableAreaMm2, room.perimeterMm, room.virtualPerimeterMm].map(
          (value) => Number(value.toFixed(3)),
        ),
      ];
    }),
  );
}

describe("Fixture J (EC-21, FR-056)", () => {
  it("a área desconta a divisória, e a junção não conta duas vezes", () => {
    const { areaMm2, perimeterMm } = expected.room ?? {};
    expect(measuresOf(analyzeProject(project))).toEqual({
      room: [areaMm2, perimeterMm, 0],
    });
  });

  it("as duas faces e a ponta livre são trechos próprios do ambiente (FR-057)", () => {
    const partition = analyzeProject(project).walls.find(
      ({ id }) => id === "partition",
    );
    const space = { kind: "room", roomId: "room" };
    expect(partition).toMatchObject({
      faces: expect.arrayContaining([
        expect.objectContaining({ side: "left", lengthMm: 2000, space }),
        expect.objectContaining({ side: "right", lengthMm: 2000, space }),
      ]) as unknown,
      freeEnds: [{ lengthMm: 100, space }],
    });
    expect(partition).toHaveProperty("faces.length", 2);
  });
});

describe("outras divisórias", () => {
  it("em L: só a última ponta é livre (EC-49)", () => {
    // Ocupa 0,10 × 2,10 + 1,45 × 0,10 = 0,355 m².
    // Perímetro: 18,00 − 0,10 + 2,10 + 1,55 + 0,10 + 1,45 + 2,00 = 25,10.
    const analysis = analyze(
      [
        ...outer,
        buildWall("a", [2500, -75], [2500, 2050], 100),
        buildWall("b", [2500, 2050], [4000, 2050], 100),
      ],
      [
        buildRoom("room", "Sala", {
          left: [...OUTER, "a", "b"],
          right: ["a", "b"],
        }),
      ],
    );
    expect(measuresOf(analysis)).toEqual({ room: [19_645_000, 25_100, 0] });
    const ends = analysis.walls.flatMap((wall) =>
      wall.available ? wall.freeEnds : [],
    );
    expect(ends).toMatchObject([{ wallId: "b", lengthMm: 100 }]);
  });

  it("que quase encosta na parede oposta continua divisória (EC-51)", () => {
    // Avança 3,90 m: 20,00 − 0,39 = 19,61. Perímetro 18,00 − 0,10 + 3,90 + 3,90 + 0,10 = 25,80.
    const analysis = analyze(
      [...outer, buildWall("partition", [2500, -75], [2500, 3900], 100)],
      project.rooms,
    );
    expect(measuresOf(analysis)).toEqual({ room: [19_610_000, 25_800, 0] });
  });

  it("que encosta nas duas paredes separa dois espaços (EC-52)", () => {
    const walls = [
      ...outer,
      buildWall("partition", [2500, -75], [2500, 4075], 100),
    ];
    expect(analyze(walls, project.rooms)).toMatchObject({
      issues: [{ code: "room.boundary_mismatch", entityId: "room" }],
      rooms: [{ available: false }],
    });
    // 2,45 × 4,00 de cada lado.
    expect(
      measuresOf(
        analyze(walls, [
          buildRoom("a", "Sala", {
            left: ["south", "north", "west", "partition"],
          }),
          buildRoom("b", "Quarto", {
            left: ["south", "east", "north"],
            right: ["partition"],
          }),
        ]),
      ),
    ).toEqual({ a: [9_800_000, 12_900, 0], b: [9_800_000, 12_900, 0] });
  });
});

describe("limite virtual na ponta livre (EC-50)", () => {
  // Valores feitos à mão em research.md, na tabela do protótipo.
  it("alinhado à divisória: cada ambiente fica com metade da ponta", () => {
    const analysis = analyze(
      project.walls,
      [
        buildRoom("a", "Sala", {
          left: ["south", "north", "west", "partition"],
        }),
        buildRoom("b", "Cozinha", {
          left: ["south", "east", "north"],
          right: ["partition"],
        }),
      ],
      [buildVirtualBoundary("v", [2500, 2000], [2500, 4075], ["a", "b"])],
    );
    expect(measuresOf(analysis)).toEqual({
      a: [9_900_000, 13_000, 2000],
      b: [9_900_000, 13_000, 2000],
    });
    const partition = analysis.walls.find(({ id }) => id === "partition");
    expect(partition).toHaveProperty("freeEnds.length", 2);
    expect(partition).toMatchObject({
      freeEnds: expect.arrayContaining(
        ["a", "b"].map((roomId): unknown =>
          expect.objectContaining({
            lengthMm: 50,
            space: { kind: "room", roomId },
          }),
        ),
      ) as unknown,
    });
  });

  // Coordenadas arredondadas a 1 mm podem deixar o ponto um pouco antes ou depois da ponta.
  it.each([0, 0.5, -0.5])(
    "perpendicular à ponta, a %d mm dela: começa na quina",
    (shiftMm) => {
      const analysis = analyze(
        project.walls,
        [
          buildRoom("small", "Canto", {
            left: ["south", "west", "partition"],
          }),
          buildRoom("large", "Sala", {
            left: ["south", "east", "north", "west"],
            right: ["partition"],
          }),
        ],
        [
          buildVirtualBoundary(
            "v",
            [2500, 2000 + shiftMm],
            [-75, 2000 + shiftMm],
            ["small", "large"],
          ),
        ],
      );
      expect(analysis.issues).toEqual([]);
      const tolerances = [2450 * Math.abs(shiftMm) + 1, 1, 1];
      const values = [
        [4_900_000, 8900, 2450],
        [14_900_000, 18_000, 2450],
      ];
      analysis.rooms.forEach((room, index) => {
        if (!room.available) throw new Error("ambiente sem medidas");
        [room.usableAreaMm2, room.perimeterMm, room.virtualPerimeterMm].forEach(
          (value, item) => {
            expect(
              Math.abs(value - (values[index]?.[item] ?? NaN)),
            ).toBeLessThanOrEqual(tolerances[item] ?? 0);
          },
        );
      });
    },
  );

  it("um de cada lado da mesma ponta: três ambientes", () => {
    const analysis = analyze(
      project.walls,
      [
        buildRoom("a", "A", { left: ["south", "west", "partition"] }),
        buildRoom("b", "B", { left: ["south", "east"], right: ["partition"] }),
        buildRoom("c", "C", { left: ["east", "north", "west"] }),
      ],
      [
        buildVirtualBoundary("v1", [2500, 2000], [-75, 2000], ["a", "c"]),
        buildVirtualBoundary("v2", [2500, 2000], [5075, 2000], ["b", "c"]),
      ],
    );
    // c: 5,00 × 2,00 m. Perímetro 14,00, com 4,90 virtuais e a ponta de 0,10.
    expect(measuresOf(analysis)).toEqual({
      a: [4_900_000, 8900, 2450],
      b: [4_900_000, 8900, 2450],
      c: [10_000_000, 14_000, 4900],
    });
  });

  it("dois limites saem do mesmo ponto da ponta, em diagonal", () => {
    // Os dois saem do meio da ponta, (2500; 2000), a 45°, e chegam ao eixo norte em x = 425 e 4575.
    // c: triângulo de base 4,00 (y = 4000, de x = 500 a 4500) e altura 2,00 = 4,00 m². Cada lado virtual
    // mede 2,00 × √2. a e b dividem o resto: (19,80 − 4,00) ÷ 2 = 7,90 m². Parede de a: sul 2,45 + oeste
    // 4,00 + norte 0,50 + face da divisória 2,00 + meia ponta 0,05 = 9,00.
    const diagonal = 2000 * Math.SQRT2;
    for (const order of [false, true]) {
      const boundaries = [
        buildVirtualBoundary("v1", [2500, 2000], [425, 4075], ["a", "c"]),
        buildVirtualBoundary("v2", [2500, 2000], [4575, 4075], ["b", "c"]),
      ];
      const analysis = analyze(
        project.walls,
        [
          buildRoom("a", "A", {
            left: ["south", "west", "north", "partition"],
          }),
          buildRoom("b", "B", {
            left: ["south", "east", "north"],
            right: ["partition"],
          }),
          buildRoom("c", "C", { left: ["north"] }),
        ],
        order ? boundaries.toReversed() : boundaries,
      );
      expect(measuresOf(analysis)).toEqual({
        a: [7_900_000, 9000 + diagonal, diagonal].map((value) =>
          Number(value.toFixed(3)),
        ),
        b: [7_900_000, 9000 + diagonal, diagonal].map((value) =>
          Number(value.toFixed(3)),
        ),
        c: [4_000_000, 4000 + 2 * diagonal, 2 * diagonal].map((value) =>
          Number(value.toFixed(3)),
        ),
      });
    }
  });

  it("três limites na mesma ponta, em qualquer ordem: quatro ambientes", () => {
    const boundaries = [
      buildVirtualBoundary("v1", [2500, 2000], [-75, 2000], ["a", "c"]),
      buildVirtualBoundary("v2", [2500, 2000], [5075, 2000], ["b", "d"]),
      buildVirtualBoundary("v3", [2500, 4075], [2500, 2000], ["c", "d"]),
    ];
    const rooms = [
      buildRoom("a", "A", { left: ["south", "west", "partition"] }),
      buildRoom("b", "B", { left: ["south", "east"], right: ["partition"] }),
      buildRoom("c", "C", { left: ["north", "west"] }),
      buildRoom("d", "D", { left: ["north", "east"] }),
    ];
    for (const order of [boundaries, boundaries.toReversed()])
      expect(measuresOf(analyze(project.walls, rooms, order))).toEqual({
        a: [4_900_000, 8900, 2450],
        b: [4_900_000, 8900, 2450],
        // 2,50 × 2,00. Virtual: 2,45 + 2,00. A metade da ponta, 0,05, completa o lado.
        c: [5_000_000, 9000, 4450],
        d: [5_000_000, 9000, 4450],
      });
  });
});
