import { describe, expect, it } from "vitest";
import { analyzeProject } from "@repo/geometry/analysis";
import { areEquivalent } from "@repo/geometry/equivalence";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import type { Project } from "@repo/geometry/project";
import { reverseWall } from "@repo/geometry/reverse-wall";
import {
  deserializeProject,
  serializeProject,
} from "@repo/geometry/serialization";
import { validateProject } from "@repo/geometry/validation";

/** Fixture F, só pelos subcaminhos públicos. Valores: specs/002-geometry-core/contracts/fixtures.md. */

const { project, expected } = referenceHouse;
const analysis = analyzeProject(project);

/** Até 0,005 mm ou mm²: bem mais rígido que o milímetro do NFR-001. */
const near = (value: number): unknown => expect.closeTo(value, 2);

const sum = (values: readonly number[]): number =>
  values.reduce((total, value) => total + value, 0);

/** Superfícies com medida, e falha se faltar alguma. */
const measuredSurfaces = ({ surfaces }: typeof analysis) =>
  surfaces.map((surface) => {
    if (!surface.available) throw new Error(`Sem medida: ${surface.wallId}`);
    return surface;
  });

const surfacesOf = (source: typeof analysis, roomId: string) =>
  measuredSurfaces(source).filter(
    ({ space }) => space.kind === "room" && space.roomId === roomId,
  );

const roomSummaries = (source: typeof analysis) =>
  Object.fromEntries(
    source.rooms.map((room) => {
      if (!room.available) throw new Error(`Sem medida: ${room.id}`);
      const surfaces = surfacesOf(source, room.id);
      return [
        room.id,
        {
          areaMm2: room.usableAreaMm2,
          perimeterMm: room.perimeterMm,
          virtualPerimeterMm: room.virtualPerimeterMm,
          grossAreaMm2: sum(surfaces.map((item) => item.grossAreaMm2)),
          openingAreaMm2: sum(surfaces.map((item) => item.openingAreaMm2)),
          netAreaMm2: sum(surfaces.map((item) => item.netAreaMm2)),
        },
      ];
    }),
  );

const expectedSummaries = Object.fromEntries(
  Object.entries(expected.rooms).map(([id, room]) => [
    id,
    {
      areaMm2: near(room.areaMm2),
      perimeterMm: near(room.perimeterMm),
      virtualPerimeterMm: near(room.virtualPerimeterMm),
      grossAreaMm2: near(room.grossAreaMm2),
      openingAreaMm2: near(room.openingAreaMm2),
      netAreaMm2: near(room.netAreaMm2),
    },
  ]),
);

describe("validade (SC-010)", () => {
  it("passa em todas as validações, sem nenhum erro na análise", () => {
    expect(validateProject(project)).toEqual({ ok: true, value: project });
    expect(analysis.issues).toEqual([]);
    expect(analysis.truncated).toBe(false);
    expect(analysis.dimensionallyConfirmed).toBe(true);
  });

  it("tem todos os elementos do FR-131", () => {
    expect(project.rooms.map(({ name }) => name)).toEqual([
      "Sala de estar",
      "Cozinha",
      "Quarto",
      "Banheiro",
      "Lavanderia",
    ]);
    expect(project.virtualBoundaries).toMatchObject([
      { roomIds: ["living", "kitchen"] },
    ]);
    const thicknesses = project.walls.map(({ thickness }) => thickness.value);
    expect(new Set(thicknesses)).toEqual(new Set([100, 150]));
  });
});

describe("ambientes", () => {
  it("áreas, perímetros e superfícies da tabela", () => {
    expect(roomSummaries(analysis)).toEqual(expectedSummaries);
  });

  it("área útil total de 59,62 m²", () => {
    expect(analysis.totalUsableArea).toEqual({
      complete: true,
      usableAreaMm2: near(expected.totalUsableAreaMm2),
    });
  });

  it("superfícies somadas: 159,84 m² brutos, 19,41 m² de aberturas e 140,43 m² líquidos", () => {
    const rooms = Object.values(roomSummaries(analysis));
    expect(sum(rooms.map((room) => room.grossAreaMm2))).toEqual(
      near(159_840_000),
    );
    expect(sum(rooms.map((room) => room.openingAreaMm2))).toEqual(
      near(19_410_000),
    );
    expect(sum(rooms.map((room) => room.netAreaMm2))).toEqual(
      near(140_430_000),
    );
  });

  it("faces, pontas livres e limites virtuais somam o perímetro (SC-006)", () => {
    for (const [id, room] of Object.entries(expected.rooms)) {
      const wallsMm = sum(
        surfacesOf(analysis, id).map(({ lengthMm }) => lengthMm),
      );
      expect(wallsMm + room.virtualPerimeterMm, id).toEqual(
        near(room.perimeterMm),
      );
    }
  });

  it("limite virtual de 5,90 m, sem superfície", () => {
    expect(analysis.virtualBoundaries).toMatchObject([
      { id: "living-kitchen", available: true, lengthMm: near(5900) },
    ]);
    expect(
      analysis.surfaces.filter(({ wallId }) => wallId === "living-kitchen"),
    ).toEqual([]);
  });
});

describe("paredes (SC-005)", () => {
  it("cada parede física aparece uma vez", () => {
    expect(analysis.walls.map(({ id }) => id)).toEqual([
      "south",
      "east",
      "north",
      "west",
      "middle",
      "bedroom-north",
      "bath-west",
      "partition",
    ]);
  });

  it("a parede do meio é compartilhada por quatro ambientes", () => {
    const roomsBySide = (side: "left" | "right") =>
      analysis.surfaces.flatMap(({ wallId, side: own, space }) =>
        wallId === "middle" && own === side && space.kind === "room"
          ? [space.roomId]
          : [],
      );
    expect(roomsBySide("left").sort()).toEqual(["kitchen", "living"]);
    expect(roomsBySide("right").sort()).toEqual(["bedroom", "laundry"]);
  });

  it("divisória: duas faces e uma ponta livre, todas na sala", () => {
    const { wallId, roomId, faceAreaMm2, freeEndAreaMm2 } = expected.partition;
    const surfaces = measuredSurfaces(analysis).filter(
      (surface) => surface.wallId === wallId,
    );
    const areasOf = (kind: "face" | "free-end") =>
      surfaces
        .filter((surface) => surface.kind === kind)
        .map(({ grossAreaMm2 }) => grossAreaMm2);

    expect(areasOf("face")).toEqual([near(faceAreaMm2), near(faceAreaMm2)]);
    expect(areasOf("free-end")).toEqual([near(freeEndAreaMm2)]);
    for (const { space } of surfaces)
      expect(space).toEqual({ kind: "room", roomId });
  });
});

describe("aberturas", () => {
  it("tipo e área de cada vão", () => {
    expect(
      Object.fromEntries(
        analysis.openings.map((opening) => [
          opening.id,
          {
            type: opening.type,
            areaMm2: opening.available ? opening.areaMm2 : null,
          },
        ]),
      ),
    ).toEqual(
      Object.fromEntries(
        Object.entries(expected.openings).map(([id, { type, areaMm2 }]) => [
          id,
          { type, areaMm2: near(areaMm2) },
        ]),
      ),
    );
  });

  it("4 portas, 4 janelas e 1 passagem, também depois de gravar e ler (SC-021)", () => {
    const text = serializeProject(project);
    const read = deserializeProject(text.ok ? text.value : "");
    if (!read.ok) throw new Error("A casa de referência não foi lida.");
    for (const { openings } of [analysis, read.value]) {
      const countOf = (type: string) =>
        openings.filter((opening) => opening.type === type).length;
      expect([
        countOf("door"),
        countOf("window"),
        countOf("passage"),
        openings.length,
      ]).toEqual([4, 4, 1, 9]);
    }
  });

  it("cada ambiente desconta só as aberturas dele, inteiras", () => {
    for (const [roomId, room] of Object.entries(expected.rooms)) {
      const deducted = analysis.openings.flatMap((opening) =>
        opening.available
          ? opening.deductions
              .filter(
                ({ surface: { space } }) =>
                  space.kind === "room" && space.roomId === roomId,
              )
              .map(({ areaMm2 }) => [opening.id, areaMm2] as const)
          : [],
      );
      expect(Object.fromEntries(deducted), roomId).toEqual(
        Object.fromEntries(
          room.openingIds.map((id) => [
            id,
            near(expected.openings[id]?.areaMm2 ?? Number.NaN),
          ]),
        ),
      );
      expect(deducted, roomId).toHaveLength(room.openingIds.length);
    }
  });
});

describe("cota", () => {
  it("largura do quarto: 4.000 mm confirmados, sem divergência", () => {
    expect(analysis.dimensions).toMatchObject([
      {
        id: expected.dimension.id,
        declaredMm: 4000,
        status: "confirmed",
        available: true,
        calculatedMm: near(expected.dimension.calculatedMm),
        divergenceMm: near(0),
        classification: "within-tolerance",
        isCalculatedConfirmed: true,
        conflictingIds: [],
      },
    ]);
  });
});

describe("ida e volta (SC-008)", () => {
  it("gravar e ler devolve os mesmos dados e as mesmas medidas", () => {
    const text = serializeProject(project);
    const read = deserializeProject(text.ok ? text.value : "");
    if (!read.ok) throw new Error("A casa de referência não foi lida.");
    expect(read.value).toEqual(project);
    expect(areEquivalent(read.value, project)).toBe(true);
    expect(analyzeProject(read.value)).toEqual(analysis);
  });
});

describe("a ordem e o sentido dos dados não mudam as medidas", () => {
  it("listas em outra ordem", () => {
    const reordered: Project = {
      ...project,
      walls: project.walls.toReversed(),
      rooms: project.rooms.toReversed(),
      openings: project.openings.toReversed(),
    };
    expect(areEquivalent(reordered, project)).toBe(true);
    expect(roomSummaries(analyzeProject(reordered))).toEqual(expectedSummaries);
  });

  it.each(project.walls.map(({ id }) => id))("parede %s invertida", (id) => {
    const reversed = reverseWall(project, id);
    if (!reversed.ok) throw new Error(`A parede ${id} não foi invertida.`);
    expect(validateProject(reversed.value).ok).toBe(true);
    const result = analyzeProject(reversed.value);
    expect(roomSummaries(result)).toEqual(expectedSummaries);
    expect(result.dimensionallyConfirmed).toBe(true);
  });
});
