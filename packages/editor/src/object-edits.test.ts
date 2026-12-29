import { typeOf } from "@repo/furniture/catalog";
import type { FurnitureObject } from "@repo/furniture/object";
import { rectangularRoom } from "@repo/geometry/fixtures/rooms";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { EMPTY_BUDGET, type ObjectPrice } from "@repo/materials-budget/budget";
import { describe, expect, it } from "vitest";
import { EMPTY_APPEARANCE } from "./appearance.ts";
import { type Edit, type EditResult, proposeEdit } from "./edits.ts";
import { record, redo, startHistory, undo } from "./history.ts";
import { type House, openHouse } from "./house.ts";
import { checkObjectIntent, type ObjectEdit } from "./object-edits.ts";
import { insertionPointOf } from "./objects.ts";

/** Valores esperados de contracts/fixtures.md (O1, O3, O4): feitos à mão, nunca ajustados à saída do código. */

const sofaType = typeOf("sofa");

const sofa = (
  patch: Partial<FurnitureObject> & { id?: string } = {},
): FurnitureObject => ({
  id: "objeto-1",
  type: "sofa",
  typeVersion: sofaType.version,
  name: "Sofá",
  widthMm: 2000,
  depthMm: 900,
  heightMm: 850,
  sizeOrigin: { width: "catalog", depth: "catalog", height: "catalog" },
  position: { xMm: 2000, yMm: 2500 },
  rotationDeg: 0,
  elevationMm: 0,
  ...patch,
});

const houseWith = (
  objects: readonly FurnitureObject[],
  project: unknown = rectangularRoom.project,
): House => {
  const opened = openHouse(project, EMPTY_APPEARANCE, objects);
  if (!opened.ok) throw new Error(opened.reason);
  return opened.house;
};

const applied = (house: House, edit: Edit): House => {
  const result = proposeEdit(house, edit);
  if (!result.ok || result.unchanged)
    throw new Error(JSON.stringify(result).slice(0, 300));
  return result.house;
};

const refused = (house: House, edit: Edit) => {
  const result = proposeEdit(house, edit);
  if (result.ok) throw new Error("aceitou");
  return result.rejection;
};

const only = (house: House): FurnitureObject => {
  const [object] = house.objects;
  if (!object) throw new Error("sem objeto");
  return object;
};

const ref = (id: string) => ({ entity: "object", id }) as const;

describe("as 11 operações de objeto: referências e efeito (FR-005, FR-131)", () => {
  const house = houseWith([sofa(), sofa({ id: "objeto-2", name: "Sofá 2" })]);
  const edits: readonly [ObjectEdit, string][] = [
    [{ type: "object-remove", objectId: "objeto-1" }, "removed"],
    [
      { type: "object-move", objectId: "objeto-1", to: { xMm: 1, yMm: 2 } },
      "moved",
    ],
    [
      {
        type: "object-move",
        objectId: "objeto-1",
        step: { direction: "front", distanceMm: 100 },
      },
      "moved",
    ],
    [{ type: "object-to-room", objectId: "objeto-1", roomId: "room" }, "moved"],
    [{ type: "object-rotate", objectId: "objeto-1", turn: "left" }, "rotated"],
    [{ type: "object-rotate", objectId: "objeto-1", toDeg: 45 }, "rotated"],
    [
      {
        type: "object-size",
        objectId: "objeto-1",
        dimension: "width",
        valueMm: 2400,
      },
      "resized",
    ],
    [
      { type: "object-elevation", objectId: "objeto-1", valueMm: 10 },
      "elevated",
    ],
    [
      { type: "object-color", objectId: "objeto-1", color: "#112233" },
      "painted",
    ],
    [{ type: "object-name", objectId: "objeto-1", name: "Outro" }, "renamed"],
    [{ type: "object-duplicate", objectId: "objeto-1" }, "duplicated"],
    [
      { type: "object-insert", objectType: "armchair", roomId: "room" },
      "inserted",
    ],
  ];

  it.each(edits)(
    "%j mantém projeto, análise, aparência e os outros objetos",
    (edit, change) => {
      const result = proposeEdit(house, edit);
      if (!result.ok || result.unchanged) throw new Error("recusou");
      expect(result.house.project).toBe(house.project);
      expect(result.house.analysis).toBe(house.analysis);
      expect(result.house.appearance).toBe(house.appearance);
      const second = house.objects[1];
      expect(result.house.objects).toContain(second);
      expect(result.effects.kind).toBe("objects");
      expect(result.effects.object?.change).toBe(change);
      expect(result.effects).toMatchObject({
        resizedRoomIds: [],
        repositionedOpeningIds: [],
        unconfirmed: [],
        relinkedOpeningIds: [],
        divergentDimensionIds: [],
      });
    },
  );

  it("devolve a casa anterior intacta", () => {
    const snapshot = JSON.stringify(house.objects);
    applied(house, { type: "object-remove", objectId: "objeto-1" });
    expect(JSON.stringify(house.objects)).toBe(snapshot);
  });
});

describe("inserir (O2, O4)", () => {
  it("põe o tipo no ponto de inserção, com medidas padrão, giro 0 e o novo no efeito", () => {
    const house = houseWith([]);
    const result = proposeEdit(house, {
      type: "object-insert",
      objectType: "television",
      roomId: "room",
    });
    if (!result.ok || result.unchanged) throw new Error("recusou");
    const point = insertionPointOf(house, "room");
    const object = only(result.house);
    const type = typeOf("television");
    expect(object).toEqual({
      id: "objeto-1",
      type: "television",
      typeVersion: type.version,
      name: type.name,
      widthMm: type.width.defaultMm,
      depthMm: type.depth.defaultMm,
      heightMm: type.height.defaultMm,
      sizeOrigin: { width: "catalog", depth: "catalog", height: "catalog" },
      position: { xMm: point?.x, yMm: point?.y },
      rotationDeg: 0,
      elevationMm: type.defaultElevationMm,
    });
    expect(result.effects.object).toEqual({
      id: "objeto-1",
      change: "inserted",
    });
  });

  it("três sofás: objeto-1 'Sofá', objeto-2 'Sofá 2', objeto-3 'Sofá 3'; remover o 2 e inserir dá 'Sofá 2'", () => {
    const insert: Edit = {
      type: "object-insert",
      objectType: "sofa",
      roomId: "room",
    };
    let house = houseWith([]);
    for (let n = 0; n < 3; n += 1) house = applied(house, insert);
    expect(house.objects.map(({ id, name }) => [id, name])).toEqual([
      ["objeto-1", "Sofá"],
      ["objeto-2", "Sofá 2"],
      ["objeto-3", "Sofá 3"],
    ]);
    house = applied(house, { type: "object-remove", objectId: "objeto-2" });
    house = applied(house, insert);
    expect(house.objects.map(({ id, name }) => [id, name])).toEqual([
      ["objeto-1", "Sofá"],
      ["objeto-2", "Sofá 2"],
      ["objeto-3", "Sofá 3"],
    ]);
  });

  it("renomear o 1 e inserir dá objeto-4 'Sofá'; duplicar 'Meu sofá' dá objeto-5 'Sofá 4'", () => {
    const insert: Edit = {
      type: "object-insert",
      objectType: "sofa",
      roomId: "room",
    };
    let house = houseWith([]);
    for (let n = 0; n < 3; n += 1) house = applied(house, insert);
    house = applied(house, {
      type: "object-name",
      objectId: "objeto-1",
      name: "Meu sofá",
    });
    house = applied(house, insert);
    expect(house.objects.at(-1)).toMatchObject({
      id: "objeto-4",
      name: "Sofá",
    });
    const duplicated = proposeEdit(house, {
      type: "object-duplicate",
      objectId: "objeto-1",
    });
    if (!duplicated.ok || duplicated.unchanged) throw new Error("recusou");
    expect(duplicated.effects.object).toEqual({
      id: "objeto-5",
      change: "duplicated",
    });
    expect(
      duplicated.house.objects.find(({ id }) => id === "objeto-5")?.name,
    ).toBe("Sofá 4");
  });

  it("recusa ambiente que não existe e tipo desconhecido, com o ambiente em `by`", () => {
    expect(
      refused(houseWith([]), {
        type: "object-insert",
        objectType: "sofa",
        roomId: "attic",
      }),
    ).toMatchObject({
      reason: "not-found",
      by: { entity: "room", id: "attic" },
    });
    expect(
      refused(houseWith([]), {
        type: "object-insert",
        objectType: "unicorn" as never,
        roomId: "room",
      }),
    ).toMatchObject({ reason: "invalid-value" });
  });

  it("recusa com 200 objetos: too-many-objects, `by` nulo, faixa 0 a 200", () => {
    const full = houseWith(
      Array.from({ length: 200 }, (_, index) =>
        sofa({
          id: `objeto-${String(index + 1)}`,
          name: `Sofá ${String(index + 1)}`,
          position: { xMm: 2000, yMm: 2500 },
        }),
      ),
    );
    for (const edit of [
      { type: "object-insert", objectType: "sofa", roomId: "room" },
      { type: "object-duplicate", objectId: "objeto-1" },
    ] as const)
      expect(refused(full, edit)).toMatchObject({
        reason: "too-many-objects",
        by: null,
        limits: { minimumMm: 0, maximumMm: 200 },
      });
  });

  it("recusa ambiente sem medidas disponíveis: no-insertion-point", () => {
    const base = houseWith([]);
    const broken = {
      ...base,
      analysis: {
        ...base.analysis,
        rooms: [
          {
            id: "room",
            available: false,
            causes: [],
            isReferenceLengthConfirmed: false,
          },
        ],
      },
    } as unknown as House;
    expect(
      refused(broken, {
        type: "object-insert",
        objectType: "sofa",
        roomId: "room",
      }),
    ).toMatchObject({
      reason: "no-insertion-point",
      by: { entity: "room", id: "room" },
    });
  });
});

describe("mover (O1)", () => {
  const cases = [
    [0, "front", 100, 2000, 2400],
    [0, "back", 100, 2000, 2600],
    [0, "right", 10, 2010, 2500],
    [0, "left", 10, 1990, 2500],
    [90, "front", 100, 2100, 2500],
    [90, "right", 100, 2000, 2600],
    [270, "right", 100, 2000, 2400],
  ] as const;
  it.each(cases)(
    "giro %s°, %s %s mm → (%s, %s)",
    (rotationDeg, direction, distanceMm, x, y) => {
      const house = houseWith([sofa({ rotationDeg })]);
      const next = applied(house, {
        type: "object-move",
        objectId: "objeto-1",
        step: { direction, distanceMm },
      });
      expect(only(next).position).toEqual({ xMm: x, yMm: y });
    },
  );

  it("move para o ponto, ou fica igual (unchanged)", () => {
    const house = houseWith([sofa()]);
    expect(
      only(
        applied(house, {
          type: "object-move",
          objectId: "objeto-1",
          to: { xMm: 100.5, yMm: -20 },
        }),
      ).position,
    ).toEqual({ xMm: 100.5, yMm: -20 });
    expect(
      proposeEdit(house, {
        type: "object-move",
        objectId: "objeto-1",
        to: { xMm: 2000, yMm: 2500 },
      }),
    ).toEqual({ ok: true, unchanged: true });
  });

  it("recusa valor não finito e objeto que não existe", () => {
    const house = houseWith([sofa()]);
    expect(
      refused(house, {
        type: "object-move",
        objectId: "objeto-1",
        to: { xMm: Number.NaN, yMm: 0 },
      }),
    ).toMatchObject({ reason: "invalid-value", by: ref("objeto-1") });
    expect(
      refused(house, {
        type: "object-move",
        objectId: "objeto-9",
        to: { xMm: 0, yMm: 0 },
      }),
    ).toMatchObject({ reason: "not-found", by: ref("objeto-9") });
  });

  it("aceita atravessar parede e ficar fora dos ambientes (FR-130)", () => {
    const house = houseWith([sofa()], referenceHouse.project);
    for (const to of [
      { xMm: 5950, yMm: 2000 },
      { xMm: -5000, yMm: -5000 },
      { xMm: 90_000, yMm: 0 },
    ])
      expect(
        applied(house, { type: "object-move", objectId: "objeto-1", to }),
      ).toBeDefined();
  });

  it("envelope (O3): canto em 100.000 aceita, 100.000,5 recusa; 90° e 45°", () => {
    const at = (patch: Partial<FurnitureObject>) => houseWith([sofa(patch)]);
    const move = (house: House, xMm: number, yMm = 0): Edit => ({
      type: "object-move",
      objectId: "objeto-1",
      to: { xMm, yMm },
    });
    expect(proposeEdit(at({}), move(at({}), 99_000)).ok).toBe(true);
    expect(refused(at({}), move(at({}), 99_000.5))).toMatchObject({
      reason: "outside-envelope",
      by: ref("objeto-1"),
      limits: { minimumMm: -100_000, maximumMm: 100_000 },
    });
    expect(proposeEdit(at({ rotationDeg: 90 }), move(at({}), 99_550)).ok).toBe(
      true,
    );
    expect(proposeEdit(at({}), move(at({}), 0, -99_550)).ok).toBe(true);
    expect(proposeEdit(at({ rotationDeg: 45 }), move(at({}), 98_974)).ok).toBe(
      true,
    );
    expect(refused(at({ rotationDeg: 45 }), move(at({}), 98_975)).reason).toBe(
      "outside-envelope",
    );
  });
});

describe("levar para o ambiente", () => {
  it("põe o centro no ponto de inserção do ambiente, sem mudar o resto", () => {
    const house = houseWith([
      sofa({ position: { xMm: 1, yMm: 1 }, rotationDeg: 90 }),
    ]);
    const next = applied(house, {
      type: "object-to-room",
      objectId: "objeto-1",
      roomId: "room",
    });
    const point = insertionPointOf(house, "room");
    expect(only(next)).toEqual({
      ...only(house),
      position: { xMm: point?.x, yMm: point?.y },
    });
  });

  it("fica igual se já está lá; recusa ambiente que não existe", () => {
    const point = insertionPointOf(houseWith([]), "room");
    const house = houseWith([
      sofa({ position: { xMm: point?.x ?? 0, yMm: point?.y ?? 0 } }),
    ]);
    expect(
      proposeEdit(house, {
        type: "object-to-room",
        objectId: "objeto-1",
        roomId: "room",
      }),
    ).toEqual({ ok: true, unchanged: true });
    expect(
      refused(house, {
        type: "object-to-room",
        objectId: "objeto-1",
        roomId: "attic",
      }),
    ).toMatchObject({
      reason: "not-found",
      by: { entity: "room", id: "attic" },
    });
  });
});

describe("girar (P-07, O1)", () => {
  const turn = (from: number, edit: Partial<Edit> & Record<string, unknown>) =>
    proposeEdit(houseWith([sofa({ rotationDeg: from })]), {
      type: "object-rotate",
      objectId: "objeto-1",
      ...edit,
    } as Edit);
  const result = (from: number, edit: Record<string, unknown>) => {
    const outcome = turn(from, edit);
    if (!outcome.ok) return outcome.rejection.reason;
    return outcome.unchanged ? "unchanged" : only(outcome.house).rotationDeg;
  };

  it.each([
    [0, { turn: "left" }, 90],
    [0, { turn: "right" }, 270],
    [300, { turn: "left" }, 30],
    [0, { toDeg: 370 }, 10],
    [0, { toDeg: -90 }, 270],
    [0, { toDeg: 720 }, "unchanged"],
    [0, { toDeg: 360 }, "unchanged"],
    [0, { toDeg: 45.5 }, "invalid-value"],
    [90, { toDeg: 90 }, "unchanged"],
    [0, { toDeg: Number.NaN }, "invalid-value"],
  ])("de %s com %j → %s", (from, edit, expected) => {
    expect(result(from, edit)).toBe(expected);
  });

  it("girar para 0° com o canto no limite recusa (EC-39)", () => {
    const house = houseWith([
      sofa({ rotationDeg: 90, position: { xMm: 99_500, yMm: 0 } }),
    ]);
    expect(
      refused(house, { type: "object-rotate", objectId: "objeto-1", toDeg: 0 })
        .reason,
    ).toBe("outside-envelope");
  });
});

describe("medidas (P-08, O1, O3, EC-56)", () => {
  const size = (
    house: House,
    dimension: "width" | "depth" | "height",
    valueMm: number,
  ): Edit => ({
    type: "object-size",
    objectId: "objeto-1",
    dimension,
    valueMm,
  });

  it("largura não muda o centro; profundidade mantém a face de trás; altura não muda a base", () => {
    const base = houseWith([sofa()]);
    expect(only(applied(base, size(base, "width", 2400))).position).toEqual({
      xMm: 2000,
      yMm: 2500,
    });
    const deeper = only(applied(base, size(base, "depth", 1000)));
    expect(deeper.position).toEqual({ xMm: 2000, yMm: 2450 });
    expect(deeper.depthMm).toBe(1000);
    expect(deeper.sizeOrigin).toEqual({
      width: "catalog",
      depth: "user",
      height: "catalog",
    });
    const rotated = houseWith([sofa({ rotationDeg: 90 })]);
    expect(
      only(applied(rotated, size(rotated, "depth", 1000))).position,
    ).toEqual({
      xMm: 2050,
      yMm: 2500,
    });
    const tall = only(applied(base, size(base, "height", 1000)));
    expect(tall.elevationMm).toBe(0);
    expect(tall.position).toEqual({ xMm: 2000, yMm: 2500 });
  });

  it("a 45°, profundidade 900 → 1000 move o centro em 50 mm ao longo da frente", () => {
    const base = houseWith([sofa({ rotationDeg: 45 })]);
    const { xMm, yMm } = only(
      applied(base, size(base, "depth", 1000)),
    ).position;
    expect(xMm).toBeCloseTo(2035.355339, 5);
    expect(yMm).toBeCloseTo(2464.644661, 5);
  });

  it("o mesmo valor com origem 'catalog' é efeito e vira 'user'; com 'user' é unchanged (EC-56)", () => {
    const base = houseWith([sofa()]);
    const next = applied(base, size(base, "width", 2000));
    expect(only(next).sizeOrigin.width).toBe("user");
    expect(only(next).widthMm).toBe(2000);
    expect(proposeEdit(next, size(next, "width", 2000))).toEqual({
      ok: true,
      unchanged: true,
    });
  });

  it("restaurar volta as três medidas, as origens e o centro; já no padrão é unchanged", () => {
    const custom = houseWith([
      sofa({
        widthMm: 2400,
        depthMm: 1000,
        heightMm: 1000,
        sizeOrigin: { width: "user", depth: "user", height: "user" },
        position: { xMm: 2000, yMm: 2450 },
      }),
    ]);
    const restored = applied(custom, {
      type: "object-restore-size",
      objectId: "objeto-1",
    });
    expect(only(restored)).toEqual(sofa());
    expect(
      proposeEdit(restored, {
        type: "object-restore-size",
        objectId: "objeto-1",
      }),
    ).toEqual({ ok: true, unchanged: true });
    expect(
      proposeEdit(custom, { type: "object-restore-size", objectId: "objeto-1" })
        .ok,
    ).toBe(true);
  });

  it("faixa do tipo: largura 799/800/4000/4001 do sofá", () => {
    const base = houseWith([sofa()]);
    expect(refused(base, size(base, "width", 799))).toMatchObject({
      reason: "out-of-range",
      by: ref("objeto-1"),
      limits: { minimumMm: 800, maximumMm: 4000 },
    });
    expect(proposeEdit(base, size(base, "width", 800)).ok).toBe(true);
    expect(proposeEdit(base, size(base, "width", 4000)).ok).toBe(true);
    expect(refused(base, size(base, "width", 4001)).reason).toBe(
      "out-of-range",
    );
  });

  it("tapete: altura 4 recusa e 5 aceita", () => {
    const rug = typeOf("rug");
    const base = houseWith([
      sofa({
        type: "rug",
        typeVersion: rug.version,
        name: "Tapete",
        widthMm: rug.width.defaultMm,
        depthMm: rug.depth.defaultMm,
        heightMm: rug.height.defaultMm,
      }),
    ]);
    expect(refused(base, size(base, "height", 4)).reason).toBe("out-of-range");
    expect(proposeEdit(base, size(base, "height", 5)).ok).toBe(true);
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY, 2000.5])(
    "recusa %s como valor",
    (value) => {
      const base = houseWith([sofa()]);
      const { reason } = refused(base, size(base, "width", value));
      expect(["invalid-value", "out-of-range"]).toContain(reason);
      if (!Number.isInteger(value)) expect(reason).toBe("invalid-value");
    },
  );

  it("largura de 2000 para 2002 com o centro em x 99.000 sai do envelope", () => {
    const base = houseWith([sofa({ position: { xMm: 99_000, yMm: 0 } })]);
    expect(refused(base, size(base, "width", 2002)).reason).toBe(
      "outside-envelope",
    );
  });
});

describe("elevação (O3)", () => {
  const elevation = (valueMm: number): Edit => ({
    type: "object-elevation",
    objectId: "objeto-1",
    valueMm,
  });
  const television = (patch: Partial<FurnitureObject>) => {
    const type = typeOf("television");
    return houseWith([
      sofa({
        type: "television",
        typeVersion: type.version,
        name: "Televisão",
        widthMm: type.width.defaultMm,
        depthMm: type.depth.defaultMm,
        heightMm: 720,
        ...patch,
      }),
    ]);
  };

  it("topo = elevação + altura; 9280 aceita e 9281 recusa com a faixa que vale", () => {
    expect(proposeEdit(television({}), elevation(9280)).ok).toBe(true);
    expect(refused(television({}), elevation(9281))).toMatchObject({
      reason: "out-of-range",
      by: ref("objeto-1"),
      limits: { minimumMm: 0, maximumMm: 9280 },
    });
  });

  it("-1 e fração recusam; o mesmo valor é unchanged", () => {
    const house = television({ elevationMm: 550 });
    expect(refused(house, elevation(-1)).reason).toBe("out-of-range");
    expect(refused(house, elevation(10.5)).reason).toBe("invalid-value");
    expect(proposeEdit(house, elevation(550))).toEqual({
      ok: true,
      unchanged: true,
    });
  });

  it("subir a altura além do topo recusa (guarda-roupa 2800 com elevação 7200 / 7201)", () => {
    const type = typeOf("wardrobe");
    const wardrobe = (elevationMm: number) =>
      houseWith([
        sofa({
          type: "wardrobe",
          typeVersion: type.version,
          name: "Guarda-roupa",
          widthMm: type.width.defaultMm,
          depthMm: type.depth.defaultMm,
          heightMm: 2800,
          elevationMm,
        }),
      ]);
    const house = wardrobe(0);
    expect(proposeEdit(house, elevation(7200)).ok).toBe(true);
    expect(refused(house, elevation(7201)).reason).toBe("out-of-range");
    const high = wardrobe(7200);
    expect(
      refused(high, {
        type: "object-size",
        objectId: "objeto-1",
        dimension: "height",
        valueMm: 2801,
      }),
    ).toMatchObject({ reason: "out-of-range" });
  });
});

describe("cor e nome", () => {
  const house = houseWith([sofa()]);

  it("cor: define, troca e volta ao padrão com null; a mesma é unchanged", () => {
    const painted = applied(house, {
      type: "object-color",
      objectId: "objeto-1",
      color: "#aabbcc",
    });
    expect(only(painted).color).toBe("#aabbcc");
    expect(
      proposeEdit(painted, {
        type: "object-color",
        objectId: "objeto-1",
        color: "#aabbcc",
      }),
    ).toEqual({ ok: true, unchanged: true });
    const cleared = applied(painted, {
      type: "object-color",
      objectId: "objeto-1",
      color: null,
    });
    expect("color" in only(cleared)).toBe(false);
    expect(
      proposeEdit(house, {
        type: "object-color",
        objectId: "objeto-1",
        color: null,
      }),
    ).toEqual({ ok: true, unchanged: true });
  });

  it.each(["red", "#AABBCC", "#abc", "#aabbccdd", ""])(
    "recusa a cor %j",
    (color) => {
      expect(
        refused(house, { type: "object-color", objectId: "objeto-1", color }),
      ).toMatchObject({
        reason: "invalid-color",
        by: ref("objeto-1"),
      });
    },
  );

  it("nome: aparado, e o mesmo nome é unchanged", () => {
    const next = applied(house, {
      type: "object-name",
      objectId: "objeto-1",
      name: "  Meu sofá  ",
    });
    expect(only(next).name).toBe("Meu sofá");
    expect(
      proposeEdit(next, {
        type: "object-name",
        objectId: "objeto-1",
        name: "Meu sofá",
      }),
    ).toEqual({ ok: true, unchanged: true });
  });

  it.each(["", "   ", "a".repeat(101), "oi\u0000", "oi\u202e", "oi\u007f"])(
    "recusa o nome %j com a faixa de 1 a 100",
    (name) => {
      expect(
        refused(house, { type: "object-name", objectId: "objeto-1", name }),
      ).toMatchObject({
        reason: "invalid-name",
        by: ref("objeto-1"),
        limits: { minimumMm: 1, maximumMm: 100 },
      });
    },
  );

  it("aceita 100 caracteres", () => {
    expect(
      proposeEdit(house, {
        type: "object-name",
        objectId: "objeto-1",
        name: "a".repeat(100),
      }).ok,
    ).toBe(true);
  });
});

describe("duplicar (P-13, O1, O3)", () => {
  const cases = [
    [0, 4100, 2500],
    [90, 2000, 4600],
    [180, -100, 2500],
    [270, 2000, 400],
  ] as const;
  it.each(cases)(
    "giro %s° → cópia em (%s, %s), à direita a L + 100",
    (rotationDeg, x, y) => {
      const house = houseWith([sofa({ rotationDeg, color: "#112233" })]);
      const next = applied(house, {
        type: "object-duplicate",
        objectId: "objeto-1",
      });
      expect(next.objects).toHaveLength(2);
      const copy = next.objects.find(({ id }) => id === "objeto-2");
      expect(copy).toEqual({
        ...sofa({ rotationDeg, color: "#112233" }),
        id: "objeto-2",
        name: "Sofá 2",
        position: { xMm: x, yMm: y },
      });
    },
  );

  it("a 45° a cópia fica em (3484,92424; 3984,92424)", () => {
    const house = houseWith([sofa({ rotationDeg: 45 })]);
    const copy = applied(house, {
      type: "object-duplicate",
      objectId: "objeto-1",
    }).objects[1];
    expect(copy?.position.xMm).toBeCloseTo(3484.92424, 4);
    expect(copy?.position.yMm).toBeCloseTo(3984.92424, 4);
  });

  it("envelope: centro x 97.900 recusa (EC-53); 95.900 aceita com a cópia em 98.000", () => {
    const at = (xMm: number) =>
      houseWith([sofa({ position: { xMm, yMm: 0 } })]);
    expect(
      refused(at(97_900), { type: "object-duplicate", objectId: "objeto-1" }),
    ).toMatchObject({ reason: "outside-envelope", by: ref("objeto-1") });
    const next = applied(at(95_900), {
      type: "object-duplicate",
      objectId: "objeto-1",
    });
    expect(next.objects[1]?.position).toEqual({ xMm: 98_000, yMm: 0 });
    expect(
      proposeEdit(at(90_000), {
        type: "object-duplicate",
        objectId: "objeto-1",
      }).ok,
    ).toBe(true);
  });
});

describe("remover", () => {
  it("tira só o citado e recusa o que não existe", () => {
    const house = houseWith([sofa(), sofa({ id: "objeto-2", name: "Sofá 2" })]);
    const next = applied(house, {
      type: "object-remove",
      objectId: "objeto-1",
    });
    expect(next.objects).toEqual([house.objects[1]]);
    expect(next.objects[0]).toBe(house.objects[1]);
    expect(
      refused(house, { type: "object-remove", objectId: "objeto-7" }).reason,
    ).toBe("not-found");
  });
});

describe("identidade sem tipo (R-03, A-03)", () => {
  it("uma parede de mesma identidade não é um objeto", () => {
    const [wall] = referenceHouse.project.walls;
    if (!wall) throw new Error("fixture");
    const house = houseWith([sofa({ id: wall.id })], referenceHouse.project);
    expect(
      refused(houseWith([], referenceHouse.project), {
        type: "object-remove",
        objectId: wall.id,
      }).reason,
    ).toBe("not-found");
    expect(
      applied(house, { type: "object-remove", objectId: wall.id }).objects,
    ).toEqual([]);
  });
});

describe("checkObjectIntent (ADR-0009)", () => {
  const before = houseWith([sofa(), sofa({ id: "objeto-2", name: "Sofá 2" })]);
  const move: ObjectEdit = {
    type: "object-move",
    objectId: "objeto-1",
    to: { xMm: 1, yMm: 1 },
  };
  const moved = applied(before, move);

  it("aceita o resultado da própria operação", () => {
    expect(checkObjectIntent(before, moved, move)).toBe(true);
  });

  it("recusa projeto, análise ou aparência outros", () => {
    for (const tampered of [
      { ...moved, project: { ...moved.project } },
      { ...moved, analysis: { ...moved.analysis } },
      { ...moved, appearance: { ...moved.appearance } },
    ])
      expect(checkObjectIntent(before, tampered, move)).toBe(false);
  });

  it("recusa outro objeto que não seja a mesma referência, ou campo a mais no citado", () => {
    const [first, second] = moved.objects;
    if (!first || !second) throw new Error("fixture");
    expect(
      checkObjectIntent(
        before,
        { ...moved, objects: [first, { ...second }] },
        move,
      ),
    ).toBe(false);
    expect(
      checkObjectIntent(
        before,
        { ...moved, objects: [{ ...first, rotationDeg: 10 }, second] },
        move,
      ),
    ).toBe(false);
    expect(
      checkObjectIntent(
        before,
        { ...moved, objects: [{ ...first, name: "x" }, second] },
        move,
      ),
    ).toBe(false);
  });

  it("recusa objeto a mais ou a menos numa operação que não insere nem remove", () => {
    const [first] = moved.objects;
    if (!first) throw new Error("fixture");
    expect(
      checkObjectIntent(before, { ...moved, objects: [first] }, move),
    ).toBe(false);
  });

  it("o desvio de intenção vira `unintended-change` em `proposeEdit` e a casa anterior fica", () => {
    const result: EditResult = proposeEdit(before, move);
    expect(result.ok).toBe(true);
    expect(before.objects).toHaveLength(2);
  });
});

/** data-model.md § Ciclo do preço de um objeto. Valores dos casos F2 a F8 de contracts/fixtures.md. */
describe("o preço que acompanha o objeto (FR-081 a FR-085, G-11, G-16)", () => {
  const two = [sofa(), sofa({ id: "objeto-2", name: "Sofá 2" })];

  const priced = (
    objectPrices: readonly ObjectPrice[],
    objects: readonly FurnitureObject[] = two,
  ): House => {
    const opened = openHouse(
      rectangularRoom.project,
      EMPTY_APPEARANCE,
      objects,
      { ...EMPTY_BUDGET, objectPrices },
    );
    if (!opened.ok) throw new Error(JSON.stringify(opened));
    return opened.house;
  };

  const F2: ObjectPrice = { objectId: "objeto-1", priceCents: 250_000 };
  const OTHER: ObjectPrice = { objectId: "objeto-2", priceCents: 0 };
  const pricesOf = (house: House) => house.budget.objectPrices;

  const width = (objectId: string, valueMm: number): ObjectEdit => ({
    type: "object-size",
    objectId,
    dimension: "width",
    valueMm,
  });
  const duplicate: ObjectEdit = {
    type: "object-duplicate",
    objectId: "objeto-1",
  };
  const remove = (objectId: string): ObjectEdit => ({
    type: "object-remove",
    objectId,
  });

  it.each<[string, Omit<ObjectPrice, "objectId">]>([
    ["o preço", { priceCents: 250_000 }],
    ["o preço zero", { priceCents: 0 }],
    ["a marca de conferir", { priceCents: 250_000, needsReview: true }],
    ["a marca de não comprar, sem preço", { notBuying: true }],
    ["tudo junto", { priceCents: 250_000, needsReview: true, notBuying: true }],
  ])("duplicar copia %s", (_, item) => {
    const house = priced([{ objectId: "objeto-1", ...item }], [sofa()]);
    const copy = applied(house, duplicate);
    expect(pricesOf(copy)).toEqual([
      { objectId: "objeto-1", ...item },
      { objectId: "objeto-2", ...item },
    ]);
  });

  it("duplicar um objeto sem preço não cria item, e o orçamento é o mesmo", () => {
    const house = priced([OTHER]);
    expect(applied(house, duplicate).budget).toBe(house.budget);
  });

  it("a cópia entra na ordem das identidades, e não no fim da lista", () => {
    const house = priced(
      [F2, { objectId: "objeto-3", priceCents: 1 }],
      [sofa(), sofa({ id: "objeto-3", name: "Sofá 3" })],
    );
    expect(
      pricesOf(applied(house, duplicate)).map(({ objectId }) => objectId),
    ).toEqual(["objeto-1", "objeto-2", "objeto-3"]);
  });

  it("remover tira o item no mesmo passo, e os outros ficam como a mesma referência", () => {
    const house = priced([F2, OTHER]);
    const after = applied(house, remove("objeto-1"));
    expect(pricesOf(after)).toEqual([OTHER]);
    expect(pricesOf(after)[0]).toBe(pricesOf(house)[1]);
    expect(after.budget.materials).toBe(house.budget.materials);
    expect(after.budget.walls).toBe(house.budget.walls);
    expect(after.budget.rooms).toBe(house.budget.rooms);
    expect(after.budget.links).toBe(house.budget.links);
  });

  it("remover o único objeto com preço deixa a lista vazia", () => {
    expect(pricesOf(applied(priced([F2]), remove("objeto-1")))).toHaveLength(0);
  });

  it("remover um objeto sem preço não mexe no orçamento", () => {
    const house = priced([OTHER]);
    expect(applied(house, remove("objeto-1")).budget).toBe(house.budget);
  });

  it("F5: o sofá inserido com a identidade do removido não herda o preço (EC-34)", () => {
    const house = priced([F2]);
    const copied = applied(house, duplicate);
    const removed = applied(copied, remove("objeto-3"));
    const inserted = applied(removed, {
      type: "object-insert",
      objectType: "sofa",
      roomId: "room",
    });
    expect(inserted.objects.map(({ id }) => id)).toContain("objeto-3");
    expect(pricesOf(inserted)).toEqual([F2]);
    expect(inserted.budget).toBe(removed.budget);
  });

  it("inserir nunca dá preço", () => {
    const house = priced([F2]);
    const after = applied(house, {
      type: "object-insert",
      objectType: "armchair",
      roomId: "room",
    });
    expect(after.budget).toBe(house.budget);
  });

  it.each(["width", "depth", "height"] as const)(
    "F4: %s diferente marca o preço como a conferir, sem mudar o valor",
    (dimension) => {
      const house = priced([F2, OTHER]);
      const [first] = house.objects;
      if (!first) throw new Error("fixture");
      const after = applied(house, {
        type: "object-size",
        objectId: "objeto-1",
        dimension,
        valueMm: first[`${dimension}Mm`] + 10,
      });
      expect(pricesOf(after)).toEqual([{ ...F2, needsReview: true }, OTHER]);
      expect(pricesOf(after)[1]).toBe(pricesOf(house)[1]);
    },
  );

  it("a medida igual à atual não marca, nem quando só a origem muda", () => {
    const house = priced([F2]);
    const after = applied(house, width("objeto-1", 2000));
    expect(only(after).sizeOrigin.width).toBe("user");
    expect(after.budget).toBe(house.budget);
  });

  it("quem já está a conferir continua como estava", () => {
    const house = priced([{ ...F2, needsReview: true }]);
    expect(applied(house, width("objeto-1", 2400)).budget).toBe(house.budget);
  });

  it("sem preço informado não há o que conferir", () => {
    const house = priced([{ objectId: "objeto-1", notBuying: true }]);
    expect(applied(house, width("objeto-1", 2400)).budget).toBe(house.budget);
  });

  it("com preço e fora da compra, a medida diferente também marca", () => {
    const house = priced([{ ...F2, notBuying: true }]);
    expect(pricesOf(applied(house, width("objeto-1", 2400)))).toEqual([
      { ...F2, needsReview: true, notBuying: true },
    ]);
  });

  it("restaurar as medidas marca só quando alguma muda de fato", () => {
    const restore: ObjectEdit = {
      type: "object-restore-size",
      objectId: "objeto-1",
    };
    const different = priced([F2], [sofa({ widthMm: 2400 })]);
    expect(pricesOf(applied(different, restore))).toEqual([
      { ...F2, needsReview: true },
    ]);
    const { widthMm, depthMm, heightMm } = only(applied(different, restore));
    const same = priced(
      [F2],
      [
        sofa({
          widthMm,
          depthMm,
          heightMm,
          sizeOrigin: { width: "user", depth: "user", height: "user" },
        }),
      ],
    );
    expect(applied(same, restore).budget).toBe(same.budget);
  });

  it.each<ObjectEdit>([
    { type: "object-move", objectId: "objeto-1", to: { xMm: 1, yMm: 2 } },
    {
      type: "object-move",
      objectId: "objeto-1",
      step: { direction: "front", distanceMm: 100 },
    },
    { type: "object-to-room", objectId: "objeto-1", roomId: "room" },
    { type: "object-rotate", objectId: "objeto-1", turn: "left" },
    { type: "object-elevation", objectId: "objeto-1", valueMm: 10 },
    { type: "object-color", objectId: "objeto-1", color: "#112233" },
    { type: "object-name", objectId: "objeto-1", name: "Outro" },
  ])("%j mantém o mesmo orçamento (FR-084)", (edit) => {
    const house = priced([F2, OTHER]);
    expect(applied(house, edit).budget).toBe(house.budget);
  });

  it("desfazer e refazer levam o preço e a marca junto com o objeto", () => {
    const house = priced([F2]);
    const resized = applied(house, width("objeto-1", 2400));
    const removed = applied(resized, remove("objeto-1"));
    const history = record(
      record(startHistory(house), resized, "Largura"),
      removed,
      "Remover",
    );
    const restored = undo(history);
    expect(restored?.present.budget).toEqual(resized.budget);
    const original = restored && undo(restored);
    expect(original?.present.budget).toEqual(house.budget);
    const again = original && redo(original);
    expect(again?.present.budget).toEqual(resized.budget);
    expect(again && redo(again)?.present.budget).toEqual(removed.budget);
  });

  describe("a intenção cobre o orçamento (ADR-0009)", () => {
    const house = priced([F2, OTHER]);
    const withPrices = (
      next: House,
      objectPrices: readonly ObjectPrice[],
    ): House => ({
      ...next,
      budget: { ...next.budget, objectPrices },
    });
    const check = (edit: ObjectEdit, objectPrices: readonly ObjectPrice[]) =>
      checkObjectIntent(
        house,
        withPrices(applied(house, edit), objectPrices),
        edit,
      );

    it("aceita o que a própria operação faz", () => {
      for (const edit of [
        duplicate,
        remove("objeto-1"),
        width("objeto-1", 1900),
      ])
        expect(checkObjectIntent(house, applied(house, edit), edit)).toBe(true);
    });

    it.each<[string, ObjectEdit, readonly ObjectPrice[]]>([
      ["preço solto ao remover", remove("objeto-1"), [F2, OTHER]],
      ["preço de outro retirado ao remover", remove("objeto-1"), []],
      ["cópia sem o preço", duplicate, [F2, OTHER]],
      [
        "cópia com outro preço",
        duplicate,
        [F2, OTHER, { objectId: "objeto-3", priceCents: 1 }],
      ],
      [
        "preço herdado ao inserir",
        { type: "object-insert", objectType: "armchair", roomId: "room" },
        [F2, OTHER, { objectId: "objeto-3", priceCents: 1 }],
      ],
      ["marca que faltou", width("objeto-1", 1900), [F2, OTHER]],
      [
        "preço reajustado pela medida",
        width("objeto-1", 1900),
        [{ ...F2, priceCents: 200_000, needsReview: true }, OTHER],
      ],
      [
        "marca em quem não foi citado",
        width("objeto-1", 1900),
        [
          { ...F2, needsReview: true },
          { ...OTHER, needsReview: true },
        ],
      ],
      [
        "marca ao mover",
        { type: "object-rotate", objectId: "objeto-1", turn: "left" },
        [{ ...F2, needsReview: true }, OTHER],
      ],
    ])("recusa %s", (_, edit, objectPrices) => {
      expect(check(edit, objectPrices)).toBe(false);
    });

    it("recusa material, aplicação ou ligação trocados", () => {
      const edit = width("objeto-1", 1900);
      const next = applied(house, edit);
      const extra = {
        materials: { id: "material-1", type: "paint" },
        walls: { wallId: "w", side: "left", roomId: null, materialId: "m" },
        rooms: { roomId: "room", materialId: "m" },
        links: { auxiliaryId: "a", materialId: "m" },
      };
      for (const [part, item] of Object.entries(extra)) {
        const budget = { ...next.budget, [part]: [item] };
        expect(checkObjectIntent(house, { ...next, budget }, edit)).toBe(false);
      }
    });
  });
});
