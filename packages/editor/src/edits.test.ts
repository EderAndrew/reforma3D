import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import {
  MAX_WALL_HEIGHT_MM,
  MAX_WALL_THICKNESS_MM,
  MIN_WALL_HEIGHT_MM,
  MIN_WALL_THICKNESS_MM,
} from "@repo/geometry/limits";
import { validateProject } from "@repo/geometry/validation";
import { describe, expect, it } from "vitest";
import { type Edit, proposeEdit } from "./edits.ts";
import { type House, openHouse } from "./house.ts";

/** Valores feitos à mão em specs/004-interactive-residential-editor/contracts/fixtures.md, E5 e E6. */

const opened = openHouse(referenceHouse.project);
if (!opened.ok) throw new Error(opened.reason);
const { house } = opened;

function edited(edit: Edit, from: House = house) {
  const result = proposeEdit(from, edit);
  if (!result.ok) throw new Error(`Recusada: ${result.rejection.reason}`);
  if (result.unchanged) throw new Error("Sem efeito.");
  return result;
}
function rejected(edit: Edit, from: House = house) {
  const result = proposeEdit(from, edit);
  if (result.ok) throw new Error("A alteração foi aceita.");
  return result.rejection;
}

const size = (
  wallId: string,
  field: "height" | "thickness",
  valueMm: number,
): Edit => ({ type: "wall-size", wallId, field, valueMm });

const wallOf = ({ project }: House, id: string) =>
  project.walls.find((wall) => wall.id === id);
const areasOf = ({ analysis }: House) =>
  Object.fromEntries(
    analysis.rooms.map((room) => [
      room.id,
      room.available ? expect.closeTo(room.usableAreaMm2, 2) : null,
    ]),
  );

describe("wall-size: altura (E6)", () => {
  const result = edited(size("middle", "height", 3000));

  it("só a altura dela muda, com origem do usuário e sem confirmação (FR-070)", () => {
    expect(wallOf(result.house, "middle")?.height).toEqual({
      value: 3000,
      source: "user",
      status: "unconfirmed",
    });
    expect(areasOf(result.house)).toEqual(areasOf(house));
    const bedroom = result.house.analysis.surfaces.find(
      ({ wallId, space }) =>
        wallId === "middle" &&
        space.kind === "room" &&
        space.roomId === "bedroom",
    );
    // 3,50 × 3,00.
    expect(bedroom).toMatchObject({
      grossAreaMm2: expect.closeTo(10_500_000, 2) as unknown,
    });
  });

  it("os efeitos dizem o que perdeu a confirmação, e nada mais", () => {
    expect(result.effects).toEqual({
      kind: "geometry",
      resizedRoomIds: [],
      repositionedOpeningIds: [],
      unconfirmed: [{ entity: "wall", id: "middle", field: "height" }],
      divergentDimensionIds: [],
    });
  });

  it.each([
    ["height", MIN_WALL_HEIGHT_MM],
    ["thickness", MIN_WALL_THICKNESS_MM],
  ] as const)(
    "%s mínima, incomum e diferente da vizinha, é aceita sem aviso (EC-20, EC-23)",
    (field, valueMm) => {
      const result = edited(size("bath-west", field, valueMm));
      expect(wallOf(result.house, "bath-west")?.[field].value).toBe(valueMm);
    },
  );
});

describe("wall-size: espessura (E6, EC-21)", () => {
  it("0,15 m: metade para cada lado, e a cota passa a divergir", () => {
    const result = edited(size("middle", "thickness", 150));
    expect({
      living: 22_205_000,
      kitchen: 13_512_500,
      bedroom: 13_912_500,
      bathroom: 5_000_000,
      laundry: 4_687_500,
    }).toEqual(areasOf(result.house));
    expect(result.effects).toMatchObject({
      resizedRoomIds: ["bedroom", "kitchen", "laundry", "living"],
      divergentDimensionIds: ["bedroom-width"],
    });
    expect(result.house.project.dimensions).toEqual(house.project.dimensions);
  });

  it("0,12 m: a cota continua compatível, e a espessura, não confirmada (EC-34)", () => {
    const result = edited(size("middle", "thickness", 120));
    expect(result.house.analysis.dimensions[0]).toMatchObject({
      calculatedMm: expect.closeTo(3990, 6) as unknown,
      classification: "within-tolerance",
    });
    expect(wallOf(result.house, "middle")?.thickness.status).toBe(
      "unconfirmed",
    );
    expect(result.effects.divergentDimensionIds).toEqual([]);
  });

  it("uma cota não confirmada também passa a divergir (L-16)", () => {
    const { project } = referenceHouse;
    const unconfirmed = openHouse({
      ...project,
      dimensions: project.dimensions.map((dimension) => ({
        ...dimension,
        status: "unconfirmed",
      })),
    });
    if (!unconfirmed.ok) throw new Error(unconfirmed.reason);
    expect(
      edited(size("middle", "thickness", 150), unconfirmed.house).effects
        .divergentDimensionIds,
    ).toEqual(["bedroom-width"]);
  });

  it("uma cota que já divergia não é anunciada de novo", () => {
    const first = edited(size("middle", "thickness", 150)).house;
    expect(
      edited(size("middle", "thickness", 160), first).effects
        .divergentDimensionIds,
    ).toEqual([]);
  });
});

describe("recusas: a casa recebida não muda (FR-051)", () => {
  it("altura em que as aberturas não cabem cita todas, com o limite (E5, EC-22)", () => {
    const rejection = rejected(size("south", "height", 2000));
    expect(rejection.reason).toBe("invalid-project");
    expect(
      rejection.issues.map(({ code, entityId, details }) => [
        code,
        entityId,
        details.limitMm,
        details.reachedMm,
      ]),
    ).toEqual([
      ["opening.out_of_bounds", "front-door", 2000, 2100],
      ["opening.out_of_bounds", "living-window", 2000, 2100],
    ]);
  });

  it.each([
    ["height", MIN_WALL_HEIGHT_MM, MAX_WALL_HEIGHT_MM],
    ["thickness", MIN_WALL_THICKNESS_MM, MAX_WALL_THICKNESS_MM],
  ] as const)("%s fora da faixa traz os limites", (field, min, max) => {
    for (const valueMm of [min - 1, max + 1, 0, -1])
      expect(rejected(size("bath-west", field, valueMm))).toEqual({
        reason: "out-of-range",
        by: { entity: "wall", id: "bath-west" },
        limits: { minimumMm: min, maximumMm: max },
        issues: [],
      });
  });

  it.each([Number.NaN, Infinity, -Infinity])(
    "%d nunca chega ao candidato (SEC-001)",
    (valueMm) => {
      expect(rejected(size("middle", "height", valueMm))).toMatchObject({
        reason: "invalid-value",
      });
    },
  );

  it("parede inexistente", () => {
    expect(rejected(size("nowhere", "height", 3000))).toMatchObject({
      reason: "not-found",
      by: { entity: "wall", id: "nowhere" },
    });
  });

  it("nada na casa recebida é alterado", () => {
    const snapshot = JSON.stringify(house);
    rejected(size("south", "height", 2000));
    edited(size("south", "height", 3000));
    expect(JSON.stringify(house)).toBe(snapshot);
  });
});

describe("proposeEdit", () => {
  it("valor igual não é alteração, nem para uma medida não confirmada (EC-19)", () => {
    expect(proposeEdit(house, size("middle", "height", 2700))).toEqual({
      ok: true,
      unchanged: true,
    });
    const { house: tall } = edited(size("middle", "height", 3000));
    expect(proposeEdit(tall, size("middle", "height", 3000))).toEqual({
      ok: true,
      unchanged: true,
    });
  });

  it("o resultado é um projeto válido, e repetir dá o mesmo (NFR-002)", () => {
    const edit = size("east", "thickness", 200);
    const { house: result } = edited(edit);
    expect(validateProject(result.project).ok).toBe(true);
    expect(edited(edit).house).toEqual(result);
  });

  it("a aparência escolhida continua na casa", () => {
    const painted = openHouse(referenceHouse.project, {
      walls: [],
      floors: [{ roomId: "bedroom", color: "#dcbf9c" }],
    });
    if (!painted.ok) throw new Error(painted.reason);
    expect(
      edited(size("middle", "height", 3000), painted.house).house.appearance,
    ).toEqual(painted.house.appearance);
  });
});
