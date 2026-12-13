import { analyzeProject } from "@repo/geometry/analysis";
import { doorAndWindow, passage } from "@repo/geometry/fixtures/openings";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { diagonalRoom } from "@repo/geometry/fixtures/rooms";
import type { Opening, OpeningType, Project } from "@repo/geometry/project";
import { describe, expect, it } from "vitest";
import {
  areaOf,
  coplanarOverlaps,
  enclosedVolume,
  openingResidual,
  trianglesOf,
} from "../../tests/mesh-checks.ts";
import { stackedOpenings } from "../fixtures.ts";
import { MAX_SCENE_TRIANGLES } from "../limits.ts";
import type { PartMesh } from "./part-mesh.ts";
import { buildWallMeshes } from "./wall-solid.ts";

/** Molduras e vidros (FR-064, FR-066, FR-067, EC-45, EC-46, SC-030). Contas feitas à mão, em m. */

const confirmed = <Value>(value: Value) =>
  ({ value, source: "user", status: "confirmed" }) as const;

const ORIGIN = { xMm: 0, yMm: 0 };

const wallsOf = (project: Project) => {
  const result = buildWallMeshes(
    project,
    analyzeProject(project),
    ORIGIN,
    MAX_SCENE_TRIANGLES,
  );
  if (!result.ok) throw new Error(result.reason);
  return result.walls;
};

/** Parede da Fixture Q, de (0; 0) a (4000; 0), com a espessura e os vãos indicados. */
const joineryOf = (
  openings: readonly (readonly [
    id: string,
    type: OpeningType,
    offsetMm: number,
    widthMm: number,
    heightMm: number,
    elevationMm: number,
  ])[],
  thicknessMm = 150,
) => {
  const { project } = stackedOpenings;
  const [wall] = wallsOf({
    ...project,
    walls: project.walls.map((item) => ({
      ...item,
      thickness: confirmed(thicknessMm),
    })),
    openings: openings.map(
      ([id, type, offset, width, height, elevation]): Opening => ({
        id,
        type,
        wallId: "stacked",
        offset: confirmed(offset),
        width: confirmed(width),
        height: confirmed(height),
        elevation: confirmed(elevation),
      }),
    ),
  });
  if (!wall) throw new Error("Sem a parede");
  return wall;
};

const openingIds = (mesh: PartMesh | null) =>
  mesh?.parts.map(
    (part) => "openingId" in part.origin && part.origin.openingId,
  );

/** Caixa em mm do projeto: X ao longo da parede, Y na espessura e Z na altura. */
const boxOf = (mesh: PartMesh | null) => {
  if (!mesh) throw new Error("Sem malha");
  const points = trianglesOf(mesh).flat();
  const range = (values: readonly number[]) =>
    [Math.min(...values), Math.max(...values)].map(
      (value) => Math.round(value * 1e5) / 100,
    );
  return {
    x: range(points.map(([x]) => x)),
    y: range(points.map(([, , z]) => -z)),
    z: range(points.map(([, y]) => y)),
  };
};

describe("porta", () => {
  const { frames, glass, solid } = joineryOf([
    ["door", "door", 1000, 800, 2100, 0],
  ]);

  it("três lados, sem folha nem vidro, dentro do vão e da espessura", () => {
    expect(glass).toBeNull();
    expect(boxOf(frames)).toEqual({
      x: [1000, 1800],
      y: [-30, 30],
      z: [0, 2100],
    });
    const triangles = trianglesOf(frames ?? solid);
    // (2 × 2,10 + 0,70) × 0,05 × 0,06: duas laterais e a de cima. Uma folha aumentaria o volume
    expect(enclosedVolume(triangles)).toBeCloseTo(4.9 * 0.05 * 0.06, 6);
    expect(openingResidual(triangles)).toBeCloseTo(0, 6);
    expect(coplanarOverlaps(triangles)).toEqual([]);
  });

  it("preserva a abertura e o tipo", () => {
    expect(frames?.parts).toMatchObject([
      {
        role: "frame",
        origin: { wallId: "stacked", openingId: "door", openingType: "door" },
      },
    ]);
  });
});

describe("janela", () => {
  const { frames, glass, solid } = joineryOf([
    ["window", "window", 1000, 1200, 1000, 900],
  ]);

  it("quatro lados fechados", () => {
    const triangles = trianglesOf(frames ?? solid);

    expect(boxOf(frames)).toEqual({
      x: [1000, 2200],
      y: [-30, 30],
      z: [900, 1900],
    });
    // (2 × 1,00 + 2 × 1,10) × 0,05 × 0,06
    expect(enclosedVolume(triangles)).toBeCloseTo(4.2 * 0.05 * 0.06, 6);
    expect(openingResidual(triangles)).toBeCloseTo(0, 6);
    expect(coplanarOverlaps(triangles)).toEqual([]);
  });

  it("um vidro plano, no meio da espessura e dentro da moldura", () => {
    expect(boxOf(glass)).toEqual({
      x: [1050, 2150],
      y: [0, 0],
      z: [950, 1850],
    });
    // 1,10 × 0,90
    expect(areaOf(trianglesOf(glass ?? solid))).toBeCloseTo(0.99, 5);
    expect(glass?.parts).toMatchObject([{ role: "glass", count: 6 }]);
  });
});

it("passagem: nada", () => {
  for (const { frames, glass } of wallsOf(passage.project)) {
    expect(frames).toBeNull();
    expect(glass).toBeNull();
  }
});

describe("tamanhos (EC-45, EC-46)", () => {
  it("vão pequeno: um sexto do menor lado", () => {
    const { glass } = joineryOf([["w", "window", 1000, 240, 600, 900]]);

    // 240 ÷ 6 = 40
    expect(boxOf(glass)).toMatchObject({ x: [1040, 1200], z: [940, 1460] });
  });

  it("parede fina: a profundidade é a da parede", () => {
    const { frames } = joineryOf([["d", "door", 1000, 800, 2100, 0]], 40);

    expect(boxOf(frames).y).toEqual([-20, 20]);
  });

  it("menor que o mínimo: omitida com o vidro, e o vão continua com o tipo", () => {
    // 30 ÷ 6 = 5, o mínimo. Abaixo dele, nada
    expect(joineryOf([["w", "window", 1000, 30, 600, 900]]).frames).not.toBe(
      null,
    );
    const { frames, glass, solid } = joineryOf([
      ["w", "window", 1000, 29, 600, 900],
    ]);

    expect(frames).toBeNull();
    expect(glass).toBeNull();
    expect(solid.parts.find(({ role }) => role === "jamb")?.origin).toEqual({
      wallId: "stacked",
      openingId: "w",
      openingType: "window",
    });
  });

  it("altura total: não passa do topo da parede", () => {
    const { frames } = joineryOf([["d", "door", 1000, 800, 2700, 0]]);

    expect(boxOf(frames).z).toEqual([0, 2700]);
  });
});

it("vãos encostados: as molduras encostam sem ocupar o mesmo lugar", () => {
  const { frames } = joineryOf([
    ["a", "window", 1000, 1000, 1000, 900],
    ["b", "door", 2000, 800, 2100, 0],
  ]);
  if (!frames) throw new Error("Sem molduras");
  const of = (id: string) =>
    trianglesOf(
      frames,
      (part) => part.role === "frame" && part.origin.openingId === id,
    );

  expect(Math.max(...of("a").flatMap((t) => t.map(([x]) => x)))).toBe(2);
  expect(Math.min(...of("b").flatMap((t) => t.map(([x]) => x)))).toBe(2);
});

it("parede diagonal: a moldura acompanha a parede", () => {
  const [door] = doorAndWindow.project.openings;
  if (!door) throw new Error("Fixture E mudou");
  const frames = wallsOf({
    ...diagonalRoom.project,
    openings: [{ ...door, wallId: "diagonal", offset: confirmed(1500) }],
  }).flatMap((wall) => (wall.frames ? trianglesOf(wall.frames) : []));

  expect(enclosedVolume(frames)).toBeCloseTo(4.9 * 0.05 * 0.06, 6);
  // 0,80 ao longo da parede, cuja direção é (−3; 4) ÷ 5
  const along = frames.flat().map(([x, , z]) => (-3 * x - 4 * z) / 5);
  expect(Math.max(...along) - Math.min(...along)).toBeCloseTo(0.8, 5);
});

it("E e F: uma moldura por porta ou janela e um vidro por janela (SC-030)", () => {
  const all = (project: Project) => {
    const walls = wallsOf(project);
    return {
      frames: walls.flatMap(({ frames }) => openingIds(frames) ?? []).sort(),
      glass: walls.flatMap(({ glass }) => openingIds(glass) ?? []).sort(),
    };
  };

  expect(all(doorAndWindow.project)).toEqual({
    frames: ["door", "window"],
    glass: ["window"],
  });
  expect(all(referenceHouse.project)).toEqual({
    frames: [
      "bath-door",
      "bath-window",
      "bedroom-door",
      "bedroom-window",
      "front-door",
      "kitchen-window",
      "living-window",
      "service-door",
    ],
    glass: ["bath-window", "bedroom-window", "kitchen-window", "living-window"],
  });
});
