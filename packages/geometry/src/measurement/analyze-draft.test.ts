import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  buildDimension,
  buildOpening,
  buildProject,
  buildRoom,
  buildWall,
} from "../fixtures/build.ts";
import { unfinishedHouse } from "../fixtures/draft.ts";
import { integratedRooms } from "../fixtures/integrated.ts";
import { doorAndWindow } from "../fixtures/openings.ts";
import { adjacentRooms, rectangularRoom } from "../fixtures/rooms.ts";
import type {
  Draft,
  DraftOpening,
  DraftWall,
  Project,
} from "../project/types.ts";
import { type Analysis, analyzeProject } from "./analyze.ts";

const UNKNOWN = { value: null, source: null, status: "unknown" } as const;

const toDraft = (project: Project): Draft => ({ ...project, kind: "draft" });
const changeWall = (
  draft: Draft,
  id: string,
  changes: Partial<DraftWall>,
): Draft => ({
  ...draft,
  walls: draft.walls.map((wall) =>
    wall.id === id ? { ...wall, ...changes } : wall,
  ),
});
const changeOpening = (
  draft: Draft,
  id: string,
  changes: Partial<DraftOpening>,
): Draft => ({
  ...draft,
  openings: draft.openings.map((opening) =>
    opening.id === id ? { ...opening, ...changes } : opening,
  ),
});
const problemsOf = ({ issues }: Analysis) =>
  issues.map(({ code, entityId }) => [code, entityId]).sort();
/** Paredes com ao menos uma superfície sem medida. */
const wallsWithoutAreas = ({ surfaces }: Analysis) => [
  ...new Set(
    surfaces.filter(({ available }) => !available).map(({ wallId }) => wallId),
  ),
];

describe("Fixture L (FR-064, FR-083, FR-134)", () => {
  const { draft, expected } = unfinishedHouse;
  const analysis = analyzeProject(draft);

  it("informa todas as inconsistências, cada uma uma vez", () => {
    expect(problemsOf(analysis)).toEqual(expected.problems);
    expect(analysis.truncated).toBe(false);
    expect(analysis.dimensionallyConfirmed).toBe(false);
  });

  it("só o ambiente não afetado tem medidas", () => {
    const { id, areaMm2, perimeterMm } = expected.measuredRoom;
    expect(analysis.rooms).toMatchObject([
      { id, available: true, usableAreaMm2: areaMm2, perimeterMm },
      {
        id: "studio",
        available: false,
        causes: [{ code: "room.hole_unsupported" }],
      },
      {
        id: "porch",
        available: false,
        causes: [{ code: "room.boundary_open" }],
      },
    ]);
    for (const room of analysis.rooms.slice(1))
      expect(room).not.toHaveProperty("usableAreaMm2");
  });

  it("o total é parcial e diz quem ficou de fora", () => {
    expect(analysis.totalUsableArea).toEqual({
      complete: false,
      partialUsableAreaMm2: expected.measuredRoom.areaMm2,
      excludedRoomIds: expected.unmeasuredRoomIds,
    });
  });

  it("as superfícies do ambiente não afetado têm medidas", () => {
    // 4,00 × 2,70 = 10,80 m² e 5,00 × 2,70 = 13,50 m², duas de cada.
    const areas = analysis.surfaces
      .filter(({ space }) => space.kind === "room" && space.roomId === "living")
      .map((surface) => surface.available && surface.netAreaMm2);
    expect(areas).toEqual([10_800_000, 13_500_000, 10_800_000, 13_500_000]);
  });

  it("a cota que não pode ser conferida fica, sem medida nem divergência (EC-58)", () => {
    const [dimension] = analysis.dimensions;
    expect(dimension).toMatchObject({
      id: "porch-width",
      declaredMm: 4000,
      available: false,
      causes: [{ code: "room.boundary_open", entityId: "porch" }],
    });
    expect(dimension).not.toHaveProperty("calculatedMm");
    expect(dimension).not.toHaveProperty("divergenceMm");
  });

  it("as duas aberturas com erro ficam sem medida, cada uma com a sua causa", () => {
    expect(analysis.openings).toMatchObject([
      {
        id: "wide-window",
        available: false,
        causes: [{ code: "opening.out_of_bounds" }],
      },
      {
        id: "lost-door",
        available: false,
        causes: [{ code: "reference.not_found" }],
      },
    ]);
  });
});

describe("medidas desconhecidas nunca viram zero (EC-28, FR-091)", () => {
  const rooms = toDraft(adjacentRooms.project);

  it("um rascunho sem problemas tem a mesma análise do projeto", () => {
    for (const { project } of [adjacentRooms, integratedRooms, doorAndWindow])
      expect(analyzeProject(toDraft(project))).toEqual(analyzeProject(project));
  });

  it.each(["height", "baseElevation"] as const)(
    "%s: a planta continua, e só as superfícies da parede ficam sem medida",
    (field) => {
      const analysis = analyzeProject(
        changeWall(rooms, "south", { [field]: UNKNOWN }),
      );
      const cause = { code: "measurement.unknown", entityId: "south" };
      expect(analysis.issues).toMatchObject([cause]);
      expect(analysis.rooms).toMatchObject([
        { available: true, usableAreaMm2: 12_000_000 },
        { available: true, usableAreaMm2: 10_000_000 },
      ]);
      expect(analysis.walls.every(({ available }) => available)).toBe(true);
      expect(wallsWithoutAreas(analysis)).toEqual(["south"]);
      for (const surface of analysis.surfaces)
        if (!surface.available) expect(surface.causes).toMatchObject([cause]);
      expect(analysis.bounds).toBeNull();
    },
  );

  it("sem a espessura, nada é medido, mas o comprimento do eixo é conhecido", () => {
    const analysis = analyzeProject(
      changeWall(rooms, "south", { thickness: UNKNOWN }),
    );
    const unavailable = {
      available: false,
      causes: [{ code: "measurement.unknown", entityId: "south" }],
    };
    expect(analysis.issues).toHaveLength(1);
    for (const item of [...analysis.rooms, ...analysis.walls])
      expect(item).toMatchObject(unavailable);
    expect(analysis.surfaces).toEqual([]);
    expect(analysis.bounds).toBeNull();
    expect(analysis.totalUsableArea).toMatchObject({
      complete: false,
      partialUsableAreaMm2: null,
    });
    for (const { referenceLengthMm } of analysis.walls)
      expect(referenceLengthMm).toBeGreaterThan(0);
  });

  it.each(["start", "end"] as const)(
    "sem o ponto `%s`, o comprimento daquela parede é nulo, e não zero",
    (field) => {
      const analysis = analyzeProject(
        changeWall(rooms, "south", { [field]: UNKNOWN }),
      );
      for (const wall of analysis.walls) {
        expect(wall.available).toBe(false);
        if (wall.id === "south")
          expect(wall).toMatchObject({
            referenceLengthMm: null,
            isReferenceLengthConfirmed: false,
          });
        else expect(wall.referenceLengthMm).toBeGreaterThan(0);
      }
    },
  );

  it.each(["offset", "width", "height", "elevation"] as const)(
    "abertura sem `%s`: a parede dela fica sem áreas, e o ambiente não",
    (field) => {
      const analysis = analyzeProject(
        changeOpening(toDraft(doorAndWindow.project), "window", {
          [field]: UNKNOWN,
        }),
      );
      const cause = { code: "measurement.unknown", entityId: "window" };
      expect(analysis.issues).toMatchObject([cause]);
      expect(analysis.rooms).toMatchObject([
        { available: true, usableAreaMm2: 20_000_000 },
      ]);
      expect(wallsWithoutAreas(analysis)).toEqual(["south"]);
      expect(analysis.openings).toMatchObject([
        { id: "door", available: false, causes: [cause] },
        { id: "window", available: false, causes: [cause] },
      ]);
    },
  );

  it("a parede sem altura deixa sem medida as aberturas dela", () => {
    const analysis = analyzeProject(
      changeWall(toDraft(doorAndWindow.project), "south", { height: UNKNOWN }),
    );
    expect(analysis.openings).toMatchObject(
      ["door", "window"].map((id) => ({
        id,
        available: false,
        causes: [{ code: "measurement.unknown", entityId: "south" }],
      })),
    );
  });

  it("limite virtual sem um ponto: os dois ambientes ficam sem área", () => {
    const draft = toDraft(integratedRooms.project);
    const analysis = analyzeProject({
      ...draft,
      virtualBoundaries: draft.virtualBoundaries.map((item) => ({
        ...item,
        end: UNKNOWN,
      })),
    });
    expect(analysis.issues).toMatchObject([{ code: "measurement.unknown" }]);
    for (const item of [...analysis.rooms, ...analysis.virtualBoundaries])
      expect(item).toMatchObject({
        available: false,
        causes: [{ code: "measurement.unknown" }],
      });
  });

  it.each([0, -4000])(
    "cota de valor %d: preservada e sem comparação",
    (value) => {
      const { dimensions, issues } = analyzeProject({
        ...toDraft(rectangularRoom.project),
        dimensions: [buildDimension("d", "left:west", "left:east", value)],
      });
      expect(issues).toMatchObject([{ code: "dimension.invalid_value" }]);
      expect(dimensions).toMatchObject([
        { declaredMm: value, available: false },
      ]);
    },
  );

  it("várias medidas que faltam são todas informadas", () => {
    const analysis = analyzeProject(
      changeOpening(
        changeWall(toDraft(doorAndWindow.project), "south", {
          start: UNKNOWN,
          height: UNKNOWN,
        }),
        "door",
        { width: UNKNOWN },
      ),
    );
    expect(analysis.issues.map(({ field }) => field).sort()).toEqual([
      "openings[0].width.value",
      "walls[0].height.value",
      "walls[0].start.value",
    ]);
  });
});

describe("um problema não esconde outro da mesma abertura (FR-134)", () => {
  it.each<[string, Partial<DraftOpening>, string]>([
    ["medida desconhecida", { width: UNKNOWN }, "measurement.unknown"],
    [
      "medida errada",
      { height: { value: -1, source: "user", status: "confirmed" } },
      "opening.invalid_size",
    ],
  ])("%s em parede inexistente: os dois", (_, changes, code) => {
    const analysis = analyzeProject(
      changeOpening(toDraft(doorAndWindow.project), "door", {
        wallId: "ghost",
        ...changes,
      }),
    );
    expect(problemsOf(analysis)).toEqual([
      [code, "door"],
      ["reference.not_found", "door"],
    ]);
  });
});

describe("limites de segurança", () => {
  it("acima de 1.000 junções, só o limite é informado, e nada tem medida", () => {
    const lines = Array.from({ length: 40 }, (_, index) => index * 1000);
    const analysis = analyzeProject({
      ...toDraft(
        buildProject(
          "grid",
          "Malha",
          [
            ...lines.map((y) =>
              buildWall(`h${String(y)}`, [-500, y], [39_500, y], 100),
            ),
            ...lines.map((x) =>
              buildWall(`v${String(x)}`, [x, -500], [x, 39_500], 100),
            ),
          ],
          [
            buildRoom("room", "Sala", {
              left: ["h0", "v1000"],
              right: ["h1000", "v0"],
            }),
          ],
          [],
          [
            buildOpening("door", "door", "h0", {
              offsetMm: 600,
              widthMm: 700,
              heightMm: 2100,
            }),
          ],
        ),
      ),
      dimensions: [buildDimension("d", "left:h0", "right:h1000", 900)],
    });
    expect(analysis.issues).toMatchObject([{ code: "limit.exceeded" }]);
    for (const items of [
      analysis.walls,
      analysis.rooms,
      analysis.openings,
      analysis.dimensions,
    ]) {
      expect(items.length).toBeGreaterThan(0);
      for (const item of items)
        expect(item).toMatchObject({
          available: false,
          causes: [{ code: "limit.exceeded" }],
        });
    }
    expect(analysis.surfaces).toEqual([]);
    expect(analysis.bounds).toBeNull();
    expect(analysis.totalUsableArea).toEqual({
      complete: false,
      partialUsableAreaMm2: null,
      excludedRoomIds: ["room"],
    });
  });
});

describe("rascunhos estragados ao acaso", () => {
  /** Junta as fixtures em um só documento, com um problema a mais a cada sorteio. */
  const bases = [
    unfinishedHouse.draft,
    toDraft(integratedRooms.project),
    toDraft(doorAndWindow.project),
  ];
  const damage = fc.record({
    collection: fc.constantFrom(
      "walls",
      "openings",
      "virtualBoundaries",
      "dimensions",
    ),
    index: fc.nat(20),
    field: fc.nat(20),
    /** `null` é medida desconhecida. */
    valueMm: fc.constantFrom(null, 0, -1, 5, 3000, 1e308, -1e308, 5e-324),
  });

  function apply(draft: Draft, { collection, index, field, valueMm }: Damage) {
    const copy = structuredClone(draft) as unknown as Record<
      Damage["collection"],
      Record<string, unknown>[]
    >;
    const items = copy[collection];
    const item = items[index % Math.max(1, items.length)];
    if (!item) return draft;
    if (collection === "dimensions") item.value = valueMm ?? 0;
    else {
      const names = Object.keys(item).filter(
        (key) => typeof item[key] === "object" && key !== "roomIds",
      );
      const name = names[field % names.length];
      if (name === undefined) return draft;
      const coordinate = Math.max(-100_000, Math.min(100_000, valueMm ?? 0));
      item[name] =
        valueMm === null
          ? UNKNOWN
          : {
              value:
                name === "start" || name === "end"
                  ? { x: coordinate, y: 100 }
                  : valueMm,
              source: "inferred",
              status: "unconfirmed",
            };
    }
    return copy as unknown as Draft;
  }
  type Damage = typeof damage extends fc.Arbitrary<infer T> ? T : never;

  it("a análise nunca falha, todo número é finito e todo item sem medida tem causa", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...bases),
        fc.array(damage, { minLength: 1, maxLength: 4 }),
        (base, damages) => {
          const draft = damages.reduce(apply, base);
          const copy = structuredClone(draft);
          const analysis = analyzeProject(draft);
          expect(draft).toEqual(copy);

          JSON.stringify(analysis, (_, value: unknown) => {
            if (typeof value === "number" && !Number.isFinite(value))
              throw new Error("número não finito na análise");
            return value;
          });
          for (const item of [
            ...analysis.walls,
            ...analysis.rooms,
            ...analysis.openings,
            ...analysis.surfaces,
            ...analysis.virtualBoundaries,
            ...analysis.dimensions,
          ])
            if (!item.available) expect(item.causes.length).toBeGreaterThan(0);

          const unknowns = JSON.stringify(draft).split('"unknown"').length - 1;
          expect(
            analysis.issues.filter(
              ({ code }) => code === "measurement.unknown",
            ),
          ).toHaveLength(unknowns);
        },
      ),
      { seed: 13, numRuns: 1000 },
    );
    // Mil rascunhos: na CI passou dos 5 s do limite padrão, com o código certo.
  }, 30_000);
});
