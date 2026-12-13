import { analyzeProject } from "@repo/geometry/analysis";
import {
  integratedRooms,
  partitionedRoom,
} from "@repo/geometry/fixtures/integrated";
import {
  adjacentRooms,
  diagonalRoom,
  lShapedRoom,
  rectangularRoom,
} from "@repo/geometry/fixtures/rooms";
import type { Project } from "@repo/geometry/project";
import { describe, expect, it } from "vitest";
import {
  areaOf,
  coplanarOverlaps,
  enclosedVolume,
  type MeshTriangle,
  missingCorners,
  openingResidual,
  trianglesOf,
} from "../../tests/mesh-checks.ts";
import { sceneOriginOf, toScene } from "../coordinates.ts";
import {
  crossingWalls,
  lowHostTallBranch,
  raisedWall,
  tallHostLowBranch,
} from "../fixtures.ts";
import { MAX_SCENE_TRIANGLES } from "../limits.ts";
import type { PartRole } from "./part-mesh.ts";
import { buildWallMeshes, type WallMesh } from "./wall-solid.ts";

/**
 * Sólido das paredes, ainda sem ligar os vãos da análise, o que é da 003.5 (FR-030 a FR-036, EC-16 a EC-23).
 * Valores em planta feitos à mão. A superfície de baixo não é desenhada com base zero, e por isso a sobra dos
 * vetores área é igual à área em planta das paredes que tocam o piso.
 */

const wallsOf = (project: Project) => {
  const analysis = analyzeProject(project);
  const origin = sceneOriginOf(analysis.bounds);
  const result = buildWallMeshes(
    project,
    analysis,
    origin,
    MAX_SCENE_TRIANGLES,
  );
  if (!result.ok) throw new Error(result.reason);
  return { ...result, analysis, origin };
};

const solids = (walls: readonly WallMesh[], roles?: readonly PartRole[]) =>
  walls.flatMap(({ solid }) =>
    trianglesOf(solid, ({ role }) => roles?.includes(role) ?? true),
  );

const byId = (walls: readonly WallMesh[], id: string): WallMesh => {
  const wall = walls.find(({ wallId }) => wallId === id);
  if (!wall) throw new Error(`Sem a parede ${id}`);
  return wall;
};

/** Parede com os contatos: o volume dela, sozinha. */
const closed = ({ solid, contacts }: WallMesh): MeshTriangle[] => [
  ...trianglesOf(solid),
  ...contacts.flatMap((contact) => trianglesOf(contact)),
];

const elevations = (triangles: readonly MeshTriangle[]) => {
  const heights = triangles.flat().map(([, y]) => y);
  return [Math.min(...heights), Math.max(...heights)];
};

const change = (
  project: Project,
  changes: Record<string, { heightMm?: number; baseMm?: number }>,
): Project => ({
  ...project,
  walls: project.walls.map((wall) => {
    const { heightMm, baseMm } = changes[wall.id] ?? {};
    return {
      ...wall,
      height: { ...wall.height, value: heightMm ?? wall.height.value },
      baseElevation: {
        ...wall.baseElevation,
        value: baseMm ?? wall.baseElevation.value,
      },
    };
  }),
});

describe("volume e superfícies", () => {
  it.each([
    // 4,30 × 5,30 − 20,00
    ["A", rectangularRoom.project, 2.79, 4],
    // 5,90 × 4,30 − 12,00 − 10,00
    ["B", adjacentRooms.project, 3.37, 5],
    // 5,30 × 4,30 − 2,00 × 2,00 − 16,00
    ["C", lShapedRoom.project, 2.79, 6],
    // 20,00 × 0,15 + 0,15² × (3 + 1/3 + 1/2): perímetro interno e os cinco cantos
    ["D", diagonalRoom.project, 3.08625, 5],
    // 6,30 × 4,30 − 24,00
    ["H", integratedRooms.project, 3.09, 4],
    // 5,30 × 4,30 − 19,80
    ["J", partitionedRoom.project, 2.99, 5],
    ["M", crossingWalls.project, crossingWalls.expected.planAreaM2, 2],
  ])(
    "%s: volume da conta, uma malha por parede e nada repetido",
    (_, project, planM2, count) => {
      const { walls } = wallsOf(project);
      const triangles = solids(walls);

      expect(walls).toHaveLength(count);
      expect(new Set(walls.map(({ wallId }) => wallId)).size).toBe(count);
      expect(enclosedVolume(triangles)).toBeCloseTo(planM2 * 2.7, 4);
      expect(areaOf(solids(walls, ["top"]))).toBeCloseTo(planM2, 5);
      expect(openingResidual(triangles)).toBeCloseTo(planM2, 5);
      expect(coplanarOverlaps(triangles)).toEqual([]);
      // Mesma altura e mesma base: nada exposto no encontro, nem superfície de baixo.
      expect(solids(walls, ["contact", "bottom"])).toEqual([]);
    },
  );

  it.each([
    ["A", rectangularRoom.project],
    ["B", adjacentRooms.project],
    ["C", lShapedRoom.project],
    ["D", diagonalRoom.project],
    ["H", integratedRooms.project],
    ["J", partitionedRoom.project],
    ["M", crossingWalls.project],
  ])("%s: cada superfície tem a área e os cantos da análise", (_, project) => {
    const { walls, analysis, origin } = wallsOf(project);

    for (const surface of analysis.surfaces) {
      if (!surface.available) throw new Error("Superfície sem medidas");
      // A origem da extremidade livre não traz a posição: as pontas da parede são conferidas juntas.
      const isSame = (other: (typeof analysis.surfaces)[number]) =>
        surface.kind === "face"
          ? other === surface
          : other.kind === "free-end" && other.wallId === surface.wallId;
      const drawn = trianglesOf(byId(walls, surface.wallId).solid, (part) =>
        surface.kind === "face"
          ? part.role === "face" &&
            part.origin.side === surface.side &&
            part.origin.start === surface.start &&
            part.origin.end === surface.end
          : part.role === "free-end",
      );
      const grossMm2 = analysis.surfaces
        .filter(isSame)
        .reduce(
          (sum, other) => sum + (other.available ? other.grossAreaMm2 : NaN),
          0,
        );
      expect(areaOf(drawn)).toBeCloseTo(grossMm2 / 1e6, 5);
      expect(
        missingCorners(
          drawn,
          [surface.start, surface.end].flatMap(({ x, y }) => [
            toScene({ x, y, z: 0 }, origin),
            toScene({ x, y, z: 2700 }, origin),
          ]),
        ),
      ).toEqual([]);
    }
    const faces = walls.flatMap(({ solid }) =>
      solid.parts.filter(({ role }) => role === "face" || role === "free-end"),
    );
    expect(faces).toHaveLength(analysis.surfaces.length);
  });

  it("M: faces e pontas somam 43,20 m²", () => {
    const { walls } = wallsOf(crossingWalls.project);

    expect(areaOf(solids(walls, ["face", "free-end"]))).toBeCloseTo(
      crossingWalls.expected.surfaceAreaM2,
      4,
    );
  });

  it("as faces olham para fora: um raio de dentro do ambiente encontra a face de frente", () => {
    const { walls } = wallsOf(rectangularRoom.project);
    const { solid } = byId(walls, "south");
    const inner = solid.parts.find(
      (part) => part.role === "face" && part.origin.space.kind === "room",
    );
    // A face interna da parede sul olha para +Y na planta, que é −Z na cena.
    expect(solid.normals[(inner?.start ?? 0) * 3 + 2]).toBe(-1);
  });
});

describe("cada parede sozinha", () => {
  it("parede compartilhada: uma vez, com uma face para cada ambiente", () => {
    const { walls } = wallsOf(adjacentRooms.project);
    const shared = byId(walls, "shared");
    const spaces = shared.solid.parts.flatMap((part) =>
      part.role === "face" ? [part.origin.space] : [],
    );

    expect(spaces).toHaveLength(2);
    expect(spaces).toEqual(
      expect.arrayContaining([
        { kind: "room", roomId: "larger" },
        { kind: "room", roomId: "smaller" },
      ]),
    );
    // 4,00 × 0,10 × 2,70
    expect(enclosedVolume(closed(shared))).toBeCloseTo(1.08, 5);
  });

  it("a soma das paredes fechadas é o volume da casa, e cada uma só tem a sobra do piso", () => {
    const { walls } = wallsOf(partitionedRoom.project);

    expect(
      walls.reduce((sum, wall) => sum + enclosedVolume(closed(wall)), 0),
    ).toBeCloseTo(2.99 * 2.7, 4);
    for (const wall of walls)
      expect(openingResidual(closed(wall))).toBeCloseTo(
        areaOf(trianglesOf(wall.footprint)),
        5,
      );
  });

  it("M: a cruz tem o miolo em `a` e dois corpos em `b`", () => {
    const { walls } = wallsOf(crossingWalls.project);

    // 0,600 × 2,70 e 2 × 0,1925 × 2,70
    expect(enclosedVolume(closed(byId(walls, "a")))).toBeCloseTo(1.62, 5);
    expect(enclosedVolume(closed(byId(walls, "b")))).toBeCloseTo(1.0395, 5);
    expect(
      byId(walls, "b").solid.parts.filter(({ role }) => role === "top"),
    ).toHaveLength(2);
  });

  it("os contatos são agrupados por vizinha e cobertos dos dois lados", () => {
    const { walls } = wallsOf(partitionedRoom.project);
    const partition = byId(walls, "partition");
    const south = byId(walls, "south");
    const area = (wall: WallMesh, neighborId: string) =>
      areaOf(
        wall.contacts
          .filter((contact) => contact.neighborId === neighborId)
          .flatMap((contact) => trianglesOf(contact)),
      );

    expect(partition.contacts.map(({ neighborId }) => neighborId)).toEqual([
      "south",
    ]);
    expect(south.contacts.map(({ neighborId }) => neighborId)).toEqual([
      "east",
      "partition",
      "west",
    ]);
    // 0,10 × 2,70
    expect(area(partition, "south")).toBeCloseTo(0.27, 5);
    expect(area(south, "partition")).toBeCloseTo(0.27, 5);
    expect(partition.contacts[0]?.parts).toEqual([
      {
        role: "contact",
        origin: { wallId: "partition", neighborId: "south" },
        start: 0,
        count: 6,
      },
    ]);
  });

  it("divisória: duas faces, uma extremidade livre e a marca no chão", () => {
    const { walls } = wallsOf(partitionedRoom.project);
    const { solid, footprint } = byId(walls, "partition");

    expect(solid.parts.map(({ role }) => role).sort()).toEqual([
      "face",
      "face",
      "free-end",
      "top",
    ]);
    // 2,00 × 0,10, no piso e virada para cima
    expect(areaOf(trianglesOf(footprint))).toBeCloseTo(0.2, 5);
    expect(elevations(trianglesOf(footprint))).toEqual([0, 0]);
    expect(footprint.normals[1]).toBe(1);
    expect(footprint.parts.map(({ role }) => role)).toEqual(["footprint"]);
  });

  it("pilar ligado a uma parede sai pelo mesmo caminho", () => {
    const [, , , , partition] = partitionedRoom.project.walls;
    if (!partition) throw new Error("Fixture J mudou");
    const { walls } = wallsOf({
      ...partitionedRoom.project,
      walls: partitionedRoom.project.walls.map((wall) =>
        wall.id === "partition"
          ? {
              ...wall,
              end: { ...wall.end, value: { x: 2500, y: 200 } },
              thickness: { ...wall.thickness, value: 300 },
            }
          : wall,
      ),
    });
    const pillar = byId(walls, "partition");

    // 0,30 × 0,20 × 2,70
    expect(enclosedVolume(closed(pillar))).toBeCloseTo(0.162, 5);
    expect(pillar.solid.parts.map(({ role }) => role).sort()).toEqual([
      "face",
      "face",
      "free-end",
      "top",
    ]);
  });

  it("parede de 10 mm de espessura não é engrossada (EC-16)", () => {
    const { walls } = wallsOf({
      ...raisedWall.project,
      openings: [],
      walls: raisedWall.project.walls.map((wall) => ({
        ...wall,
        thickness: { ...wall.thickness, value: 10 },
      })),
    });

    // 3,00 × 0,01 × 1,00
    expect(enclosedVolume(solids(walls))).toBeCloseTo(0.03, 5);
  });
});

describe("alturas e bases diferentes (FR-035, EC-20, EC-21)", () => {
  it.each([
    ["N, passante baixa", lowHostTallBranch],
    ["N, passante alta", tallHostLowBranch],
  ])("%s: parte exposta fechada", (_, { project, expected }) => {
    const { walls } = wallsOf(project);
    const triangles = solids(walls);
    const exposed = solids(walls, ["contact"]);

    expect(enclosedVolume(triangles)).toBeCloseTo(expected.volumeM3, 5);
    expect(areaOf(exposed)).toBeCloseTo(expected.exposedAreaM2, 5);
    expect(elevations(exposed)).toEqual([1, Math.fround(2.7)]);
    expect(
      areaOf(solids([byId(walls, expected.exposedWallId)], ["contact"])),
    ).toBeCloseTo(expected.exposedAreaM2, 5);
    // 0,60 + 0,1925 em planta: só falta o que encosta no piso.
    expect(openingResidual(triangles)).toBeCloseTo(0.7925, 5);
    expect(coplanarOverlaps(triangles)).toEqual([]);
  });

  it("O: base elevada, com a superfície de baixo, e sem mover a marca do chão", () => {
    const { walls } = wallsOf(raisedWall.project);
    const triangles = solids(walls);
    const { expected } = raisedWall;

    expect(elevations(triangles)).toEqual(expected.wallElevationsM);
    expect(areaOf(solids(walls, ["bottom"]))).toBeCloseTo(
      expected.bottomAreaM2,
      5,
    );
    expect(openingResidual(triangles)).toBeCloseTo(0, 6);
    // 0,45 × 1,00. O vão, de 0,036 m³, é descontado na etapa 003.5.
    expect(enclosedVolume(triangles)).toBeCloseTo(0.45, 5);
    expect(
      elevations(walls.flatMap(({ footprint }) => trianglesOf(footprint))),
    ).toEqual([0, 0]);
  });

  it("ramo no meio da altura da passante: exposta acima e abaixo dele", () => {
    const { walls } = wallsOf(
      change(tallHostLowBranch.project, {
        branch: { baseMm: 500, heightMm: 1000 },
      }),
    );
    const triangles = solids(walls);

    // 0,10 × (2,70 − 1,00), em duas partes, só na passante
    expect(areaOf(solids([byId(walls, "host")], ["contact"]))).toBeCloseTo(
      0.17,
      5,
    );
    expect(solids([byId(walls, "branch")], ["contact"])).toEqual([]);
    // 0,60 × 2,70 + 0,1925 × 1,00
    expect(enclosedVolume(triangles)).toBeCloseTo(1.8125, 5);
    expect(openingResidual(triangles)).toBeCloseTo(0.6, 5);
  });

  it("paredes que não se cobrem em nenhuma altura ficam fechadas, sem contato guardado", () => {
    const { walls } = wallsOf(
      change(lowHostTallBranch.project, {
        branch: { baseMm: 1500, heightMm: 1000 },
      }),
    );

    expect(walls.flatMap(({ contacts }) => contacts)).toEqual([]);
    // 0,10 × 1,00 em cada uma
    expect(areaOf(solids(walls, ["contact"]))).toBeCloseTo(0.2, 5);
  });

  it("canto em L com alturas diferentes: o corte diagonal exposto é fechado", () => {
    const { walls } = wallsOf(
      change(rectangularRoom.project, { south: { heightMm: 1700 } }),
    );

    // Dois cantos, diagonal de 0,15 × √2, 1,00 m acima da parede sul
    expect(areaOf(solids(walls, ["contact"]))).toBeCloseTo(
      2 * 0.15 * Math.SQRT2,
      5,
    );
    expect(openingResidual(solids(walls))).toBeCloseTo(2.79, 5);
  });
});

describe("garantias", () => {
  it("corpo com um lado menor que 1 mm é desenhado", () => {
    // A ponta da parede de 100 passa 0,15 mm da face da diagonal: achado pelas plantas geradas.
    const [host, branch] = tallHostLowBranch.project.walls;
    if (!host || !branch) throw new Error("Fixture N mudou");
    const at = (x: number, y: number) => ({ ...host.start, value: { x, y } });
    const { walls } = wallsOf({
      ...tallHostLowBranch.project,
      walls: [
        { ...host, start: at(0, 4500), end: at(3000, 3000) },
        {
          ...branch,
          start: at(3000, 0),
          end: at(3000, 3109),
          height: host.height,
        },
      ],
    });

    expect(walls).toHaveLength(2);
    expect(coplanarOverlaps(solids(walls))).toEqual([]);
    expect(openingResidual(solids(walls))).toBeCloseTo(
      areaOf(solids(walls, ["top"])),
      5,
    );
  });

  it("recusa acima do limite, sem malha nenhuma (SEC-002)", () => {
    const { project } = rectangularRoom;
    const analysis = analyzeProject(project);
    const origin = sceneOriginOf(analysis.bounds);
    const all = wallsOf(project);

    expect(
      buildWallMeshes(project, analysis, origin, all.triangleCount).ok,
    ).toBe(true);
    expect(
      buildWallMeshes(project, analysis, origin, all.triangleCount - 1),
    ).toEqual({ ok: false, reason: "too-complex" });
  });

  it("sem os corpos na análise, falha em vez de desenhar uma casa sem paredes", () => {
    const { project } = rectangularRoom;
    const analysis = { ...analyzeProject(project), wallBodies: [] };

    expect(
      buildWallMeshes(project, analysis, { xMm: 0, yMm: 0 }, 1000),
    ).toEqual({ ok: false, reason: "generation-failed" });
  });

  it("projeto vazio não tem paredes", () => {
    const project = { ...rectangularRoom.project, walls: [], rooms: [] };

    expect(wallsOf(project)).toMatchObject({ walls: [], triangleCount: 0 });
  });
});
