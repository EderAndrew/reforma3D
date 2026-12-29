import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { reverseWall } from "@repo/geometry/reverse-wall";
import {
  MAX_DIMENSION_VALUE_MM,
  MAX_OPENING_SIZE_MM,
  MAX_WALL_HEIGHT_MM,
  MAX_WALL_THICKNESS_MM,
  MIN_WALL_HEIGHT_MM,
  MIN_WALL_THICKNESS_MM,
} from "@repo/geometry/limits";
import { openingGapOf } from "@repo/geometry/opening-position";
import { validateProject } from "@repo/geometry/validation";
import {
  adjacentRooms,
  diagonalRoom,
  lShapedRoom,
  rectangularRoom,
} from "@repo/geometry/fixtures/rooms";
import { partitionedRoom } from "@repo/geometry/fixtures/integrated";
import type { MeasurementRef, Project } from "@repo/geometry/project";
import { addPaint, apply, applyE1, openWith } from "../tests/budget-house.ts";
import { budgetRefsOf, withoutLostSurfaces } from "./budget-refs.ts";
import { describe, expect, it, vi } from "vitest";
import { type ConfirmItem, type Edit, proposeEdit } from "./edits.ts";
import { record, startHistory, undo } from "./history.ts";
import { type House, openHouse } from "./house.ts";

const unchecked = vi.hoisted(() => ({ on: false }));
// Com `unchecked.on`, o Geometry Core não aplica a regra de obstáculos (R-07): o candidato é o deslocamento puro.
vi.mock("@repo/geometry/move-wall", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("@repo/geometry/move-wall")>();
  return {
    ...original,
    moveWall: (
      project: Project,
      request: Parameters<typeof original.moveWall>[1],
    ) => {
      if (!unchecked.on) return original.moveWall(project, request);
      const probe = original.moveWall(project, { ...request, distanceMm: 10 });
      if (!probe.ok) return probe;
      return plainShift(project, request, probe.project);
    },
  };
});

interface Ends {
  start: Measured;
  end: Measured;
}
interface Measured {
  value: { x: number; y: number };
  source: string;
  status: string;
}

/** O deslocamento sem regra nenhuma: a parede e o que encosta nela andam, e o resto fica. */
function plainShift(
  project: Project,
  { wallId, distanceMm }: { wallId: string; distanceMm: number },
  probe: Project,
) {
  const wall = project.walls.find(({ id }) => id === wallId);
  const probed = probe.walls.find(({ id }) => id === wallId);
  if (!wall || !probed) throw new Error("parede");
  const axis = wall.start.value.x === wall.end.value.x ? "x" : "y";
  const sign = Math.sign(probed.start.value[axis] - wall.start.value[axis]);
  const shift = sign * distanceMm;
  const along = axis === "x" ? "y" : "x";
  const low = Math.min(wall.start.value[along], wall.end.value[along]);
  const high = Math.max(wall.start.value[along], wall.end.value[along]);
  const old = wall.start.value[axis];
  const changed: MeasurementRef[] = [];
  const slide = (
    entity: "wall" | "virtualBoundary",
    id: string,
    item: Ends,
    mine: boolean,
  ): Ends => {
    const result = { ...item };
    for (const field of ["start", "end"] as const) {
      const { value } = item[field];
      const sits =
        mine ||
        (Math.abs(value[axis] - old) <= 1 &&
          value[along] >= low - 1 &&
          value[along] <= high + 1);
      if (!sits) continue;
      changed.push({ entity, id, field });
      result[field] = {
        value: { ...value, [axis]: value[axis] + shift },
        source: "user",
        status: "unconfirmed",
      };
    }
    return result;
  };
  const walls = project.walls.map((item) => {
    const isOther = item.id !== wallId;
    const sliding = slide("wall", item.id, item, !isOther);
    return isOther && sliding.start === item.start && sliding.end === item.end
      ? item
      : { ...item, ...sliding };
  });
  const virtualBoundaries = project.virtualBoundaries.map((item) => ({
    ...item,
    ...slide("virtualBoundary", item.id, item, false),
  }));
  const openings = project.openings.map((item) => {
    const host = project.walls.find(({ id }) => id === item.wallId);
    const moved = walls.find(({ id }) => id === item.wallId);
    if (!host || !moved || host === moved || host.id === wallId) return item;
    const dir = Math.sign(host.end.value[axis] - host.start.value[axis]);
    const startMoved = moved.start.value[axis] !== host.start.value[axis];
    if (!startMoved || dir === 0) return item;
    changed.push({ entity: "opening", id: item.id, field: "offset" });
    return {
      ...item,
      offset: {
        value: item.offset.value - dir * shift,
        source: "derived" as const,
        status: "unconfirmed" as const,
      },
    };
  });
  return {
    ok: true as const,
    project: { ...project, walls, virtualBoundaries, openings },
    changed,
  };
}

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
      relinkedOpeningIds: [],
      unconfirmed: [{ entity: "wall", id: "middle", field: "height" }],
      divergentDimensionIds: [],
      object: null,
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
      object: null,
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

const openingOf = ({ project }: House, id: string) =>
  project.openings.find((opening) => opening.id === id);
const openingAnalysis = ({ analysis }: House, id: string) => {
  const opening = analysis.openings.find((item) => item.id === id);
  if (!opening?.available) throw new Error(`${id} indisponível`);
  return opening;
};
const opening = (
  openingId: string,
  field: "width" | "height" | "elevation",
  valueMm: number,
): Edit => ({ type: "opening-size", openingId, field, valueMm });

describe("opening-size (E6)", () => {
  const result = edited(opening("bedroom-door", "width", 900));

  it("a largura passa a ser 0,90, do usuário e não confirmada, e o vão é 0,90 × 2,10", () => {
    expect(openingOf(result.house, "bedroom-door")?.width).toEqual({
      value: 900,
      source: "user",
      status: "unconfirmed",
    });
    expect(openingAnalysis(result.house, "bedroom-door")).toMatchObject({
      widthMm: 900,
      heightMm: 2100,
      areaMm2: expect.closeTo(1_890_000, 2) as unknown,
    });
  });

  it("o início fica parado: a posição continua 0,575 e confirmada (FR-063, P-07)", () => {
    expect(openingOf(result.house, "bedroom-door")?.offset).toEqual(
      openingOf(house, "bedroom-door")?.offset,
    );
    expect(openingAnalysis(result.house, "bedroom-door").offsetMm).toBe(575);
    expect(result.effects).toEqual({
      kind: "geometry",
      resizedRoomIds: [],
      repositionedOpeningIds: [],
      relinkedOpeningIds: [],
      unconfirmed: [{ entity: "opening", id: "bedroom-door", field: "width" }],
      divergentDimensionIds: [],
      object: null,
    });
  });

  it("nenhuma outra abertura nem parede muda (FR-053)", () => {
    for (const other of house.project.openings)
      if (other.id !== "bedroom-door")
        expect(openingOf(result.house, other.id)).toEqual(other);
    expect(result.house.project.walls).toEqual(house.project.walls);
  });

  it("altura e elevação de janela também mudam só o campo", () => {
    const taller = edited(opening("living-window", "height", 1300)).house;
    expect(openingOf(taller, "living-window")).toMatchObject({
      height: { value: 1300, source: "user", status: "unconfirmed" },
      elevation: openingOf(house, "living-window")?.elevation,
      width: openingOf(house, "living-window")?.width,
    });
    const higher = edited(opening("living-window", "elevation", 1000)).house;
    expect(openingOf(higher, "living-window")?.elevation).toEqual({
      value: 1000,
      source: "user",
      status: "unconfirmed",
    });
  });

  it("com a parede invertida, o início parado é o da parede como está (EC-14)", () => {
    const flipped = reverseWall(house.project, "middle");
    if (!flipped.ok) throw new Error("reverseWall");
    const opened = openHouse(flipped.value);
    if (!opened.ok) throw new Error(opened.reason);
    const before = openingOf(opened.house, "bedroom-door")?.offset;
    const after = edited(opening("bedroom-door", "width", 900), opened.house);
    expect(openingOf(after.house, "bedroom-door")?.offset).toEqual(before);
    expect(openingAnalysis(after.house, "bedroom-door").widthMm).toBe(900);
  });

  it("valor igual não é alteração", () => {
    expect(proposeEdit(house, opening("bedroom-door", "width", 800))).toEqual({
      ok: true,
      unchanged: true,
    });
  });
});

describe("opening-size: vão diante de um limite virtual (FR-067)", () => {
  // `kitchen-window`, em `west`: de 5,70 m a 4,50 m, contados do norte. O limite entre a cozinha e a sala está a
  // 3,80 m do chão: a janela o toca com 1,90 m e o cruza com 2,00 m.
  it("tocar o limite não liga a janela à sala", () => {
    expect(
      edited(opening("kitchen-window", "width", 1900)).effects
        .relinkedOpeningIds,
    ).toEqual([]);
  });

  it("cruzar o limite é aceito, e a janela passa a dar também para a sala, informado", () => {
    const result = edited(opening("kitchen-window", "width", 2000));
    expect(result.effects.relinkedOpeningIds).toEqual(["kitchen-window"]);
    expect(openingOf(result.house, "kitchen-window")?.offset).toEqual(
      openingOf(house, "kitchen-window")?.offset,
    );
  });
});

describe("opening-size: recusas, sem mudar outra abertura (FR-069, EC-54)", () => {
  it.each([
    ["front-door", 1300, "opening.junction_conflict"],
    ["laundry-passage", 2200, "opening.out_of_bounds"],
  ] as const)(
    "%s com %d não cabe: nada é deslocado nem reduzido",
    (id, valueMm, code) => {
      const snapshot = JSON.stringify(house);
      const rejection = rejected(opening(id, "width", valueMm));
      expect(rejection.reason).toBe("invalid-project");
      expect(rejection.issues.map((issue) => issue.code)).toContain(code);
      expect(JSON.stringify(house)).toBe(snapshot);
    },
  );

  it("altura maior que a da parede cita a abertura e o limite", () => {
    const rejection = rejected(opening("front-door", "height", 2800));
    expect(rejection.issues).toMatchObject([
      {
        code: "opening.out_of_bounds",
        entityId: "front-door",
        details: { limitMm: 2700, reachedMm: 2800 },
      },
    ]);
  });

  it.each(["width", "height"] as const)(
    "%s zero, negativa ou acima do limite traz a faixa (FR-046)",
    (field) => {
      for (const valueMm of [0, -1, MAX_OPENING_SIZE_MM + 1])
        expect(rejected(opening("front-door", field, valueMm))).toEqual({
          reason: "out-of-range",
          by: { entity: "opening", id: "front-door" },
          limits: { minimumMm: 1, maximumMm: MAX_OPENING_SIZE_MM },
          issues: [],
        });
    },
  );

  it("elevação negativa e valores que não são número", () => {
    expect(rejected(opening("living-window", "elevation", -1))).toMatchObject({
      reason: "out-of-range",
    });
    for (const valueMm of [Number.NaN, Infinity])
      expect(
        rejected(opening("living-window", "width", valueMm)),
      ).toMatchObject({ reason: "invalid-value" });
  });

  it("porta com elevação fica no piso (FR-077 do Geometry Core)", () => {
    expect(rejected(opening("front-door", "elevation", 100))).toMatchObject({
      reason: "invalid-project",
      issues: [{ code: "opening.elevation_not_zero" }],
    });
  });

  it("abertura inexistente", () => {
    expect(rejected(opening("nowhere", "width", 900))).toMatchObject({
      reason: "not-found",
      by: { entity: "opening", id: "nowhere" },
    });
  });
});

const dimension = (dimensionId: string, valueMm: number): Edit => ({
  type: "dimension-value",
  dimensionId,
  valueMm,
});
const dimensionOf = ({ project }: House, id: string) =>
  project.dimensions.find((item) => item.id === id);

describe("dimension-value (E6, EC-35, EC-36, EC-69)", () => {
  it("4,05 no lugar de 4,00: diverge em +0,05 m, não confirmada, e a geometria não muda", () => {
    // O desenho dá 4,00 (da face direita de `middle` à esquerda de `east`). 4,05 − 4,00 = +0,05, acima de 0,01.
    const result = edited(dimension("bedroom-width", 4050));
    expect(dimensionOf(result.house, "bedroom-width")).toMatchObject({
      value: 4050,
      source: "user",
      status: "unconfirmed",
    });
    expect(result.house.analysis.dimensions[0]).toMatchObject({
      declaredMm: 4050,
      classification: "divergent",
    });
    expect(result.effects).toEqual({
      kind: "data",
      resizedRoomIds: [],
      repositionedOpeningIds: [],
      relinkedOpeningIds: [],
      unconfirmed: [
        { entity: "dimension", id: "bedroom-width", field: "value" },
      ],
      divergentDimensionIds: ["bedroom-width"],
      object: null,
    });
    expect(result.house.project.walls).toEqual(house.project.walls);
    expect(result.house.project.openings).toEqual(house.project.openings);
  });

  it("o valor volta a 3,99: o aviso some, e nada é confirmado por isso (EC-36)", () => {
    const divergent = edited(dimension("bedroom-width", 4050)).house;
    const back = edited(dimension("bedroom-width", 3990), divergent);
    expect(back.house.analysis.dimensions[0]).toMatchObject({
      classification: "within-tolerance",
    });
    expect(dimensionOf(back.house, "bedroom-width")?.status).toBe(
      "unconfirmed",
    );
    expect(back.effects.divergentDimensionIds).toEqual([]);
    expect(back.effects.unconfirmed).toEqual([]);
  });

  it("outra cota do mesmo trecho continua como estava (FR-102, EC-69)", () => {
    const { project } = referenceHouse;
    const twin = {
      ...project.dimensions[0],
      id: "twin",
    } as (typeof project.dimensions)[number];
    const two = openHouse({
      ...project,
      dimensions: [...project.dimensions, twin],
    });
    if (!two.ok) throw new Error(two.reason);
    const result = edited(dimension("bedroom-width", 4050), two.house);
    expect(dimensionOf(result.house, "twin")).toEqual(twin);
  });

  it("valor igual não é alteração, e a faixa e o formato são conferidos", () => {
    expect(proposeEdit(house, dimension("bedroom-width", 4000))).toEqual({
      ok: true,
      unchanged: true,
    });
    for (const valueMm of [0, -5, MAX_DIMENSION_VALUE_MM + 1])
      expect(rejected(dimension("bedroom-width", valueMm))).toEqual({
        reason: "out-of-range",
        by: { entity: "dimension", id: "bedroom-width" },
        limits: { minimumMm: 1, maximumMm: MAX_DIMENSION_VALUE_MM },
        issues: [],
      });
    expect(rejected(dimension("bedroom-width", Number.NaN)).reason).toBe(
      "invalid-value",
    );
    expect(rejected(dimension("nowhere", 4000))).toMatchObject({
      reason: "not-found",
      by: { entity: "dimension", id: "nowhere" },
    });
  });
});

const confirm = (...items: ConfirmItem[]): Edit => ({ type: "confirm", items });
const unconfirmedHouse = () => {
  const edit = edited(size("middle", "height", 3000)).house;
  const second = edited(opening("bedroom-door", "width", 900), edit).house;
  return edited(dimension("bedroom-width", 4050), second).house;
};

describe("confirm (E6, FR-071, FR-077)", () => {
  const start = unconfirmedHouse();
  const height: ConfirmItem = {
    ref: { entity: "wall", id: "middle", field: "height" },
    shown: 3000,
  };
  const width: ConfirmItem = {
    ref: { entity: "opening", id: "bedroom-door", field: "width" },
    shown: 900,
  };
  const value: ConfirmItem = {
    ref: { entity: "dimension", id: "bedroom-width", field: "value" },
    shown: 4050,
  };

  it("só a situação muda: o valor e a origem ficam", () => {
    const result = edited(confirm(height), start);
    expect(wallOf(result.house, "middle")?.height).toEqual({
      value: 3000,
      source: "user",
      status: "confirmed",
    });
    expect(result.house.project.openings).toEqual(start.project.openings);
    expect(result.house.project.dimensions).toEqual(start.project.dimensions);
    expect(result.effects).toEqual({
      kind: "data",
      resizedRoomIds: [],
      repositionedOpeningIds: [],
      relinkedOpeningIds: [],
      unconfirmed: [],
      divergentDimensionIds: [],
      object: null,
    });
  });

  it("confirma cota e abertura também, uma a uma ou em lista", () => {
    const result = edited(confirm(width, value), start);
    expect(openingOf(result.house, "bedroom-door")?.width.status).toBe(
      "confirmed",
    );
    expect(dimensionOf(result.house, "bedroom-width")).toMatchObject({
      value: 4050,
      source: "user",
      status: "confirmed",
    });
    expect(wallOf(result.house, "middle")?.height.status).toBe("unconfirmed");
  });

  it("confirmar uma ponta mantém as duas coordenadas", () => {
    const wall = wallOf(start, "middle");
    if (!wall) throw new Error("middle");
    const unconfirmedEnd = openHouse({
      ...start.project,
      walls: start.project.walls.map((item) =>
        item === wall
          ? { ...item, end: { ...item.end, status: "unconfirmed" as const } }
          : item,
      ),
    });
    if (!unconfirmedEnd.ok) throw new Error(unconfirmedEnd.reason);
    const result = edited(
      confirm({
        ref: { entity: "wall", id: "middle", field: "end" },
        shown: { x: wall.end.value.x, y: wall.end.value.y },
      }),
      unconfirmedEnd.house,
    );
    expect(wallOf(result.house, "middle")?.end).toEqual({
      ...wall.end,
      status: "confirmed",
    });
  });

  it("um valor diferente do mostrado recusa a lista inteira (D-13, EC-66)", () => {
    const rejection = rejected(
      confirm(height, { ...width, shown: 800 }, value),
      start,
    );
    expect(rejection).toEqual({
      reason: "stale-list",
      by: { entity: "opening", id: "bedroom-door" },
      limits: null,
      issues: [],
    });
  });

  it("um item já confirmado recusa a lista inteira", () => {
    const once = edited(confirm(height), start).house;
    expect(rejected(confirm(height, width), once).reason).toBe("stale-list");
  });

  it("um item que não existe recusa a lista inteira", () => {
    expect(
      rejected(
        confirm(height, {
          ref: { entity: "wall", id: "nowhere", field: "height" },
          shown: 1,
        }),
        start,
      ),
    ).toMatchObject({
      reason: "not-found",
      by: { entity: "wall", id: "nowhere" },
    });
    expect(
      rejected(
        confirm({
          ref: { entity: "wall", id: "middle", field: "nothing" },
          shown: 1,
        }),
        start,
      ).reason,
    ).toBe("not-found");
  });

  it("lista vazia e item repetido", () => {
    expect(proposeEdit(start, confirm())).toEqual({
      ok: true,
      unchanged: true,
    });
    const twice = edited(confirm(height, height), start);
    expect(wallOf(twice.house, "middle")?.height.status).toBe("confirmed");
  });

  it("a casa recebida não muda", () => {
    const snapshot = JSON.stringify(start);
    rejected(confirm(height, { ...width, shown: 1 }), start);
    edited(confirm(height, width, value), start);
    expect(JSON.stringify(start)).toBe(snapshot);
  });
});

const allHeights = (heightMm: number): Edit => ({
  type: "all-walls-height",
  heightMm,
});

describe("all-walls-height (E12)", () => {
  const heights = ({ project }: House) =>
    project.walls.map(({ id, height }) => [id, height.value]);

  it("2,70 → 3,00: mudam 8 de 8, as áreas úteis ficam e as oito alturas não são revisadas", () => {
    const result = edited(allHeights(3000));
    expect(result.house.project.walls).toHaveLength(8);
    for (const wall of result.house.project.walls)
      expect(wall.height).toEqual({
        value: 3000,
        source: "user",
        status: "unconfirmed",
      });
    expect(areasOf(result.house)).toEqual(areasOf(house));
    // 3,50 × 3,00 em `middle`, no quarto.
    expect(
      result.house.analysis.surfaces.find(
        ({ wallId, space }) =>
          wallId === "middle" &&
          space.kind === "room" &&
          space.roomId === "bedroom",
      ),
    ).toMatchObject({ grossAreaMm2: expect.closeTo(10_500_000, 2) as unknown });
    // As oito alturas da Fixture F eram revisadas, e todas mudaram.
    expect(result.effects.unconfirmed).toHaveLength(8);
    expect(result.effects.kind).toBe("geometry");
  });

  it("só a altura muda: espessura, pontas e aberturas ficam", () => {
    const { house: tall } = edited(allHeights(3000));
    const withoutHeight = ({ project }: House) =>
      project.walls.map(({ id, start, end, thickness, baseElevation }) => ({
        id,
        start,
        end,
        thickness,
        baseElevation,
      }));
    expect(withoutHeight(tall)).toEqual(withoutHeight(house));
    expect(tall.project.openings).toEqual(house.project.openings);
  });

  it("uma parede já com 3,00 e revisada continua como está: mudam 7 de 8 (origem e revisão intactas)", () => {
    const { project } = referenceHouse;
    const middle = project.walls.find(({ id }) => id === "middle");
    if (!middle) throw new Error("middle");
    const reviewed = openHouse({
      ...project,
      walls: project.walls.map((wall) =>
        wall === middle
          ? {
              ...wall,
              height: { value: 3000, source: "plan", status: "confirmed" },
            }
          : wall,
      ),
    });
    if (!reviewed.ok) throw new Error(reviewed.reason);
    const result = edited(allHeights(3000), reviewed.house);
    expect(wallOf(result.house, "middle")?.height).toEqual({
      value: 3000,
      source: "plan",
      status: "confirmed",
    });
    expect(
      result.house.project.walls.filter(
        ({ height }) => height.source === "user",
      ),
    ).toHaveLength(7);
    // Quem estava revisada e não mudou não perde a revisão: só as outras sete.
    expect(result.effects.unconfirmed.map(({ id }) => id)).toEqual(
      project.walls.map(({ id }) => id).filter((id) => id !== "middle"),
    );
  });

  it("todas já com 3,00: não é alteração, e nada entra no histórico", () => {
    const { house: tall } = edited(allHeights(3000));
    expect(proposeEdit(tall, allHeights(3000))).toEqual({
      ok: true,
      unchanged: true,
    });
    expect(proposeEdit(house, allHeights(2700))).toEqual({
      ok: true,
      unchanged: true,
    });
  });

  it("2,00: recusada inteira, e as nove aberturas chegam a 2,10", () => {
    const snapshot = JSON.stringify(house);
    const rejection = rejected(allHeights(2000));
    expect(rejection.reason).toBe("invalid-project");
    expect(
      rejection.issues.map(({ code, details }) => [
        code,
        details.limitMm,
        details.reachedMm,
      ]),
    ).toEqual(Array(9).fill(["opening.out_of_bounds", 2000, 2100]));
    expect(heights(house)).toEqual(
      house.project.walls.map(({ id }) => [id, 2700]),
    );
    expect(JSON.stringify(house)).toBe(snapshot);
  });

  it("faixa e formato antes do candidato", () => {
    for (const valueMm of [MIN_WALL_HEIGHT_MM - 1, MAX_WALL_HEIGHT_MM + 1])
      expect(rejected(allHeights(valueMm))).toEqual({
        reason: "out-of-range",
        by: null,
        limits: {
          minimumMm: MIN_WALL_HEIGHT_MM,
          maximumMm: MAX_WALL_HEIGHT_MM,
        },
        issues: [],
      });
    expect(rejected(allHeights(Number.NaN)).reason).toBe("invalid-value");
  });

  it("é um só passo: desfazer uma vez devolve as oito alturas (SC-028)", () => {
    const { house: tall } = edited(allHeights(3000));
    const history = record(
      startHistory(house),
      tall,
      "altura de todas as paredes",
    );
    expect(history.past).toHaveLength(1);
    const back = undo(history);
    expect(back?.present.project).toEqual(house.project);
    expect(
      back?.present.project.walls.map(({ height }) => height.value),
    ).toEqual(Array(8).fill(2700));
  });

  it("a aparência escolhida continua na casa", () => {
    const painted = openHouse(referenceHouse.project, {
      walls: [],
      floors: [{ roomId: "bedroom", color: "#dcbf9c" }],
    });
    if (!painted.ok) throw new Error(painted.reason);
    expect(edited(allHeights(3000), painted.house).house.appearance).toEqual(
      painted.house.appearance,
    );
  });
});

describe("opening-gap: posição pelo canto (E8, E5, FR-064, FR-067)", () => {
  const gap = (openingId: string, gapMm: number): Edit => ({
    type: "opening-gap",
    openingId,
    gapMm,
  });
  const gapOf = ({ analysis }: House, id: string) =>
    openingGapOf(analysis, id)?.gapMm;

  it("as distâncias de partida são as do E8", () => {
    expect(
      Object.fromEntries(
        house.project.openings.map(({ id }) => [id, gapOf(house, id)]),
      ),
    ).toEqual({
      "front-door": 300,
      "living-window": 1400,
      "bedroom-door": 500,
      "laundry-passage": 400,
      "kitchen-window": 400,
      "bath-door": 500,
      "service-door": 600,
      "bedroom-window": 1000,
      "bath-window": 900,
    });
  });

  it("a porta do quarto a 0,60 do canto: só a posição muda, do usuário e não confirmada", () => {
    const result = edited(gap("bedroom-door", 600));
    // Posição 0,575 no eixo, e 0,10 a mais.
    expect(openingOf(result.house, "bedroom-door")?.offset).toEqual({
      value: 675,
      source: "user",
      status: "unconfirmed",
    });
    expect(gapOf(result.house, "bedroom-door")).toBe(600);
    expect(openingOf(result.house, "bedroom-door")?.width).toEqual(
      openingOf(house, "bedroom-door")?.width,
    );
    expect(result.effects).toMatchObject({
      kind: "geometry",
      repositionedOpeningIds: ["bedroom-door"],
      relinkedOpeningIds: [],
    });
    expect(areasOf(result.house)).toEqual(areasOf(house));
  });

  it("uma abertura medida pela face direita também anda para onde a pessoa pede", () => {
    const result = edited(gap("laundry-passage", 500));
    expect(gapOf(result.house, "laundry-passage")).toBe(500);
    expect(
      gapOf(edited(gap("laundry-passage", 300)).house, "laundry-passage"),
    ).toBe(300);
  });

  it("a mesma distância não tem efeito", () => {
    expect(proposeEdit(house, gap("bedroom-door", 500))).toEqual({
      ok: true,
      unchanged: true,
    });
  });

  it("levar a porta do quarto ao trecho entre cozinha e lavanderia troca os ambientes: recusada (E5, P-26, EC-55)", () => {
    expect(rejected(gap("bedroom-door", 5000))).toMatchObject({
      reason: "link-changed",
      by: { entity: "opening", id: "bedroom-door" },
    });
  });

  it("recusas: fora da faixa, não é número, sobre outra abertura, fora da parede e inexistente", () => {
    expect(rejected(gap("bedroom-door", -1))).toMatchObject({
      reason: "out-of-range",
    });
    expect(rejected(gap("bedroom-door", Number.NaN))).toMatchObject({
      reason: "invalid-value",
    });
    expect(rejected(gap("bedroom-door", 4000))).toMatchObject({
      reason: "invalid-project",
      issues: [{ code: "opening.overlap" }],
    });
    expect(rejected(gap("bedroom-door", 5500))).toMatchObject({
      reason: "invalid-project",
      issues: [{ code: "opening.out_of_bounds" }],
    });
    expect(rejected(gap("nowhere", 500))).toMatchObject({
      reason: "not-found",
      by: { entity: "opening", id: "nowhere" },
    });
  });
});

describe("opening-size: distância do chão da janela (E5, E8)", () => {
  it("1,60 chegaria a 2,80, acima das paredes de 2,70: recusada", () => {
    expect(rejected(opening("living-window", "elevation", 1600))).toMatchObject(
      { reason: "invalid-project" },
    );
  });

  it("a janela sobe e só a distância do chão muda", () => {
    const result = edited(opening("living-window", "elevation", 1000));
    expect(openingOf(result.house, "living-window")).toEqual({
      ...openingOf(house, "living-window"),
      elevation: { value: 1000, source: "user", status: "unconfirmed" },
    });
  });
});

describe("room-name e project-name (FR-100, FR-101, FR-109, EC-12)", () => {
  const room = (name: string): Edit => ({
    type: "room-name",
    roomId: "living",
    name,
  });
  const project = (name: string): Edit => ({ type: "project-name", name });
  const roomOf = ({ project: { rooms } }: House, id: string) =>
    rooms.find((item) => item.id === id);

  it("só o nome do ambiente muda, e a identidade e o que está ligado a ele ficam", () => {
    const result = edited(room("Sala"));
    expect(roomOf(result.house, "living")).toEqual({
      ...roomOf(house, "living"),
      name: "Sala",
    });
    expect(result.effects).toMatchObject({
      kind: "data",
      resizedRoomIds: [],
      repositionedOpeningIds: [],
      unconfirmed: [],
    });
    expect(areasOf(result.house)).toEqual(areasOf(house));
    expect(result.house.project.walls).toEqual(house.project.walls);
  });

  it("aceita nome repetido, 100 caracteres e espaços nas pontas, que não são guardados", () => {
    expect(roomOf(edited(room("Cozinha")).house, "living")?.name).toBe(
      "Cozinha",
    );
    expect(
      roomOf(edited(room("a".repeat(100))).house, "living")?.name,
    ).toHaveLength(100);
    expect(roomOf(edited(room("  Sala  ")).house, "living")?.name).toBe("Sala");
  });

  it("recusa vazio, só espaços e 101 caracteres, e a casa não muda", () => {
    for (const name of ["", "   ", "\t\n", "a".repeat(101)])
      expect(rejected(room(name))).toMatchObject({
        reason: "invalid-name",
        issues: [],
      });
  });

  it("o mesmo nome não tem efeito, e o ambiente inexistente é recusado", () => {
    expect(proposeEdit(house, room("Sala de estar"))).toEqual({
      ok: true,
      unchanged: true,
    });
    expect(proposeEdit(house, room("  Sala de estar "))).toEqual({
      ok: true,
      unchanged: true,
    });
    expect(
      rejected({ type: "room-name", roomId: "nowhere", name: "x" }),
    ).toMatchObject({ reason: "not-found" });
  });

  it("o nome do projeto segue as mesmas regras e só ele muda", () => {
    const result = edited(project("Reforma da casa"));
    expect(result.house.project).toEqual({
      ...house.project,
      name: "Reforma da casa",
    });
    expect(result.effects.kind).toBe("data");
    for (const name of ["", "  ", "a".repeat(101)])
      expect(rejected(project(name))).toMatchObject({ reason: "invalid-name" });
    expect(proposeEdit(house, project(house.project.name))).toEqual({
      ok: true,
      unchanged: true,
    });
    expect(edited(project("a".repeat(100))).house.project.name).toHaveLength(
      100,
    );
  });
});

describe("wall-color e floor-color (E10)", () => {
  const stretch = (
    wallId: string,
    side: "left" | "right",
    roomId: string | null,
  ) => ({
    wallId,
    side,
    roomId,
  });
  const paint = (
    targets: ReturnType<typeof stretch>[],
    color: string | null,
  ): Edit => ({ type: "wall-color", targets, color });
  const floor = (roomId: string, color: string | null): Edit => ({
    type: "floor-color",
    roomId,
    color,
  });
  /** Os trechos que um ambiente cita, na ordem dele. */
  const stretchesOf = (roomId: string) =>
    (house.project.rooms.find(({ id }) => id === roomId)?.walls ?? []).map(
      ({ wallId, side }) => stretch(wallId, side, roomId),
    );

  const bedroomStretch = stretch("middle", "right", "bedroom");
  const bedroomSide = paint([bedroomStretch], "#c3d9e8");
  const livingSide = paint([stretch("middle", "left", "living")], "#f2cdb4");

  it("E10: os dois lados de `middle` têm cores diferentes e as medidas não mudam", () => {
    const first = edited(bedroomSide);
    const both = edited(livingSide, first.house);
    expect(both.house.appearance.walls).toEqual([
      { ...stretch("middle", "left", "living"), color: "#f2cdb4" },
      { ...stretch("middle", "right", "bedroom"), color: "#c3d9e8" },
    ]);
    // O lado da lavanderia e o da cozinha continuam no padrão.
    expect(
      both.house.appearance.walls.map(({ roomId }) => roomId),
    ).not.toContain("laundry");
    expect(
      both.house.appearance.walls.map(({ roomId }) => roomId),
    ).not.toContain("kitchen");
    expect(areasOf(both.house)).toEqual(areasOf(house));
  });

  it("projeto e análise continuam sendo os mesmos objetos, sem passar pelo Geometry Core (FR-096)", () => {
    const result = edited(bedroomSide);
    expect(result.house.project).toBe(house.project);
    expect(result.house.analysis).toBe(house.analysis);
    expect(result.effects).toEqual({
      kind: "appearance",
      resizedRoomIds: [],
      repositionedOpeningIds: [],
      relinkedOpeningIds: [],
      unconfirmed: [],
      divergentDimensionIds: [],
      object: null,
    });
  });

  it("pintar o quarto inteiro são os quatro trechos que ele cita, em um passo", () => {
    const targets = stretchesOf("bedroom");
    expect(targets).toHaveLength(4);
    const result = edited(paint(targets, "#c3d9e8"));
    expect(result.house.appearance.walls).toHaveLength(4);
    expect(
      result.house.appearance.walls.every(
        ({ roomId, color }) => roomId === "bedroom" && color === "#c3d9e8",
      ),
    ).toBe(true);
    const history = record(
      startHistory(house),
      result.house,
      "Pintar o quarto",
    );
    expect(history.past).toHaveLength(1);
    expect(undo(history)?.present.appearance).toEqual(house.appearance);
  });

  it("o lado da sala em `south` é um só trecho, mesmo cortado pela divisória (EC-38)", () => {
    const result = edited(
      paint([stretch("south", "left", "living")], "#ffffff"),
    );
    expect(result.house.appearance.walls).toEqual([
      { ...stretch("south", "left", "living"), color: "#ffffff" },
    ]);
  });

  it("o lado de fora é um trecho com `roomId` nulo", () => {
    const result = edited(paint([stretch("south", "right", null)], "#202020"));
    expect(result.house.appearance.walls).toEqual([
      { ...stretch("south", "right", null), color: "#202020" },
    ]);
  });

  it("pintar de novo troca a cor, sem repetir o trecho", () => {
    const once = edited(bedroomSide);
    const twice = edited(paint([bedroomStretch], "#000000"), once.house);
    expect(twice.house.appearance.walls).toEqual([
      { ...stretch("middle", "right", "bedroom"), color: "#000000" },
    ]);
  });

  it("`null` restaura o padrão: o trecho sai da lista (FR-095)", () => {
    const painted = edited(paint(stretchesOf("bedroom"), "#c3d9e8")).house;
    const one = edited(
      paint([stretch("middle", "right", "bedroom")], null),
      painted,
    );
    expect(one.house.appearance.walls).toHaveLength(3);
    const all = edited(paint(stretchesOf("bedroom"), null), painted);
    expect(all.house.appearance).toEqual(house.appearance);
  });

  it("a mesma cor, o padrão sobre o padrão e nenhum trecho não têm efeito", () => {
    const painted = edited(bedroomSide).house;
    for (const [edit, from] of [
      [bedroomSide, painted],
      [paint([bedroomStretch], null), house],
      [paint([], "#ffffff"), house],
      [floor("living", null), house],
    ] as const)
      expect(proposeEdit(from, edit)).toEqual({ ok: true, unchanged: true });
  });

  it("um trecho repetido no pedido conta uma vez", () => {
    const target = bedroomStretch;
    const result = edited(paint([target, target], "#c3d9e8"));
    expect(result.house.appearance.walls).toHaveLength(1);
  });

  it("recusa cor que não é `#rrggbb` minúsculo, e a casa não muda (SEC-005)", () => {
    for (const color of ["#FFF", "red", "#C3D9E8", "#c3d9e80", "", "url(x)"]) {
      expect(rejected(paint([bedroomStretch], color))).toMatchObject({
        reason: "invalid-color",
        issues: [],
      });
      expect(rejected(floor("living", color))).toMatchObject({
        reason: "invalid-color",
      });
    }
  });

  it("recusa trecho que não existe, e nenhum dos outros é pintado", () => {
    const targets = [
      stretch("middle", "right", "bedroom"),
      stretch("middle", "left", "bedroom"),
    ];
    expect(rejected(paint(targets, "#ffffff"))).toMatchObject({
      reason: "not-found",
    });
    expect(
      rejected(paint([stretch("south", "left", null)], "#ffffff")),
    ).toMatchObject({ reason: "not-found" });
  });

  it("floor-color pinta e restaura o piso, sem mudar a área", () => {
    const result = edited(floor("living", "#dcbf9c"));
    expect(result.house.appearance.floors).toEqual([
      { roomId: "living", color: "#dcbf9c" },
    ]);
    expect(result.house.project).toBe(house.project);
    expect(result.effects.kind).toBe("appearance");
    const other = edited(floor("living", "#ffffff"), result.house);
    expect(other.house.appearance.floors).toEqual([
      { roomId: "living", color: "#ffffff" },
    ]);
    expect(edited(floor("living", null), other.house).house.appearance).toEqual(
      house.appearance,
    );
    expect(rejected(floor("attic", "#ffffff"))).toMatchObject({
      reason: "not-found",
    });
  });

  it("não altera a casa recebida", () => {
    const snapshot = JSON.stringify(house);
    edited(paint(stretchesOf("bedroom"), "#c3d9e8"));
    edited(floor("living", "#c3d9e8"));
    expect(JSON.stringify(house)).toBe(snapshot);
  });
});

const moving = (
  wallId: string,
  side: "left" | "right",
  distanceMm: number,
): Edit => ({
  type: "move-wall",
  wallId,
  side,
  distanceMm,
});

describe("move-wall: E1, 0,10 de middle para o quarto (FR-061, FR-073)", () => {
  const result = edited(moving("middle", "right", 100));
  const areas = ({ analysis }: House) =>
    Object.fromEntries(
      analysis.rooms.map((room) => [
        room.id,
        room.available ? Math.round(room.usableAreaMm2 / 1e4) / 100 : null,
      ]),
    );

  it("as cinco áreas", () => {
    expect(areas(result.house)).toEqual({
      living: 22.68,
      kitchen: 13.8,
      bedroom: 13.65,
      bathroom: 5,
      laundry: 4.5,
    });
  });

  it("perdem a confirmação só as medidas de E1", () => {
    expect(result.effects.unconfirmed).toEqual(
      expect.arrayContaining([
        { entity: "wall", id: "middle", field: "start" },
        { entity: "wall", id: "middle", field: "end" },
        { entity: "wall", id: "bedroom-north", field: "start" },
        { entity: "virtualBoundary", id: "living-kitchen", field: "end" },
        { entity: "opening", id: "bath-door", field: "offset" },
      ]),
    );
    expect(result.effects.unconfirmed).toHaveLength(5);
    expect(result.effects.kind).toBe("geometry");
    expect(result.effects.repositionedOpeningIds).toEqual(["bath-door"]);
  });

  it("a porta do banheiro anda com o início da parede e as outras aberturas ficam", () => {
    const openingOf = (item: House, id: string) =>
      item.project.openings.find((opening) => opening.id === id);
    expect(openingOf(result.house, "bath-door")?.offset).toEqual({
      value: 2450,
      source: "derived",
      status: "unconfirmed",
    });
    for (const id of ["bedroom-door", "laundry-passage"])
      expect(openingOf(result.house, id)).toEqual(openingOf(house, id));
  });

  it("a cota diverge e o valor dela não muda (US-003)", () => {
    expect(result.effects.divergentDimensionIds).toEqual(["bedroom-width"]);
    expect(result.house.project.dimensions).toEqual(house.project.dimensions);
  });

  it("espessura, altura e elevação ficam, e as ligações também", () => {
    for (const wall of house.project.walls) {
      const after = wallOf(result.house, wall.id);
      expect(after?.thickness).toEqual(wall.thickness);
      expect(after?.height).toEqual(wall.height);
    }
    expect(result.effects.relinkedOpeningIds).toEqual([]);
  });

  it("um só passo no histórico, e desfazer devolve tudo", () => {
    const history = record(startHistory(house), result.house, "Mover parede");
    expect(history.past).toHaveLength(1);
    expect(undo(history)?.present.project).toEqual(house.project);
  });

  it("a casa recebida não muda", () => {
    expect(wallOf(house, "middle")?.start.status).toBe("confirmed");
  });

  it("a mesma distância duas vezes dá o mesmo candidato", () => {
    expect(edited(moving("middle", "right", 100)).house.project).toEqual(
      result.house.project,
    );
  });
});

describe("move-wall: E2 e E3", () => {
  it("E2: south 0,20 para fora", () => {
    const result = edited(moving("south", "right", 200));
    const room = (id: string) =>
      result.house.analysis.rooms.find((item) => item.id === id);
    expect(room("living")).toMatchObject({
      usableAreaMm2: expect.closeTo(23_460_000, 0) as unknown,
    });
    expect(room("bedroom")).toMatchObject({
      usableAreaMm2: expect.closeTo(14_800_000, 0) as unknown,
    });
    const offset = (id: string) =>
      result.house.project.openings.find((item) => item.id === id)?.offset;
    expect(offset("bedroom-door")).toMatchObject({
      value: 775,
      source: "derived",
    });
    expect(offset("laundry-passage")).toMatchObject({ value: 4275 });
    expect(offset("bedroom-window")).toMatchObject({ value: 1275 });
    expect(offset("bath-window")).toMatchObject({ value: 4775 });
    expect(offset("kitchen-window")).toMatchObject({
      value: 475,
      status: "confirmed",
    });
    expect(offset("front-door")).toMatchObject({
      value: 375,
      status: "confirmed",
    });
    expect(offset("living-window")).toMatchObject({
      value: 3075,
      status: "confirmed",
    });
    expect(result.effects.divergentDimensionIds).toEqual([]);
  });

  it("E3: bath-west desliza sobre as vizinhas, e só as duas pontas mudam", () => {
    const result = edited(moving("bath-west", "right", 100));
    const area = (id: string) =>
      result.house.analysis.rooms.find((item) => item.id === id);
    expect(area("bathroom")).toMatchObject({
      usableAreaMm2: expect.closeTo(4_750_000, 0) as unknown,
    });
    expect(area("laundry")).toMatchObject({
      usableAreaMm2: expect.closeTo(5_000_000, 0) as unknown,
    });
    expect(result.effects.unconfirmed).toHaveLength(2);
    expect(result.effects.unconfirmed).toEqual(
      expect.arrayContaining([
        { entity: "wall", id: "bath-west", field: "start" },
        { entity: "wall", id: "bath-west", field: "end" },
      ]),
    );
  });
});

describe("move-wall: E4, válidos que contrariam a intenção (SC-019)", () => {
  const cases = [
    ["bath-west", "right", 1500, "bath-door"],
    ["bath-west", "left", 1600, "service-door"],
    ["middle", "right", 1600, "service-door"],
    ["bedroom-north", "right", 3200, "bedroom-window"],
  ] as const;

  it.each(cases)(
    "%s, %s, %d: recusado e cita %s",
    (wallId, side, distance, opening) => {
      expect(rejected(moving(wallId, side, distance))).toMatchObject({
        reason: "move-refused",
        moveReason: "blocked",
        by: { entity: "opening", id: opening },
      });
    },
  );

  it.each(cases)(
    "%s, %s, %d, sem a regra do Geometry Core: as ligações ainda recusam",
    (wallId, side, distance) => {
      unchecked.on = true;
      try {
        const rejection = rejected(moving(wallId, side, distance));
        expect(rejection.reason).toBe("link-changed");
        expect(rejection.by?.entity).toBe("opening");
      } finally {
        unchecked.on = false;
      }
    },
  );

  it("no limite: 0,50 é aceito e 0,501, recusado", () => {
    expect(edited(moving("middle", "right", 500)).house).toBeDefined();
    expect(rejected(moving("middle", "right", 501))).toMatchObject({
      moveReason: "blocked",
    });
  });
});

describe("move-wall: E5, E7 e pedidos inválidos", () => {
  const open = (project: Project): House => {
    const result = openHouse(project);
    if (!result.ok) throw new Error(result.reason);
    return result.house;
  };

  it.each([
    [open(partitionedRoom.project), "partition", "free-end"],
    [open(diagonalRoom.project), "diagonal", "not-orthogonal"],
    [open(diagonalRoom.project), "east", "not-perpendicular"],
  ] as const)("%#: %s é recusada com %s", (from, wallId, reason) => {
    for (const side of ["left", "right"] as const)
      expect(rejected(moving(wallId, side, 100), from)).toMatchObject({
        reason: "move-refused",
        moveReason: reason,
      });
  });

  it.each([
    [rectangularRoom.project, "east", 21_000_000],
    [lShapedRoom.project, "inner-east", 16_400_000],
    [diagonalRoom.project, "south", 25_000_000],
  ] as const)("E7 %#: a área total", (project, wallId, total) => {
    const result = edited(moving(wallId, "right", 200), open(project));
    const sum = result.house.analysis.rooms.reduce(
      (acc, room) => acc + (room.available ? room.usableAreaMm2 : 0),
      0,
    );
    expect(sum).toBeCloseTo(total, 0);
  });

  it("E7: duas salas vizinhas", () => {
    const result = edited(
      moving("shared", "right", 200),
      open(adjacentRooms.project),
    );
    const areas = result.house.analysis.rooms
      .map((room) => (room.available ? room.usableAreaMm2 : 0))
      .sort((a, b) => a - b);
    expect(areas[0]).toBeCloseTo(9_200_000, 0);
    expect(areas[1]).toBeCloseTo(12_800_000, 0);
  });

  it.each([0, -50, Number.NaN, Number.POSITIVE_INFINITY])(
    "distância %s: recusada, sem mudar nada",
    (distanceMm) => {
      expect(rejected(moving("middle", "right", distanceMm))).toMatchObject({
        reason: "move-refused",
        moveReason: "invalid-distance",
      });
    },
  );

  it("parede que não existe", () => {
    expect(rejected(moving("nowhere", "left", 100))).toMatchObject({
      reason: "move-refused",
      moveReason: "wall-not-found",
    });
  });
});

describe("aplicação sem superfície (FR-028, G-05)", () => {
  const house = apply(openWith(), addPaint, applyE1, {
    type: "budget-material-add",
    material: { type: "floor", name: "Piso" },
  });
  const budget = apply(house, {
    type: "budget-apply-room",
    materialId: "material-2",
    roomId: "living",
  }).budget;
  const refs = budgetRefsOf(house.project, house.analysis, house.objects);

  it("sem trecho perdido, é o mesmo orçamento", () => {
    const result = withoutLostSurfaces(budget, refs);
    expect(result.removed).toBe(0);
    expect(result.budget).toBe(budget);
  });

  it("um trecho e um ambiente retirados de propósito levam as aplicações, e só elas", () => {
    const result = withoutLostSurfaces(budget, {
      ...refs,
      hasStretch: (stretch) =>
        stretch.wallId !== "south" && refs.hasStretch(stretch),
      roomIds: new Set(["kitchen"]),
    });
    expect(result.removed).toBe(2);
    expect(result.budget.walls).toHaveLength(7);
    expect(result.budget.rooms).toEqual([]);
    expect(result.budget.materials).toBe(budget.materials);
  });

  it("uma edição que não perde superfície não fala de orçamento", () => {
    const result = proposeEdit(house, {
      type: "all-walls-height",
      heightMm: 2900,
    });
    if (!result.ok || result.unchanged) throw new Error("Sem alteração.");
    expect(result.effects.budget).toBeUndefined();
    expect(result.house.budget).toBe(house.budget);
  });
});
