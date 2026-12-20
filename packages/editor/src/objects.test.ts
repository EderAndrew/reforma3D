import { furnishedHouse } from "@repo/furniture/fixtures";
import { classifyPointInPolygon } from "@repo/geometry/relations";
import { innermostPoint } from "@repo/geometry/primitives";
import { rectangularRoom } from "@repo/geometry/fixtures/rooms";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { describe, expect, it } from "vitest";
import { EMPTY_APPEARANCE } from "./appearance.ts";
import { type House, openHouse } from "./house.ts";
import {
  insertionPointOf,
  nextObjectId,
  nextObjectName,
  objectsByRoom,
  referenceRoomOf,
} from "./objects.ts";

const open = (project: unknown, objects: unknown = []): House => {
  const opened = openHouse(project, EMPTY_APPEARANCE, objects);
  if (!opened.ok) throw new Error(opened.reason);
  return opened.house;
};

const houseA = open(rectangularRoom.project);
const houseF = open(referenceHouse.project);
const furnished = open(
  referenceHouse.project,
  furnishedHouse.objects.map(({ object }) => object),
);

describe("referenceRoomOf (O2, tabela feita à mão)", () => {
  it.each([
    ["A", houseA, 2000, 2500, "room", "dentro"],
    ["A", houseA, 4000, 2500, "room", "na borda"],
    ["A", houseA, 4075, 2500, null, "dentro da parede leste"],
    ["A", houseA, -10, -10, null, "fora da casa"],
    [
      "F",
      houseF,
      3000,
      3800,
      "kitchen",
      "no limite virtual: kitchen vem antes",
    ],
    ["F", houseF, 1550, 600, null, "dentro da divisória"],
    ["F", houseF, 5950, 2000, null, "dentro da parede do meio"],
    ["F", houseF, 7000, 4000, "laundry", "dentro"],
  ] as const)("casa %s, caso %#", (label, house, xMm, yMm, expected, why) => {
    expect(referenceRoomOf(house, { x: xMm, y: yMm }), `${label}: ${why}`).toBe(
      expected,
    );
  });

  it("dá o ambiente esperado a cada objeto das fixtures", () => {
    for (const { object, expectedRoom } of furnishedHouse.objects)
      expect(
        referenceRoomOf(furnished, {
          x: object.position.xMm,
          y: object.position.yMm,
        }),
      ).toBe(expectedRoom);
  });

  it("ignora o ambiente sem medidas disponíveis", () => {
    const broken = {
      ...houseA,
      analysis: {
        ...houseA.analysis,
        rooms: houseA.analysis.rooms.map((room) => ({
          id: room.id,
          available: false as const,
          causes: [],
          isReferenceLengthConfirmed: false,
        })),
      },
    } as unknown as House;
    expect(referenceRoomOf(broken, { x: 2000, y: 2500 })).toBeNull();
  });
});

describe("insertionPointOf (O2)", () => {
  const polygonOf = (house: House, id: string) => {
    const room = house.analysis.rooms.find((item) => item.id === id);
    if (!room?.available) throw new Error(id);
    return room.polygon;
  };

  it.each([
    [houseA, "room", 2000],
    [houseF, "kitchen", 1150],
    [houseF, "bedroom", 1750],
    [houseF, "bathroom", 1000],
    [houseF, "laundry", 950],
  ] as const)(
    "%# fica dentro e a pelo menos a distância esperada",
    (house, id, minimum) => {
      const polygon = polygonOf(house, id);
      const point = insertionPointOf(house, id);
      if (!point) throw new Error("sem ponto");
      const inner = innermostPoint(polygon);
      if (!inner.ok) throw new Error("sem ponto interno");
      expect(point).toEqual(inner.value.point);
      expect(classifyPointInPolygon(point, polygon)).toEqual({
        ok: true,
        value: "inside",
      });
      expect(inner.value.clearanceMm).toBeGreaterThanOrEqual(minimum - 10);
    },
  );

  it("em `living`, com a ponta da divisória, o ponto está dentro e fora da ponta (V-04)", () => {
    const point = insertionPointOf(houseF, "living");
    if (!point) throw new Error("sem ponto");
    expect(classifyPointInPolygon(point, polygonOf(houseF, "living"))).toEqual({
      ok: true,
      value: "inside",
    });
    const inTip =
      point.x >= 1500 && point.x <= 1600 && point.y >= 0 && point.y <= 1200;
    expect(inTip).toBe(false);
    expect(referenceRoomOf(houseF, point)).toBe("living");
  });

  it("devolve null para ambiente que não existe", () => {
    expect(insertionPointOf(houseA, "attic")).toBeNull();
  });
});

describe("objectsByRoom (FR-086)", () => {
  it("agrupa pela ordem de nome do ambiente, e nenhum fica fora dos ambientes", () => {
    const groups = objectsByRoom(furnished);
    expect(
      groups.map(({ roomId, objects }) => [roomId, objects.length]),
    ).toEqual([
      ["bathroom", 2],
      ["kitchen", 5],
      ["laundry", 1],
      ["bedroom", 4],
      ["living", 8],
    ]);
  });

  it("ordena dentro do grupo por nome e depois por identidade, e põe `null` por último", () => {
    const [sofa] = furnishedHouse.objects;
    if (!sofa) throw new Error("fixture");
    const at = (id: string, name: string, xMm: number, yMm: number) => ({
      ...sofa.object,
      id,
      name,
      position: { xMm, yMm },
    });
    const house = open(referenceHouse.project, [
      at("objeto-1", "Sofá", -5000, -5000),
      at("objeto-2", "Banco", 3000, 3300),
      at("objeto-3", "Sofá", 3000, 3300),
      at("objeto-4", "Banco", 3000, 3300),
    ]);
    expect(
      objectsByRoom(house).map(({ roomId, objects }) => [
        roomId,
        objects.map(({ id }) => id),
      ]),
    ).toEqual([
      ["living", ["objeto-2", "objeto-4", "objeto-3"]],
      [null, ["objeto-1"]],
    ]);
  });

  it("devolve lista vazia sem objetos", () => {
    expect(objectsByRoom(houseF)).toEqual([]);
  });
});

describe("nextObjectId e nextObjectName (O4)", () => {
  const sofa = furnishedHouse.objects[0]?.object;
  if (!sofa) throw new Error("fixture");
  const item = (id: string, name: string) => ({ ...sofa, id, name });

  it("dá o menor número livre", () => {
    expect(nextObjectId([])).toBe("objeto-1");
    expect(nextObjectId([item("objeto-1", "a"), item("objeto-3", "b")])).toBe(
      "objeto-2",
    );
    expect(nextObjectId([item("outro", "a")])).toBe("objeto-1");
  });

  it("usa o nome do tipo e depois 'Tipo N' com o menor N livre a partir de 2", () => {
    expect(nextObjectName([], "Sofá")).toBe("Sofá");
    expect(nextObjectName([item("objeto-1", "Sofá")], "Sofá")).toBe("Sofá 2");
    expect(
      nextObjectName(
        [item("objeto-1", "Sofá"), item("objeto-3", "Sofá 3")],
        "Sofá",
      ),
    ).toBe("Sofá 2");
    expect(nextObjectName([item("objeto-1", "Meu sofá")], "Sofá")).toBe("Sofá");
  });
});
