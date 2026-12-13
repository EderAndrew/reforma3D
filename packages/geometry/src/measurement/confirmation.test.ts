import { describe, expect, it } from "vitest";
import {
  buildDimension,
  buildOpening,
  buildProject,
} from "../fixtures/build.ts";
import { dimensionedRoom } from "../fixtures/dimensions.ts";
import { integratedRooms, partitionedRoom } from "../fixtures/integrated.ts";
import { doorAndWindow } from "../fixtures/openings.ts";
import { adjacentRooms, rectangularRoom } from "../fixtures/rooms.ts";
import type {
  Dimension,
  Opening,
  Project,
  VirtualBoundary,
  Wall,
} from "../project/types.ts";
import { analyzeProject } from "./analyze.ts";

const unconfirmed = <M extends { status: string }>(measurement: M) => ({
  ...measurement,
  status: "unconfirmed" as const,
});

const doubtWall = (
  project: Project,
  id: string,
  ...fields: readonly Exclude<keyof Wall, "id">[]
): Project => ({
  ...project,
  walls: project.walls.map((wall) =>
    wall.id === id
      ? {
          ...wall,
          ...Object.fromEntries(
            fields.map((field) => [field, unconfirmed(wall[field])]),
          ),
        }
      : wall,
  ),
});

const doubtOpening = (
  project: Project,
  id: string,
  field: Exclude<keyof Opening, "id" | "type" | "wallId">,
): Project => ({
  ...project,
  openings: project.openings.map((opening) =>
    opening.id === id
      ? { ...opening, [field]: unconfirmed(opening[field]) }
      : opening,
  ),
});

const confirmedRooms = (project: Project) =>
  analyzeProject(project).rooms.flatMap((room) =>
    room.available && room.isConfirmed ? [room.id] : [],
  );

/** Trecho de uma face da parede, pelo espaço para onde dá. */
const confirmedAt = (project: Project, wallId: string, roomId?: string) => {
  const surface = analyzeProject(project).surfaces.find(
    (item) =>
      item.wallId === wallId &&
      (roomId === undefined
        ? item.space.kind === "exterior"
        : item.space.kind === "room" && item.space.roomId === roomId),
  );
  if (!surface?.available) throw new Error("trecho sem medidas");
  return surface.confirmed;
};

const ALL = { length: true, gross: true, net: true };
const NONE = { length: false, gross: false, net: false };

describe("comprimento de referência", () => {
  const { project } = adjacentRooms;
  const confirmedWalls = (project: Project) =>
    analyzeProject(project).walls.flatMap(
      ({ id, isReferenceLengthConfirmed }) =>
        isReferenceLengthConfirmed ? [id] : [],
    );

  it("depende só dos dois pontos da parede", () => {
    expect(confirmedWalls(project)).toHaveLength(5);
    for (const field of ["start", "end"] as const)
      expect(confirmedWalls(doubtWall(project, "shared", field))).toEqual([
        "south",
        "east",
        "north",
        "west",
      ]);
    expect(
      confirmedWalls(
        doubtWall(project, "shared", "thickness", "height", "baseElevation"),
      ),
    ).toHaveLength(5);
  });
});

describe("área, perímetro e comprimento efetivo", () => {
  const { project } = adjacentRooms;

  it.each(["start", "end", "thickness"] as const)(
    "%s de uma parede alcança todos os ambientes do contorno dela",
    (field) => {
      expect(confirmedRooms(project)).toEqual(["larger", "smaller"]);
      expect(confirmedRooms(doubtWall(project, "west", field))).toEqual([
        "smaller",
      ]);
      expect(confirmedRooms(doubtWall(project, "shared", field))).toEqual([]);
      const doubtful = doubtWall(project, "west", field);
      // A face norte da sala nem é da parede em dúvida, mas é do mesmo contorno.
      expect(confirmedAt(doubtful, "north", "larger")).toEqual(NONE);
      expect(confirmedAt(doubtful, "north", "smaller")).toEqual(ALL);
      expect(confirmedAt(doubtful, "east")).toEqual(NONE);
    },
  );

  it("altura e base não mudam a planta", () => {
    expect(
      confirmedRooms(doubtWall(project, "shared", "height", "baseElevation")),
    ).toEqual(["larger", "smaller"]);
  });

  it("os pontos dos limites virtuais também contam", () => {
    const { project } = integratedRooms;
    expect(confirmedRooms(project)).toHaveLength(2);
    expect(analyzeProject(project).virtualBoundaries).toMatchObject([
      { isConfirmed: true },
    ]);
    for (const field of ["start", "end"] as const) {
      const doubtful = {
        ...project,
        virtualBoundaries: project.virtualBoundaries.map(
          (item): VirtualBoundary => ({
            ...item,
            [field]: unconfirmed(item[field]),
          }),
        ),
      };
      expect(confirmedRooms(doubtful)).toEqual([]);
      expect(analyzeProject(doubtful).virtualBoundaries).toMatchObject([
        { isConfirmed: false },
      ]);
    }
    // O comprimento livre do limite depende das paredes que ele encontra.
    expect(
      analyzeProject(doubtWall(project, "south", "thickness"))
        .virtualBoundaries,
    ).toMatchObject([{ isConfirmed: false }]);
  });
});

describe("área bruta e líquida", () => {
  const { project } = doorAndWindow;

  it("a bruta depende também da altura da própria parede", () => {
    expect(confirmedAt(project, "south", "room")).toEqual(ALL);
    const doubtful = doubtWall(project, "south", "height");
    expect(confirmedAt(doubtful, "south", "room")).toEqual({
      length: true,
      gross: false,
      net: false,
    });
    expect(confirmedAt(doubtful, "east", "room")).toEqual(ALL);
  });

  it.each(["offset", "width", "height", "elevation"] as const)(
    "a líquida depende também de %s de cada abertura da parede",
    (field) => {
      const doubtful = doubtOpening(project, "window", field);
      for (const roomId of ["room", undefined])
        expect(confirmedAt(doubtful, "south", roomId)).toEqual({
          length: true,
          gross: true,
          net: false,
        });
      expect(confirmedAt(doubtful, "east", "room")).toEqual(ALL);
      expect(confirmedRooms(doubtful)).toEqual(["room"]);
    },
  );

  it("uma abertura em dúvida não alcança a extremidade livre da parede", () => {
    const { project } = partitionedRoom;
    const { surfaces } = analyzeProject(
      doubtOpening(
        {
          ...project,
          openings: [
            buildOpening("passage", "passage", "partition", {
              offsetMm: 500,
              widthMm: 900,
              heightMm: 2100,
            }),
          ],
        },
        "passage",
        "offset",
      ),
    );
    expect(
      surfaces.flatMap((item) =>
        item.wallId === "partition" && item.available
          ? [[item.kind, item.confirmed.net]]
          : [],
      ),
    ).toEqual([
      ["face", false],
      ["face", false],
      ["free-end", true],
    ]);
  });

  it("sem posição confirmada da parede, abertura confirmada não confirma a líquida", () => {
    expect(
      confirmedAt(doubtWall(project, "south", "start"), "south", "room"),
    ).toEqual(NONE);
  });
});

describe("distância entre faces (FR-092)", () => {
  const { project } = rectangularRoom;
  /** Nenhuma parede tem posição confirmada. */
  const doubtful = project.walls.reduce(
    (result, { id }) => doubtWall(result, id, "start", "end"),
    project,
  );
  const width = (
    id: string,
    valueMm: number,
    status: Dimension["status"] = "confirmed",
  ) => ({
    ...buildDimension(id, "left:west", "left:east", valueMm),
    status,
  });
  const confirmedDistances = (
    project: Project,
    ...dimensions: readonly Dimension[]
  ) =>
    analyzeProject({ ...project, dimensions }).dimensions.flatMap((item) =>
      item.available && item.isCalculatedConfirmed ? [item.id] : [],
    );

  it("é confirmada pelas entradas das duas paredes", () => {
    const declared = width("d", 4000, "unconfirmed");
    expect(confirmedDistances(project, declared)).toEqual(["d"]);
    for (const field of ["start", "end", "thickness"] as const)
      for (const wallId of ["west", "east"])
        expect(
          confirmedDistances(doubtWall(project, wallId, field), declared),
        ).toEqual([]);
    expect(
      confirmedDistances(
        doubtWall(
          doubtWall(project, "south", "start", "end", "thickness"),
          "west",
          "height",
          "baseElevation",
        ),
        declared,
      ),
    ).toEqual(["d"]);
  });

  it("ou por uma cota confirmada a até 1 cm", () => {
    expect(confirmedDistances(doubtful, width("d", 4010))).toEqual(["d"]);
    expect(confirmedDistances(doubtful, width("d", 4011))).toEqual([]);
    expect(
      confirmedDistances(doubtful, width("d", 4000, "unconfirmed")),
    ).toEqual([]);
    // A distância é a mesma, qualquer que seja a cota que a consulta.
    expect(
      confirmedDistances(
        doubtful,
        width("a", 4000),
        width("b", 4005, "unconfirmed"),
      ),
    ).toEqual(["a", "b"]);
  });

  it("a cota confirma só a própria distância, e nada mais (FR-092, US-009 cenário 10)", () => {
    const analysis = analyzeProject({
      ...doubtful,
      dimensions: [
        width("width", 4000),
        {
          ...buildDimension("length", "left:south", "left:north", 5000),
          status: "unconfirmed",
        },
      ],
    });
    expect(analysis.issues).toEqual([]);
    expect(analysis.dimensions).toMatchObject([
      { id: "width", isCalculatedConfirmed: true },
      { id: "length", isCalculatedConfirmed: false },
    ]);
    expect(analysis.rooms).toMatchObject([
      { available: true, isConfirmed: false },
    ]);
    for (const wall of analysis.walls)
      expect(wall.isReferenceLengthConfirmed).toBe(false);
    for (const surface of analysis.surfaces)
      expect(surface).toMatchObject({ confirmed: NONE });
    expect(analysis.dimensionallyConfirmed).toBe(false);
  });

  it("nunca com cotas confirmadas em conflito, mesmo com tudo confirmado (EC-59)", () => {
    // Cada uma a até 1 cm da geometria, e 16 mm entre si.
    const conflicting = [width("a", 3992), width("b", 4008)];
    const analysis = analyzeProject({ ...project, dimensions: conflicting });
    expect(analysis.issues).toMatchObject([{ code: "dimension.conflict" }]);
    for (const item of analysis.dimensions)
      expect(item).toMatchObject({
        classification: "within-tolerance",
        isCalculatedConfirmed: false,
      });
    expect(analysis.dimensionallyConfirmed).toBe(false);
    expect(confirmedRooms({ ...project, dimensions: conflicting })).toEqual([
      "room",
    ]);
    expect(confirmedDistances(doubtful, ...conflicting)).toEqual([]);
    // Uma terceira, sem conflito com nenhuma, não resolve a dúvida.
    expect(
      confirmedDistances(project, ...conflicting, width("c", 4000)),
    ).toEqual([]);
  });

  it("uma cota não confirmada em conflito não tira a confirmação", () => {
    expect(
      confirmedDistances(
        doubtful,
        width("a", 4000),
        width("b", 4500, "unconfirmed"),
      ),
    ).toEqual(["a", "b"]);
  });
});

describe("projeto dimensionalmente confirmado (FR-095)", () => {
  const isConfirmed = (project: Project) =>
    analyzeProject(project).dimensionallyConfirmed;
  const { project } = doorAndWindow;

  it("com todas as entradas e cotas confirmadas, sem divergência", () => {
    expect(isConfirmed(project)).toBe(true);
    expect(isConfirmed(integratedRooms.project)).toBe(true);
    expect(isConfirmed(buildProject("p", "Vazio", []))).toBe(true);
  });

  it("uma só entrada não confirmada basta para não ser, e a geometria continua válida", () => {
    const doubtful = [
      ...(
        ["start", "end", "thickness", "height", "baseElevation"] as const
      ).map((field) => doubtWall(project, "east", field)),
      ...(["offset", "width", "height", "elevation"] as const).map((field) =>
        doubtOpening(project, "door", field),
      ),
      {
        ...project,
        dimensions: [
          {
            ...buildDimension("d", "left:west", "left:east", 4000),
            status: "unconfirmed" as const,
          },
        ],
      },
    ];
    for (const item of doubtful) {
      expect(isConfirmed(item)).toBe(false);
      expect(analyzeProject(item).issues).toEqual([]);
    }
    const { virtualBoundaries } = integratedRooms.project;
    expect(
      isConfirmed({
        ...integratedRooms.project,
        virtualBoundaries: virtualBoundaries.map((item) => ({
          ...item,
          end: unconfirmed(item.end),
        })),
      }),
    ).toBe(false);
  });

  it("nem com cota divergente, nem com erro", () => {
    expect(isConfirmed(dimensionedRoom.project)).toBe(false);
    expect(
      isConfirmed({
        ...project,
        openings: project.openings.map((item) => ({
          ...item,
          width: { ...item.width, value: -1 },
        })),
      }),
    ).toBe(false);
  });
});

describe("nada é confirmado sozinho (FR-090 a FR-093)", () => {
  it("a análise não muda valor, origem nem estado", () => {
    const base = rectangularRoom.project;
    const project: Project = {
      ...base,
      walls: base.walls.map((wall) => ({
        ...wall,
        start: { ...wall.start, source: "inferred", status: "unconfirmed" },
      })),
      dimensions: [
        {
          ...buildDimension("d", "left:west", "left:east", 4003),
          source: "inferred",
          status: "unconfirmed",
        },
      ],
    };
    const copy = structuredClone(project);
    const { dimensions, rooms } = analyzeProject(project);
    expect(project).toEqual(copy);
    expect(dimensions).toMatchObject([
      {
        declaredMm: 4003,
        source: "inferred",
        status: "unconfirmed",
        isCalculatedConfirmed: false,
      },
    ]);
    expect(rooms).toMatchObject([{ isConfirmed: false }]);
  });

  it("confirmar é copiar com outro estado: valor, origem e medidas ficam iguais", () => {
    const { project } = rectangularRoom;
    const inferred = {
      ...buildDimension("d", "left:west", "left:east", 4003),
      source: "inferred" as const,
      status: "unconfirmed" as const,
    };
    const [before, after] = (["unconfirmed", "confirmed"] as const).map(
      (status) =>
        analyzeProject({ ...project, dimensions: [{ ...inferred, status }] })
          .dimensions[0],
    );
    expect(after).toEqual({ ...before, status: "confirmed" });
    expect(after).toMatchObject({ declaredMm: 4003, source: "inferred" });
  });

  it("a origem não confirma: só o estado conta", () => {
    for (const source of ["plan", "user", "inferred", "derived"] as const) {
      const { project } = rectangularRoom;
      const withSource = (status: "confirmed" | "unconfirmed") => ({
        ...project,
        walls: project.walls.map((wall) => ({
          ...wall,
          thickness: { ...wall.thickness, source, status },
        })),
      });
      expect(confirmedRooms(withSource("unconfirmed"))).toEqual([]);
      expect(confirmedRooms(withSource("confirmed"))).toEqual(["room"]);
    }
  });
});
