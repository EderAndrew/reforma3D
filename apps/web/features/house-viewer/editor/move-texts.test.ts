import type { Clearance } from "@repo/geometry/clearances";
import { describe, expect, it } from "vitest";

import { previewLinesOf, sideLabelOf } from "./move-texts";

const names = {
  room: (id: string) =>
    ({ bedroom: "Quarto", laundry: "Lavanderia", living: "Sala de estar" })[
      id
    ] ?? id,
  wall: (id: string) => `Parede ${id}`,
};
const clearance = (
  roomId: string,
  wallId: string | null,
  distanceMm: number,
): Clearance => ({
  side: "right",
  roomId,
  opposite: wallId === null ? null : { wallId, distanceMm },
  stretchLengthMm: 1000,
});

describe("sideLabelOf (FR-088)", () => {
  it.each([
    [[], "Para fora"],
    [["bedroom"], "Para o lado de Quarto"],
    [["bedroom", "laundry"], "Para o lado de Quarto e Lavanderia"],
    [
      ["bedroom", "laundry", "living"],
      "Para o lado de Quarto, Lavanderia e Sala de estar",
    ],
  ])("%j", (roomIds, text) => {
    expect(sideLabelOf({ roomIds }, names)).toBe(text);
  });
});

describe("previewLinesOf (E13, FR-106)", () => {
  it("a mesma parede oposta: antes → depois", () => {
    expect(
      previewLinesOf(
        [clearance("bedroom", "east", 4000)],
        [clearance("bedroom", "east", 3900)],
        names,
      ),
    ).toEqual(["Quarto: 4,00 → 3,90 m"]);
  });

  it("parede oposta diferente: cita as duas", () => {
    expect(
      previewLinesOf(
        [clearance("living", "north", 6100)],
        [clearance("living", "partition", 6300)],
        names,
      ),
    ).toEqual([
      "Sala de estar: 6,10 m até Parede north → 6,30 m até Parede partition",
    ]);
  });

  it("sem face à vista", () => {
    expect(
      previewLinesOf(
        [clearance("living", null, 0)],
        [clearance("living", "north", 6300)],
        names,
      ),
    ).toEqual(["Sala de estar: sem parede à frente → 6,30 m até Parede north"]);
  });

  it("linhas iguais aparecem uma vez, e cada ambiente tem a sua", () => {
    const [a, b] = [
      previewLinesOf(
        [clearance("living", "n", 5900), clearance("living", "n", 5900)],
        [clearance("living", "n", 6000), clearance("living", "n", 6000)],
        names,
      ),
      previewLinesOf(
        [
          clearance("bedroom", "east", 4000),
          clearance("laundry", "bath", 1900),
        ],
        [
          clearance("bedroom", "east", 3900),
          clearance("laundry", "bath", 1800),
        ],
        names,
      ),
    ];
    expect(a).toEqual(["Sala de estar: 5,90 → 6,00 m"]);
    expect(b).toEqual(["Quarto: 4,00 → 3,90 m", "Lavanderia: 1,90 → 1,80 m"]);
  });
});
