import { type Analysis, analyzeProject } from "@repo/geometry/analysis";
import {
  integratedRooms,
  partitionedRoom,
} from "@repo/geometry/fixtures/integrated";
import { doorAndWindow, passage } from "@repo/geometry/fixtures/openings";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { diagonalRoom, rectangularRoom } from "@repo/geometry/fixtures/rooms";
import type { Opening, OpeningType, Project } from "@repo/geometry/project";
import { validateProject } from "@repo/geometry/validation";
import { describe, expect, it } from "vitest";
import {
  areaOf,
  coplanarOverlaps,
  enclosedVolume,
  openingResidual,
  trianglesOf,
} from "../../tests/mesh-checks.ts";
import { sceneOriginOf } from "../coordinates.ts";
import { raisedWall, stackedOpenings, tallHostLowBranch } from "../fixtures.ts";
import { MAX_SCENE_TRIANGLES } from "../limits.ts";
import { buildFloorMesh } from "./floor.ts";
import { buildThresholdMesh } from "./opening.ts";
import type { PartRole } from "./part-mesh.ts";
import { buildWallMeshes } from "./wall-solid.ts";

/** Superfícies dos vãos e soleiras (FR-044, FR-060 a FR-063, EC-17, EC-27 a EC-31). Contas feitas à mão, em m. */

const confirmed = <Value>(value: Value) =>
  ({ value, source: "user", status: "confirmed" }) as const;

const opening = (
  id: string,
  type: OpeningType,
  wallId: string,
  [offsetMm, widthMm, heightMm, elevationMm = 0]: readonly [
    number,
    number,
    number,
    number?,
  ],
): Opening => ({
  id,
  type,
  wallId,
  offset: confirmed(offsetMm),
  width: confirmed(widthMm),
  height: confirmed(heightMm),
  elevation: confirmed(elevationMm),
});

const withOpenings = (project: Project, openings: readonly Opening[]) => ({
  ...project,
  openings,
});

const build = (project: Project) => {
  expect(validateProject(project).ok).toBe(true);
  const analysis = analyzeProject(project);
  const origin = sceneOriginOf(analysis.bounds);
  const result = buildWallMeshes(
    project,
    analysis,
    origin,
    MAX_SCENE_TRIANGLES,
  );
  const thresholds = buildThresholdMesh(
    project,
    analysis,
    origin,
    MAX_SCENE_TRIANGLES,
  );
  if (!result.ok || !thresholds.ok) throw new Error("Cena não gerada");
  const { walls } = result;
  const areaIn = (role: PartRole, id?: string, where = walls) =>
    areaOf(
      where.flatMap(({ solid }) =>
        trianglesOf(
          solid,
          (part) =>
            part.role === role &&
            (id === undefined ||
              ("openingId" in part.origin && part.origin.openingId === id) ||
              ("wallId" in part.origin && part.origin.wallId === id)),
        ),
      ),
    );
  return {
    walls,
    analysis,
    origin,
    thresholds: thresholds.mesh,
    areaIn,
    triangles: walls.flatMap(({ solid }) => trianglesOf(solid)),
    footprints: walls.flatMap(({ footprint }) => trianglesOf(footprint)),
  };
};

/** Cada face com a área líquida da análise (SC-009), sem superfície repetida. */
const expectNetFaces = ({
  walls,
  analysis,
  triangles,
}: Pick<ReturnType<typeof build>, "walls" | "analysis" | "triangles">) => {
  for (const surface of analysis.surfaces) {
    if (surface.kind !== "face" || !surface.available) continue;
    const drawn = walls.flatMap(({ solid }) =>
      trianglesOf(
        solid,
        (part) =>
          part.role === "face" &&
          part.origin.wallId === surface.wallId &&
          part.origin.start === surface.start &&
          part.origin.end === surface.end,
      ),
    );
    expect(areaOf(drawn)).toBeCloseTo(surface.netAreaMm2 / 1e6, 5);
  }
  expect(
    coplanarOverlaps(triangles, { planeToleranceM: 1e-6, minAreaM2: 1e-7 }),
  ).toEqual([]);
};

const single = stackedOpenings.project;

describe("superfícies do vão", () => {
  it("E: laterais, verga e peitoril com a espessura da parede", () => {
    const scene = build(doorAndWindow.project);
    const { areaIn } = scene;

    expectNetFaces(scene);
    // Porta de 0,80 × 2,10 em parede de 0,15
    expect(areaIn("jamb", "door")).toBeCloseTo(2 * 2.1 * 0.15, 5);
    expect(areaIn("head", "door")).toBeCloseTo(0.8 * 0.15, 5);
    expect(areaIn("sill", "door")).toBe(0);
    // Janela de 1,20 × 1,00, a 1,00 do piso
    expect(areaIn("jamb", "window")).toBeCloseTo(2 * 1 * 0.15, 5);
    expect(areaIn("head", "window")).toBeCloseTo(1.2 * 0.15, 5);
    expect(areaIn("sill", "window")).toBeCloseTo(1.2 * 0.15, 5);
    // (2,79 × 2,70) − (1,68 + 1,20) × 0,15
    expect(enclosedVolume(scene.triangles)).toBeCloseTo(7.101, 5);
    // Só falta o que toca o piso: 2,79 − 0,12 da porta
    expect(openingResidual(scene.triangles)).toBeCloseTo(2.67, 5);
  });

  it("a origem traz o vão, a parede e o tipo", () => {
    const { walls } = build(passage.project);
    const part = walls
      .flatMap(({ solid }) => solid.parts)
      .find(({ role }) => role === "jamb");

    expect(part?.origin).toEqual({
      wallId: "south",
      openingId: "passage",
      openingType: "passage",
    });
  });

  it("Q: empilhadas, com parede entre elas, e topo interrompido na altura total", () => {
    const scene = build(single);
    const { expected } = stackedOpenings;

    expectNetFaces(scene);
    expect(enclosedVolume(scene.triangles)).toBeCloseTo(expected.volumeM3, 5);
    expect(scene.areaIn("top")).toBeCloseTo(expected.topAreaM2, 5);
    expect(
      scene.walls[0]?.solid.parts.filter(({ role }) => role === "top"),
    ).toHaveLength(expected.topParts);
    expect(scene.areaIn("head", "full")).toBe(0);
  });

  it("O: elevação medida da base da parede", () => {
    const scene = build(raisedWall.project);

    expectNetFaces(scene);
    expect(enclosedVolume(scene.triangles)).toBeCloseTo(0.414, 5);
    expect(openingResidual(scene.triangles)).toBeCloseTo(0, 6);
    const heights = scene.walls.flatMap(({ solid }) =>
      trianglesOf(solid, ({ role }) => role === "jamb")
        .flat()
        .map(([, y]) => y),
    );
    expect(Math.min(...heights)).toBeCloseTo(0.8, 6);
    expect(Math.max(...heights)).toBeCloseTo(1.2, 6);
  });

  it("porta em parede diagonal: medidas ao longo da parede (EC-17)", () => {
    const scene = build(
      withOpenings(diagonalRoom.project, [
        opening("door", "door", "diagonal", [1500, 900, 2100]),
      ]),
    );

    expectNetFaces(scene);
    expect(scene.areaIn("jamb", "door")).toBeCloseTo(2 * 2.1 * 0.15, 5);
    expect(areaOf(trianglesOf(scene.thresholds))).toBeCloseTo(0.135, 5);
    // 8,332875 − 0,90 × 2,10 × 0,15
    expect(enclosedVolume(scene.triangles)).toBeCloseTo(8.049375, 4);
  });

  it("faces divididas por um limite virtual: um só vão (EC-30)", () => {
    // O limite da Fixture H encosta em x = 3500, no meio da porta
    const scene = build(
      withOpenings(integratedRooms.project, [
        opening("door", "door", "south", [3075, 1000, 2100]),
      ]),
    );
    const { deductions } = deductionsOf(scene.analysis, "door");

    expect(deductions).toHaveLength(3);
    expectNetFaces(scene);
    expect(
      scene.walls.flatMap(({ solid }) =>
        solid.parts.filter(({ role }) => role === "jamb"),
      ),
    ).toHaveLength(2);
    expect(scene.areaIn("jamb")).toBeCloseTo(2 * 2.1 * 0.15, 5);
    expect(scene.areaIn("head")).toBeCloseTo(0.15, 5);
  });
});

describe("vãos que tocam algo (EC-27 a EC-29)", () => {
  const CASES: readonly [string, readonly Opening[], number][] = [
    // O volume é a área líquida de uma face × 0,15
    [
      "encostadas lado a lado, com alturas diferentes",
      [
        opening("a", "door", "stacked", [1000, 800, 2100]),
        opening("b", "window", "stacked", [1800, 1000, 1000, 900]),
      ],
      10.8 - 1.68 - 1,
    ],
    [
      "encostadas uma sobre a outra, com larguras diferentes",
      [
        opening("a", "window", "stacked", [1000, 1000, 800, 200]),
        opening("b", "window", "stacked", [1500, 1500, 600, 1000]),
      ],
      10.8 - 0.8 - 0.9,
    ],
    [
      "na extremidade livre",
      [opening("a", "door", "stacked", [0, 900, 2100])],
      10.8 - 1.89,
    ],
    [
      "nas duas extremidades, até o topo",
      [
        opening("a", "passage", "stacked", [0, 1000, 2700]),
        opening("b", "window", "stacked", [3000, 1000, 1700, 1000]),
      ],
      10.8 - 2.7 - 1.7,
    ],
  ];

  it.each(CASES)("%s: sem lâmina", (_, openings, netM2) => {
    const scene = build(withOpenings(single, openings));

    expectNetFaces(scene);
    expect(enclosedVolume(scene.triangles)).toBeCloseTo(netM2 * 0.15, 5);
    expect(openingResidual(scene.triangles)).toBeCloseTo(
      areaOf(scene.footprints),
      5,
    );
  });

  it("a lateral entre duas encostadas só existe onde uma passa da outra", () => {
    const { areaIn } = build(
      withOpenings(single, [
        opening("a", "door", "stacked", [1000, 800, 2100]),
        opening("b", "window", "stacked", [1800, 1000, 1000, 900]),
      ]),
    );

    // De 0 a 2,10 de um lado. Do outro, menos 0,90 a 1,90
    expect(areaIn("jamb", "a")).toBeCloseTo((2.1 + 1.1) * 0.15, 5);
    expect(areaIn("jamb", "b")).toBeCloseTo(1 * 0.15, 5);
  });

  it("parede inteira ocupada: nada desenhado, nem o topo", () => {
    const { triangles, footprints, thresholds } = build(
      withOpenings(single, [
        opening("all", "passage", "stacked", [0, 4000, 2700]),
      ]),
    );

    expect(triangles).toEqual([]);
    expect(footprints).toEqual([]);
    expect(areaOf(trianglesOf(thresholds))).toBeCloseTo(0.6, 5);
  });

  it("porta encostada na junção: a face da vizinha aparece no vão", () => {
    // O ramo da Fixture N sai da face do passante, em 75 mm do eixo
    const project = withOpenings(tallHostLowBranch.project, [
      opening("door", "door", "branch", [75, 800, 900]),
    ]);
    const scene = build(project);

    expectNetFaces(scene);
    // 1,8125 − 0,80 × 0,90 × 0,10
    expect(enclosedVolume(scene.triangles)).toBeCloseTo(1.7405, 5);
    expect(scene.areaIn("jamb", "door")).toBeCloseTo(0.09, 5);
    // 0,10 × 1,70 acima do ramo, e 0,10 × 0,90 no vão
    expect(scene.areaIn("contact", "host")).toBeCloseTo(0.26, 5);
    expect(scene.areaIn("contact", "branch")).toBe(0);
    // Cada parede continua fechada com os seus contatos
    for (const { solid, contacts, footprint } of scene.walls)
      expect(
        openingResidual([solid, ...contacts].flatMap((m) => trianglesOf(m))),
      ).toBeCloseTo(areaOf(trianglesOf(footprint)), 5);
  });

  it("até 1 mm dentro da junção: o vão é cortado na face dela", () => {
    const scene = build(
      withOpenings(tallHostLowBranch.project, [
        opening("door", "door", "branch", [74.5, 800, 900]),
      ]),
    );

    expectNetFaces(scene);
    // 1,8125 − 0,7995 × 0,90 × 0,10
    expect(enclosedVolume(scene.triangles)).toBeCloseTo(1.740545, 5);
  });

  it("no canto em L, só a face interna é cortada no canto", () => {
    const scene = build(
      withOpenings(rectangularRoom.project, [
        opening("door", "door", "south", [74.5, 800, 2100]),
      ]),
    );

    expectNetFaces(scene);
    expect(openingResidual(scene.triangles)).toBeCloseTo(
      areaOf(scene.footprints),
      5,
    );
  });

  it("porta em parede com base elevada: sem peitoril, sem soleira e com o baixo interrompido", () => {
    const scene = build(
      withOpenings(raisedWall.project, [
        opening("door", "door", "raised", [1000, 600, 800]),
      ]),
    );

    expectNetFaces(scene);
    expect(scene.areaIn("sill")).toBe(0);
    expect(scene.thresholds.parts).toEqual([]);
    // (3,00 − 0,60) × 0,15
    expect(scene.areaIn("bottom")).toBeCloseTo(0.36, 5);
    expect(openingResidual(scene.triangles)).toBeCloseTo(0, 6);
    // 0,45 − 0,60 × 0,80 × 0,15
    expect(enclosedVolume(scene.triangles)).toBeCloseTo(0.378, 5);
  });
});

describe("soleiras (FR-044)", () => {
  it("F: uma por porta ou passagem, no piso, sem sobrepor pisos nem a marca das paredes", () => {
    const { thresholds, footprints, analysis, origin } = build(
      referenceHouse.project,
    );
    const floor = buildFloorMesh(analysis, origin, MAX_SCENE_TRIANGLES);
    if (!floor.ok) throw new Error(floor.reason);
    const triangles = trianglesOf(thresholds);

    expect(
      thresholds.parts.map(
        (part) => part.role === "threshold" && part.origin.openingId,
      ),
    ).toEqual([
      "bath-door",
      "bedroom-door",
      "front-door",
      "laundry-passage",
      "service-door",
    ]);
    expect(areaOf(triangles)).toBeCloseTo(0.495, 5);
    expect(triangles.flat().every(([, y]) => y === 0)).toBe(true);
    expect(thresholds.normals.every((n, i) => n === Number(i % 3 === 1))).toBe(
      true,
    );
    expect(
      coplanarOverlaps([
        ...triangles,
        ...footprints,
        ...trianglesOf(floor.mesh),
      ]),
    ).toEqual([]);
    // 6,30 das paredes − 0,495
    expect(areaOf(footprints)).toBeCloseTo(5.805, 5);
  });

  it("janela não tem soleira, nem quando começa no piso", () => {
    const { thresholds } = build(
      withOpenings(single, [
        opening("w", "window", "stacked", [1000, 1000, 2000, 0]),
      ]),
    );

    expect(thresholds.parts).toEqual([]);
  });
});

describe("garantias", () => {
  it("cada parede da Fixture F é fechada, com a líquida da análise e o volume da conta", () => {
    const scene = build(referenceHouse.project);

    expectNetFaces(scene);
    expect(enclosedVolume(scene.triangles)).toBeCloseTo(15.1065, 4);
    for (const { solid, contacts, footprint } of scene.walls)
      expect(
        openingResidual([solid, ...contacts].flatMap((m) => trianglesOf(m))),
      ).toBeCloseTo(areaOf(trianglesOf(footprint)), 5);
  });

  it("a ordem das aberturas não muda a cena", () => {
    const { project } = referenceHouse;
    const reversed = build({
      ...project,
      openings: project.openings.toReversed(),
    });
    const scene = build(project);

    expect(reversed.walls).toEqual(scene.walls);
    expect(reversed.thresholds).toEqual(scene.thresholds);
  });

  it("vão sem medidas falha, em vez de desenhar a parede fechada", () => {
    const { project } = partitionedRoom;
    const analysis: Analysis = {
      ...analyzeProject(project),
      openings: [
        {
          id: "x",
          type: "door",
          wallId: "south",
          available: false,
          causes: [],
        },
      ],
    };
    const origin = { xMm: 0, yMm: 0 };
    const failure = { ok: false, reason: "generation-failed" };

    expect(buildWallMeshes(project, analysis, origin, 1000)).toEqual(failure);
    expect(buildThresholdMesh(project, analysis, origin, 1000)).toEqual(
      failure,
    );
  });
});

function deductionsOf(analysis: Analysis, id: string) {
  const found = analysis.openings.find((item) => item.id === id);
  if (!found?.available) throw new Error("Vão sem medidas");
  return found;
}
