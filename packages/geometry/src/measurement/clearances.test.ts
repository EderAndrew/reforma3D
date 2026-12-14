import { describe, expect, it } from "vitest";
import { buildProject, buildRoom, buildWall } from "../fixtures/build.ts";
import { partitionedRoom } from "../fixtures/integrated.ts";
import { referenceHouse } from "../fixtures/reference-house.ts";
import { diagonalRoom, lShapedRoom } from "../fixtures/rooms.ts";
import { moveWall, type WallMoveRequest } from "../geometry/move-wall.ts";
import type { Project } from "../project/types.ts";
import { analyzeProject } from "./analyze.ts";
import { clearancesOf } from "./clearances.ts";

/** Valores feitos à mão em specs/004-interactive-residential-editor/contracts/fixtures.md, E8 e E13. */

const { project: house } = referenceHouse;

/** `lado ambiente → parede distância`, em milímetros. */
const listOf = (wallId: string, project: Project = house) =>
  clearancesOf(project, analyzeProject(project), wallId).map(
    ({ side, roomId, opposite }) =>
      `${side} ${roomId} → ${
        opposite
          ? `${opposite.wallId} ${opposite.distanceMm.toFixed(3)}`
          : "nada"
      }`,
  );

describe("E8: distâncias livres na Fixture F", () => {
  it.each([
    [
      "middle",
      [
        "left kitchen → west 5900.000",
        "left living → west 5900.000",
        "right bedroom → east 4000.000",
        "right laundry → bath-west 1900.000",
      ],
    ],
    [
      "south",
      // A sala é aberta para a cozinha: a trena vai até a parede norte.
      ["left bedroom → bedroom-north 3500.000", "left living → north 6100.000"],
    ],
    [
      "bedroom-north",
      [
        "left bathroom → north 2500.000",
        "left laundry → north 2500.000",
        "right bedroom → south 3500.000",
      ],
    ],
    [
      "partition",
      ["left living → west 1500.000", "right living → middle 4300.000"],
    ],
  ])("%s", (wallId, expected) => {
    expect(listOf(wallId)).toEqual(expected);
  });

  it("os pedaços do mesmo lado no mesmo ambiente são somados", () => {
    // A divisória parte o lado da sala em 1.500 e 4.300 mm.
    const living = clearancesOf(house, analyzeProject(house), "south").find(
      ({ roomId }) => roomId === "living",
    );
    expect(living?.stretchLengthMm).toBeCloseTo(5800, 6);
  });
});

describe("E13: antes e depois do deslocamento", () => {
  const after = (
    wallId: string,
    side: WallMoveRequest["side"],
    distanceMm: number,
  ) => {
    const result = moveWall(house, { wallId, side, distanceMm });
    if (!result.ok) throw new Error(result.reason);
    return listOf(wallId, result.project);
  };

  it("as três paredes do contrato", () => {
    expect(after("middle", "right", 100)).toEqual([
      "left kitchen → west 6000.000",
      "left living → west 6000.000",
      "right bedroom → east 3900.000",
      "right laundry → bath-west 1800.000",
    ]);
    expect(after("south", "right", 200)).toEqual([
      "left bedroom → bedroom-north 3700.000",
      "left living → north 6300.000",
    ]);
    expect(listOf("bath-west")).toEqual([
      "left laundry → middle 1900.000",
      "right bathroom → east 2000.000",
    ]);
    expect(after("bath-west", "right", 100)).toEqual([
      "left laundry → middle 2000.000",
      "right bathroom → east 1900.000",
    ]);
  });
});

describe("escolha da face oposta", () => {
  it("parede oposta que muda: a divisória passa a ser vista pelo maior trecho", () => {
    // Sala de 4,00 × 3,00 m com uma divisória de `heightMm` no meio da largura.
    const room = (heightMm: number): Project =>
      buildProject(
        "screen",
        "Sala",
        [
          buildWall("south", [-50, -50], [4050, -50], 100),
          buildWall("east", [4050, -50], [4050, 3050], 100),
          buildWall("north", [4050, 3050], [-50, 3050], 100),
          buildWall("west", [-50, 3050], [-50, -50], 100),
          buildWall("screen", [2000, -50], [2000, heightMm], 100),
        ],
        [
          buildRoom("room", "Sala", {
            left: ["south", "east", "north", "west", "screen"],
            right: ["screen"],
          }),
        ],
      );
    expect(listOf("west", room(1400))).toEqual(["left room → east 4000.000"]);
    expect(listOf("west", room(1600))).toEqual(["left room → screen 1950.000"]);
    // Empate, 1.500 de cada: vale a mais próxima.
    expect(listOf("west", room(1500))).toEqual(["left room → screen 1950.000"]);
  });

  it("ambiente em L: cada parede mede até a que está à frente dela", () => {
    // Sala C: 5,00 × 4,00 m sem o canto de 2,00 × 2,00. `east` vê `west` por inteiro.
    expect(listOf("east", lShapedRoom.project)).toEqual([
      "left room → west 5000.000",
    ]);
    expect(listOf("inner-east", lShapedRoom.project)).toEqual([
      "left room → west 3000.000",
    ]);
  });

  it("sem face paralela à frente: `null`, com o comprimento do trecho", () => {
    const [diagonal] = clearancesOf(
      diagonalRoom.project,
      analyzeProject(diagonalRoom.project),
      "diagonal",
    );
    expect(diagonal?.opposite).toBeNull();
    expect(diagonal?.stretchLengthMm).toBeGreaterThan(0);
  });

  it("uma divisória mede dos dois lados (Fixture J)", () => {
    expect(listOf("partition", partitionedRoom.project)).toEqual([
      "left room → west 2450.000",
      "right room → east 2450.000",
    ]);
  });
});

it("não depende da ordem das listas, e parede inexistente não tem medida", () => {
  const reversed: Project = {
    ...house,
    walls: house.walls.toReversed(),
    rooms: house.rooms.toReversed(),
  };
  for (const { id } of house.walls)
    expect(listOf(id, reversed)).toEqual(listOf(id));
  expect(listOf("nowhere")).toEqual([]);
});
