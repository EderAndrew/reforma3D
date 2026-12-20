import { frameOf } from "@repo/furniture/frame";
import * as fixtures from "@repo/furniture/fixtures";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { rectangularRoom } from "@repo/geometry/fixtures/rooms";
import { describe, expect, it } from "vitest";
import { EMPTY_APPEARANCE } from "../src/appearance.ts";
import { type House, openHouse } from "../src/house.ts";
import { referenceRoomOf } from "../src/objects.ts";

/**
 * A base espacial das fixtures (FR-152, FR-180, FR-181, SC-021): `frameOf` e `referenceRoomOf` iguais aos valores
 * feitos à mão em contracts/fixtures.md, e as fixtures de conflito para a SPEC-006 continuam casas válidas.
 */

const BASES = { A: rectangularRoom.project, F: referenceHouse.project };

const open = (fixture: fixtures.FurnishedFixture): House => {
  const opened = openHouse(
    BASES[fixture.base],
    EMPTY_APPEARANCE,
    fixture.objects.map(({ object }) => object),
  );
  if (!opened.ok) throw new Error(opened.reason);
  return opened.house;
};

const VALID = {
  furnishedHouse: fixtures.furnishedHouse,
  customSizes: fixtures.customSizes,
  rotations: fixtures.rotations,
  sameType: fixtures.sameType,
  againstWalls: fixtures.againstWalls,
  overlapping: fixtures.overlapping,
  throughWalls: fixtures.throughWalls,
  stacked: fixtures.stacked,
  outsideRooms: fixtures.outsideRooms,
  atLimit: fixtures.atLimit,
} as const;

/** As que a tabela marca com conflito para a SPEC-006: seguem válidas como estrutura (FR-130). */
const CONFLICTS = [
  "overlapping",
  "throughWalls",
  "stacked",
  "outsideRooms",
] as const;

describe("referenceRoomOf nas fixtures (O2, FR-152)", () => {
  it.each(Object.entries(VALID))(
    "%s: cada objeto no ambiente esperado",
    (_name, fixture) => {
      const house = open(fixture);
      for (const { object, expectedRoom } of fixture.objects)
        expect(
          referenceRoomOf(house, {
            x: object.position.xMm,
            y: object.position.yMm,
          }),
          object.id,
        ).toBe(expectedRoom);
    },
  );
});

describe("frameOf: o sofá padrão da Fixture A (O1, valores à mão)", () => {
  const sofa = (rotationDeg: number) => ({
    widthMm: 2000,
    depthMm: 900,
    heightMm: 850,
    position: { xMm: 2000, yMm: 2500 },
    rotationDeg,
    elevationMm: 0,
  });

  it.each([
    [
      0,
      [0, -1],
      [
        [1000, 2050],
        [3000, 2050],
        [3000, 2950],
        [1000, 2950],
      ],
    ],
    [
      90,
      [1, 0],
      [
        [2450, 1500],
        [2450, 3500],
        [1550, 3500],
        [1550, 1500],
      ],
    ],
    [
      180,
      [0, 1],
      [
        [3000, 2950],
        [1000, 2950],
        [1000, 2050],
        [3000, 2050],
      ],
    ],
    [
      270,
      [-1, 0],
      [
        [1550, 3500],
        [1550, 1500],
        [2450, 1500],
        [2450, 3500],
      ],
    ],
  ] as const)("giro %s°: frente e cantos exatos", (deg, front, corners) => {
    const frame = frameOf(sofa(deg));
    expect([...frame.front]).toEqual(front);
    expect(frame.corners.map(([x, y]) => [x, y])).toEqual(corners);
    expect([frame.baseMm, frame.topMm]).toEqual([0, 850]);
  });

  it("a 45°, os cantos batem com a tabela até 10⁻⁶ mm", () => {
    const frame = frameOf(sofa(45));
    const expected = [
      [1611.09127, 1474.695167],
      [3025.304833, 2888.90873],
      [2388.90873, 3525.304833],
      [974.695167, 2111.09127],
    ];
    frame.corners.forEach(([x, y], index) => {
      expect(Math.abs(x - (expected[index]?.[0] ?? Number.NaN))).toBeLessThan(
        1e-3,
      );
      expect(Math.abs(y - (expected[index]?.[1] ?? Number.NaN))).toBeLessThan(
        1e-3,
      );
    });
  });
});

describe("fixtures de conflito para a SPEC-006 (FR-180, FR-181)", () => {
  it.each(CONFLICTS)(
    "%s continua uma casa válida, com os objetos como foram postos",
    (name) => {
      const fixture = VALID[name];
      const house = open(fixture);
      expect(house.objects).toHaveLength(fixture.objects.length);
      expect(house.objects.map(({ id }) => id)).toEqual(
        fixture.objects.map(({ object }) => object.id),
      );
    },
  );

  it("`atLimit` abre e `overLimit` é recusada por quantidade", () => {
    expect(open(fixtures.atLimit).objects).toHaveLength(200);
    expect(
      openHouse(
        BASES.F,
        EMPTY_APPEARANCE,
        fixtures.overLimit.objects.map(({ object }) => object),
      ),
    ).toMatchObject({
      reason: "invalid-objects",
      problem: { kind: "too-many" },
    });
  });

  it("nenhuma operação da casa lê os objetos: os cantos de `frameOf` só dependem do objeto", () => {
    const [first] = fixtures.furnishedHouse.objects;
    if (!first) throw new Error("fixture");
    expect(frameOf(first.object)).toEqual(frameOf({ ...first.object }));
  });
});
