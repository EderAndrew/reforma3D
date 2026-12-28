import { describe, expect, it } from "vitest";
import { checkBudget, type BudgetRefs } from "./budget.ts";
import {
  BASE_RESIDUE_MM,
  BASE_RESIDUE_MM2,
  MAX_APPLICATIONS,
  MAX_LINKS,
  MAX_MATERIALS,
  MAX_NOTE_LENGTH,
  MAX_OBJECT_PRICES,
  MAX_PACKAGES,
  MAX_PRICE_CENTS,
} from "./limits.ts";

const range = (length: number) => Array.from({ length }, (_, index) => index);

const refs: BudgetRefs = {
  hasStretch: () => true,
  roomIds: new Set(range(3_001).map((n) => `room-${String(n)}`)),
  objectIds: new Set(range(201).map((n) => `objeto-${String(n + 1)}`)),
};

const materials = (count: number, type: (index: number) => string) =>
  range(count).map((index) => ({
    id: `material-${String(index + 1)}`,
    type: type(index),
    name: "m",
  }));

const paintAndFloor = materials(2, (index) =>
  index === 0 ? "paint" : "floor",
);
const walls = (count: number) =>
  range(count).map((n) => ({
    wallId: `wall-${String(n)}`,
    side: "left",
    roomId: "room-0",
    materialId: "material-1",
  }));
const rooms = (count: number) =>
  range(count).map((n) => ({
    roomId: `room-${String(n)}`,
    materialId: "material-2",
  }));

const check = (parts: object) =>
  checkBudget(
    {
      materials: paintAndFloor,
      walls: [],
      rooms: [],
      links: [],
      objectPrices: [],
      ...parts,
    },
    refs,
  );
const tooMany = (part: string) => ({
  ok: false,
  problem: { kind: "too-many", part },
});

describe("limites (contracts/limits.md)", () => {
  it("as constantes aprovadas", () => {
    expect({
      MAX_MATERIALS,
      MAX_APPLICATIONS,
      MAX_LINKS,
      MAX_OBJECT_PRICES,
      MAX_PACKAGES,
      MAX_PRICE_CENTS,
      MAX_NOTE_LENGTH,
      BASE_RESIDUE_MM2,
      BASE_RESIDUE_MM,
    }).toEqual({
      MAX_MATERIALS: 100,
      MAX_APPLICATIONS: 3_000,
      MAX_LINKS: 200,
      MAX_OBJECT_PRICES: 200,
      MAX_PACKAGES: 100_000,
      MAX_PRICE_CENTS: 99_999_999,
      MAX_NOTE_LENGTH: 200,
      BASE_RESIDUE_MM2: 1,
      BASE_RESIDUE_MM: 0.001,
    });
  });

  it("2.999, 3.000 e 3.001 aplicações, somando paredes e ambientes", () => {
    expect(check({ walls: walls(2_000), rooms: rooms(999) }).ok).toBe(true);
    expect(check({ walls: walls(2_000), rooms: rooms(1_000) }).ok).toBe(true);
    expect(check({ walls: walls(2_000), rooms: rooms(1_001) })).toEqual(
      tooMany("rooms"),
    );
    expect(check({ walls: walls(3_000) }).ok).toBe(true);
    expect(check({ walls: walls(3_001) })).toEqual(tooMany("walls"));
    expect(check({ rooms: rooms(3_001) })).toEqual(tooMany("rooms"));
  });

  it("199, 200 e 201 ligações", () => {
    const all = materials(100, (index) => (index < 3 ? "auxiliary" : "floor"));
    const links = range(201).map((n) => ({
      auxiliaryId: `material-${String((n % 3) + 1)}`,
      materialId: `material-${String(Math.floor(n / 3) + 4)}`,
    }));
    const withLinks = (count: number) =>
      check({ materials: all, links: links.slice(0, count) });
    expect(withLinks(199).ok).toBe(true);
    expect(withLinks(200).ok).toBe(true);
    expect(withLinks(201)).toEqual(tooMany("links"));
  });

  it("100 e 101 materiais", () => {
    expect(check({ materials: materials(100, () => "paint") }).ok).toBe(true);
    expect(check({ materials: materials(101, () => "paint") })).toEqual(
      tooMany("materials"),
    );
  });

  it("200 e 201 preços de objetos", () => {
    const prices = (count: number) =>
      range(count).map((n) => ({
        objectId: `objeto-${String(n + 1)}`,
        priceCents: 1,
      }));
    expect(check({ objectPrices: prices(200) }).ok).toBe(true);
    expect(check({ objectPrices: prices(201) })).toEqual(
      tooMany("objectPrices"),
    );
  });

  it("a contagem é recusada antes de ler os itens (SEC-002, SEC-012)", () => {
    for (const [part, count] of [
      ["materials", 101],
      ["walls", 3_001],
      ["rooms", 3_001],
      ["links", 201],
      ["objectPrices", 201],
    ] as const) {
      const unread = new Array<unknown>(count);
      Object.defineProperty(unread, 0, {
        get: () => {
          throw new Error("item lido");
        },
      });
      expect(check({ [part]: unread })).toEqual(tooMany(part));
    }
  });

  it("os limites podem ser reduzidos por quem chama, com os reais por padrão (G-15)", () => {
    const limits = {
      materials: 1,
      applications: 1,
      links: 0,
      objectPrices: 0,
    };
    const input = {
      materials: paintAndFloor,
      walls: [],
      rooms: [],
      links: [],
      objectPrices: [],
    };
    expect(checkBudget(input, refs, limits)).toEqual(tooMany("materials"));
    expect(checkBudget(input, refs).ok).toBe(true);
  });
});
