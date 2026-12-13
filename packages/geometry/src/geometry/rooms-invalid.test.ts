import { describe, expect, it } from "vitest";
import { buildRoom, buildWall } from "../fixtures/build.ts";
import { adjacentRooms, rectangularRoom } from "../fixtures/rooms.ts";
import { MAX_POLYGON_VERTICES, MAX_ROOMS } from "../limits.ts";
import type { Room, Wall } from "../project/types.ts";
import { deriveWallGeometry } from "./contours.ts";
import { measureRooms } from "./rooms.ts";

const measure = (walls: readonly Wall[], rooms: readonly Room[]) =>
  measureRooms(rooms, walls, deriveWallGeometry(walls));

const { walls, rooms } = rectangularRoom.project;
const shared = adjacentRooms.project;
const without = (items: readonly Wall[], id: string) =>
  items.filter((wall) => wall.id !== id);
const only = (left: readonly string[], right: readonly string[] = []) => [
  buildRoom("room", "Sala", { left, right }),
];
const rectangle = (width: number, height: number, thicknessMm: number) => [
  buildWall("south", [0, 0], [width, 0], thicknessMm),
  buildWall("east", [width, 0], [width, height], thicknessMm),
  buildWall("north", [width, height], [0, height], thicknessMm),
  buildWall("west", [0, height], [0, 0], thicknessMm),
];

/** Nenhum caso deste arquivo pode ter área, e todos apontam a causa (FR-064). */
function expectUnavailable(result: ReturnType<typeof measure>, ids: string[]) {
  const unavailable = result.rooms.filter(
    ({ measures }) => !measures.available && measures.causes.length > 0,
  );
  expect(unavailable.map(({ roomId }) => roomId)).toEqual(ids);
  for (const { measures } of unavailable) {
    expect(measures).not.toHaveProperty("usableAreaMm2");
    if (!measures.available)
      for (const cause of measures.causes)
        expect(result.issues).toContain(cause);
  }
}

describe("room.boundary_open", () => {
  it("falta uma parede: nenhum limite é criado no lugar dela (FR-069)", () => {
    const result = measure(
      without(walls, "west"),
      only(["south", "east", "north"]),
    );
    expect(result.issues).toMatchObject([
      { code: "room.boundary_open", entity: "room", entityId: "room" },
    ]);
    expectUnavailable(result, ["room"]);
  });

  it("uma ponta não alcança a parede: informa a distância até o eixo (EC-13)", () => {
    // A parede oeste para 300 mm acima do eixo da sul, fora do corpo dela.
    const result = measure(
      [
        ...without(walls, "west"),
        buildWall("west", [-75, 5075], [-75, 225], 150),
      ],
      rooms,
    );
    expect(result.issues).toMatchObject([
      {
        code: "room.boundary_open",
        // As duas pontas estão soltas, à mesma distância. Vale a primeira em ordem alfabética.
        details: { wallId: "south", nearestWallId: "west", distanceMm: 300 },
      },
    ]);
    expectUnavailable(result, ["room"]);
  });

  it("a parede entre dois ambientes para antes da outra", () => {
    const result = measure(
      [
        ...without(shared.walls, "shared"),
        buildWall("shared", [3050, -75], [3050, 3775], 100),
      ],
      shared.rooms,
    );
    const details = {
      wallId: "shared",
      nearestWallId: "north",
      distanceMm: 300,
    };
    expect(result.issues).toMatchObject([
      { code: "room.boundary_open", entityId: "larger", details },
      { code: "room.boundary_open", entityId: "smaller", details },
    ]);
    expectUnavailable(result, ["larger", "smaller"]);
  });

  it("só o ambiente aberto perde as medidas", () => {
    const result = measure(without(shared.walls, "east"), [
      buildRoom("larger", "Sala", {
        left: ["south", "shared", "north", "west"],
      }),
      buildRoom("smaller", "Quarto", {
        left: ["south", "north"],
        right: ["shared"],
      }),
    ]);
    expect(result.issues).toMatchObject([
      { code: "room.boundary_open", entityId: "smaller" },
    ]);
    expect(result.rooms[0]).toMatchObject({
      measures: { usableAreaMm2: 12_000_000 },
    });
    expectUnavailable(result, ["smaller"]);
  });

  it("dois ambientes integrados, sem nada entre eles (US-003, cenário 8)", () => {
    const result = measure(without(shared.walls, "shared"), [
      buildRoom("living", "Sala", { left: ["south", "north", "west"] }),
      buildRoom("kitchen", "Cozinha", { left: ["south", "east", "north"] }),
    ]);
    expect(result.issues).toMatchObject([
      { code: "room.boundary_open", entityId: "living" },
      { code: "room.boundary_open", entityId: "kitchen" },
    ]);
    expectUnavailable(result, ["living", "kitchen"]);
  });

  it("um ambiente sem nenhuma face", () => {
    const result = measure(walls, only([]));
    expect(result.issues).toMatchObject([{ code: "room.boundary_open" }]);
    expectUnavailable(result, ["room"]);
  });
});

describe("room.boundary_mismatch", () => {
  it.each([
    ["falta uma face", ["south", "east", "north"], [], ["left:west"], []],
    [
      "um lado trocado",
      ["south", "east", "north"],
      ["west"],
      ["left:west"],
      ["right:west"],
    ],
    [
      "todos os lados trocados",
      [],
      ["south", "east", "north", "west"],
      ["left:east", "left:north", "left:south", "left:west"],
      ["right:east", "right:north", "right:south", "right:west"],
    ],
    [
      "sobra uma parede solta, longe dali",
      ["south", "east", "north", "west", "garden"],
      [],
      [],
      ["left:garden"],
    ],
  ])("%s", (_, left, right, missingFaces, extraFaces) => {
    const garden = buildWall("garden", [8000, 0], [9000, 0], 150);
    const result = measure([...walls, garden], only(left, right));
    expect(result.issues).toMatchObject([
      {
        code: "room.boundary_mismatch",
        entityId: "room",
        details: { missingFaces, extraFaces },
      },
    ]);
    expectUnavailable(result, ["room"]);
  });

  it("lados da parede compartilhada trocados entre os dois ambientes", () => {
    const result = measure(shared.walls, [
      buildRoom("larger", "Sala", {
        left: ["south", "north", "west"],
        right: ["shared"],
      }),
      buildRoom("smaller", "Quarto", {
        left: ["south", "east", "north", "shared"],
      }),
    ]);
    expect(result.issues).toMatchObject([
      {
        code: "room.boundary_mismatch",
        entityId: "larger",
        details: {
          missingFaces: ["left:shared"],
          extraFaces: ["right:shared"],
        },
      },
      {
        code: "room.boundary_mismatch",
        entityId: "smaller",
        details: {
          missingFaces: ["right:shared"],
          extraFaces: ["left:shared"],
        },
      },
    ]);
    expectUnavailable(result, ["larger", "smaller"]);
  });

  it("uma divisória não declarada", () => {
    const partition = buildWall("partition", [2000, -75], [2000, 2000], 100);
    const result = measure([...walls, partition], rooms);
    expect(result.issues).toMatchObject([
      {
        code: "room.boundary_mismatch",
        details: { missingFaces: ["left:partition", "right:partition"] },
      },
    ]);
    expectUnavailable(result, ["room"]);
  });
});

describe("room.boundary_ambiguous", () => {
  it("dois contornos com as mesmas faces", () => {
    // Nenhuma planta encontrada gera este caso só com paredes: 216 mil plantas sorteadas, nenhuma ocorrência.
    // Por isso a geometria é montada à mão. A regra impede escolher um contorno em silêncio.
    const geometry = deriveWallGeometry(walls);
    const copies = geometry.contours.map((contour) => ({ ...contour }));
    const result = measureRooms(rooms, walls, {
      ...geometry,
      contours: [...geometry.contours, ...copies],
    });
    expect(result.issues).toMatchObject([
      {
        code: "room.boundary_ambiguous",
        entityId: "room",
        details: { count: 2 },
      },
    ]);
    expectUnavailable(result, ["room"]);
  });
});

describe("room.overlap", () => {
  it("dois ambientes com as mesmas faces: um só erro, com os dois", () => {
    const [room] = rooms;
    if (!room) throw new Error("fixture sem ambiente");
    const result = measure(walls, [
      { ...room, id: "b" },
      { ...room, id: "a" },
    ]);
    expect(result.issues).toMatchObject([
      {
        code: "room.overlap",
        entityId: "a",
        details: { roomIds: ["a", "b"] },
      },
    ]);
    expectUnavailable(result, ["b", "a"]);
  });

  it("ambientes que só compartilham o limite são válidos (EC-19)", () => {
    expect(measure(shared.walls, shared.rooms).issues).toEqual([]);
  });
});

describe("room.degenerate (EC-22)", () => {
  it.each([
    ["todas as faces consumidas", 100, 100, 150],
    [
      "consumidas com folga, acima da área mínima se lida ao contrário",
      300,
      300,
      500,
    ],
    ["só as faces curtas consumidas", 4000, 100, 150],
    ["paredes que se encostam, sem espaço entre elas", 4000, 150, 150],
    ["espaço de 10 × 10 cm, o mínimo", 200, 200, 100],
  ])("%s", (_, width, height, thicknessMm) => {
    const result = measure(
      rectangle(width, height, thicknessMm),
      only(
        height === thicknessMm
          ? ["south", "north"]
          : ["south", "east", "north", "west"],
      ),
    );
    // Sem repetir `wall.body_overlap` para as mesmas paredes (R-06).
    expect(result.issues).toMatchObject([
      { code: "room.degenerate", category: "geometric", entityId: "room" },
    ]);
    expectUnavailable(result, ["room"]);
  });

  it("a área informada nunca é negativa", () => {
    // Com a parede sul dobrada, o que sobra do contorno tem três vértices em ordem inversa.
    const result = measure(
      [
        buildWall("south-a", [0, 0], [2000, -10], 150),
        buildWall("south-b", [2000, -10], [4000, 0], 150),
        buildWall("east", [4000, 0], [4000, 100], 150),
        buildWall("north", [4000, 100], [0, 100], 150),
        buildWall("west", [0, 100], [0, 0], 150),
      ],
      only(["south-a", "south-b", "east", "north", "west"]),
    );
    expect(result.issues).toMatchObject([
      { code: "room.degenerate", details: { areaMm2: 0 } },
    ]);
  });

  it("um erro com uma parede de fora não é explicado pelo ambiente", () => {
    const pipe = buildWall("pipe", [1000, -80], [3000, -80], 100);
    const result = measure(
      [...rectangle(4000, 100, 150), pipe],
      only(["south", "east", "north", "west"]),
    );
    expect(
      result.issues.map(({ code, details }) => [code, details.wallIds]),
    ).toEqual(
      expect.arrayContaining([
        ["wall.body_overlap", ["north", "south"]],
        ["wall.body_overlap", ["pipe", "south"]],
      ]),
    );
    expect(result.issues).toHaveLength(2);
    expectUnavailable(result, ["room"]);
  });

  it("acima do mínimo é válido", () => {
    const result = measure(
      rectangle(201, 201, 100),
      only(["south", "east", "north", "west"]),
    );
    expect(result.issues).toEqual([]);
    expect(result.rooms).toMatchObject([
      { measures: { usableAreaMm2: 101 * 101 } },
    ]);
  });

  it("o vizinho que usa as mesmas paredes aponta o ambiente degenerado como causa", () => {
    // `narrow` fica entre `south` e `north`, a 100 mm uma da outra. `above` usa a outra face de `north`.
    const result = measure(
      [
        ...rectangle(4000, 100, 150),
        buildWall("east-up", [4000, 100], [4000, 3000], 150),
        buildWall("top", [4000, 3000], [0, 3000], 150),
        buildWall("west-up", [0, 3000], [0, 100], 150),
      ],
      [
        buildRoom("narrow", "Vão", {
          left: ["south", "east", "north", "west"],
        }),
        buildRoom("above", "Sala", {
          left: ["east-up", "top", "west-up"],
          right: ["north"],
        }),
      ],
    );
    expect(result.issues).toMatchObject([
      {
        code: "room.degenerate",
        entityId: "narrow",
        details: { wallIds: ["north", "south"] },
      },
    ]);
    expectUnavailable(result, ["narrow", "above"]);
  });
});

describe("erros que vêm das paredes", () => {
  it("corpos que se invadem não geram outro erro no ambiente", () => {
    const invader = buildWall("invader", [20, 1000], [20, 3000], 100);
    const result = measure([...shared.walls, invader], shared.rooms);
    expect(result.issues).toMatchObject([{ code: "wall.body_overlap" }]);
    expectUnavailable(result, ["larger"]);
  });

  it("a ponta que para no corpo da outra parede já traz a distância (EC-13)", () => {
    const result = measure(
      [
        ...without(walls, "west"),
        buildWall("west", [-75, 5075], [-75, -25], 150),
      ],
      rooms,
    );
    expect(result.issues).toMatchObject([
      {
        code: "junction.misaligned",
        entityId: "west",
        details: { otherWallId: "south", distanceMm: 50 },
      },
    ]);
    expectUnavailable(result, ["room"]);
  });
});

describe("referências e limites", () => {
  it("cada parede inexistente é informada, sem outro erro", () => {
    const result = measure(walls, only(["south", "ghost", "north", "x"]));
    expect(result.issues).toMatchObject([
      {
        code: "reference.not_found",
        entity: "room",
        entityId: "room",
        field: "rooms[0].walls[1].wallId",
        details: { wallId: "ghost" },
      },
      { field: "rooms[0].walls[3].wallId", details: { wallId: "x" } },
    ]);
    expectUnavailable(result, ["room"]);
  });

  it("confere a quantidade de ambientes antes de comparar (SEC-003)", () => {
    const many = Array.from({ length: MAX_ROOMS + 1 }, (_, index) =>
      buildRoom(`r${String(index)}`, "Sala", { left: ["south"] }),
    );
    expect(measure(walls, many).issues).toMatchObject([
      {
        code: "limit.exceeded",
        entity: "project",
        field: "rooms",
        details: { count: 51, maximum: 50 },
      },
    ]);
  });

  it("recusa um contorno com vértices demais (SEC-002)", () => {
    // Um pente: cada uma das 150 barras acrescenta 8 lados às duas faces do poste.
    const bars = Array.from({ length: 150 }, (_, index) =>
      buildWall(
        `bar${String(index)}`,
        [4000, 500 + index * 100],
        [6000, 500 + index * 100],
        20,
      ),
    );
    const comb = [
      ...rectangle(10_000, 20_000, 150),
      buildWall("post", [5000, 0], [5000, 15_900], 20),
      ...bars,
    ];
    const names = ["post", ...bars.map(({ id }) => id)];
    const result = measure(
      comb,
      only(["south", "east", "north", "west", ...names], names),
    );
    expect(result.issues).toMatchObject([
      {
        code: "limit.exceeded",
        entity: "room",
        entityId: "room",
        details: { maximum: MAX_POLYGON_VERTICES },
      },
    ]);
    expectUnavailable(result, ["room"]);
  });
});
