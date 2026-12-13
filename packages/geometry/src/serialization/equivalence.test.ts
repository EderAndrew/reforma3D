import { describe, expect, it } from "vitest";
import { dimensionedRoom } from "../fixtures/dimensions.ts";
import { integratedRooms } from "../fixtures/integrated.ts";
import { doorAndWindow } from "../fixtures/openings.ts";
import { rectangularRoom } from "../fixtures/rooms.ts";
import { reverseWall } from "../project/reverse-wall.ts";
import type { Draft, Project } from "../project/types.ts";
import { areEquivalent } from "./equivalence.ts";

/** Todos os campos em ordem contrária, em todos os níveis. */
function reverseFields(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(reverseFields);
  if (typeof value !== "object" || value === null) return value;
  return Object.fromEntries(
    Object.entries(value)
      .toReversed()
      .map(([key, item]) => [key, reverseFields(item)]),
  );
}

const complete: Project = {
  ...integratedRooms.project,
  openings: doorAndWindow.project.openings,
  dimensions: dimensionedRoom.project.dimensions,
};

describe("ignora a ordem (FR-105)", () => {
  it("dos campos", () => {
    const other = reverseFields(complete) as Project;
    expect(Object.keys(other)[0]).toBe("dimensions");
    expect(areEquivalent(complete, other)).toBe(true);
  });

  it.each([
    "walls",
    "rooms",
    "openings",
    "virtualBoundaries",
    "dimensions",
  ] as const)("de %s", (collection) => {
    const base = {
      ...complete,
      virtualBoundaries: [
        ...complete.virtualBoundaries,
        ...complete.virtualBoundaries.map((item) => ({ ...item, id: "v2" })),
      ],
    };
    const other = { ...base, [collection]: base[collection].toReversed() };
    expect(other).not.toEqual(base);
    expect(areEquivalent(base, other)).toBe(true);
  });

  it("das faces do ambiente, dos ambientes do limite virtual e dos lados da cota", () => {
    const other: Project = {
      ...complete,
      rooms: complete.rooms.map((room) => ({
        ...room,
        walls: room.walls.toReversed(),
      })),
      virtualBoundaries: complete.virtualBoundaries.map((item) => ({
        ...item,
        roomIds: [item.roomIds[1], item.roomIds[0]],
      })),
      dimensions: complete.dimensions.map((item) => ({
        ...item,
        from: item.to,
        to: item.from,
      })),
    };
    expect(areEquivalent(complete, other)).toBe(true);
  });

  it("não depende da identidade em memória nem altera a entrada", () => {
    const copy = structuredClone(complete);
    expect(areEquivalent(complete, copy)).toBe(true);
    expect(complete).toEqual(copy);
  });

  it("−0 e 0 são a mesma medida", () => {
    const [south, ...others] = rectangularRoom.project.walls;
    if (!south) throw new Error("fixture sem paredes");
    const at = (value: number): Project => ({
      ...rectangularRoom.project,
      walls: [
        { ...south, baseElevation: { ...south.baseElevation, value } },
        ...others,
      ],
    });
    expect(areEquivalent(at(0), at(-0))).toBe(true);
  });
});

describe("percebe diferenças reais", () => {
  const changeFirst = (
    collection:
      "walls" | "rooms" | "openings" | "virtualBoundaries" | "dimensions",
    changes: object,
  ): Project => ({
    ...complete,
    [collection]: complete[collection].map((item, index) =>
      index === 0 ? { ...item, ...changes } : item,
    ),
  });
  const measure = (value: unknown, changes: object = {}) => ({
    value,
    source: "user",
    status: "confirmed",
    ...changes,
  });

  it.each<[string, Project]>([
    ["nome do projeto", { ...complete, name: "Outro" }],
    ["identificador", changeFirst("walls", { id: "other" })],
    ["medida", changeFirst("walls", { height: measure(2700.000001) })],
    [
      "origem",
      changeFirst("walls", { height: measure(2700, { source: "plan" }) }),
    ],
    [
      "confirmação",
      changeFirst("walls", {
        height: measure(2700, { status: "unconfirmed" }),
      }),
    ],
    [
      "lado citado",
      changeFirst("rooms", { walls: [{ wallId: "south", side: "right" }] }),
    ],
    ["tipo da abertura", changeFirst("openings", { type: "passage" })],
    [
      "ambientes do limite",
      changeFirst("virtualBoundaries", { roomIds: ["living", "x"] }),
    ],
    [
      "faces da cota",
      changeFirst("dimensions", { to: { wallId: "north", side: "left" } }),
    ],
    ["valor da cota", changeFirst("dimensions", { value: 4001 })],
    ["uma parede a menos", { ...complete, walls: complete.walls.slice(1) }],
    [
      "uma parede repetida",
      {
        ...complete,
        walls: [...complete.walls, ...complete.walls.slice(0, 1)],
      },
    ],
  ])("%s", (_, other) => {
    expect(areEquivalent(complete, other)).toBe(false);
    expect(areEquivalent(other, complete)).toBe(false);
  });

  it("textos com separadores não se confundem", () => {
    const citing = (one: string, other: string) =>
      changeFirst("virtualBoundaries", { roomIds: [one, other] });
    expect(areEquivalent(citing("a,b", "c"), citing("a", "b,c"))).toBe(false);
    expect(areEquivalent(citing('a","b', "c"), citing("a", 'b","c'))).toBe(
      false,
    );
  });

  it("uma parede em sentido oposto tem as mesmas medidas, mas é outro dado", () => {
    const reversed = reverseWall(complete, "south");
    if (!reversed.ok) throw new Error("não inverteu");
    expect(areEquivalent(complete, reversed.value)).toBe(false);
  });

  it("um rascunho nunca equivale a um projeto, e se compara com outro", () => {
    const draft: Draft = { ...complete, kind: "draft" };
    expect(areEquivalent(complete, draft)).toBe(false);
    expect(
      areEquivalent(draft, { ...draft, walls: draft.walls.toReversed() }),
    ).toBe(true);
  });
});
